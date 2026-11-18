-- ============================================================================
-- crud_gerencial.sql
-- Módulo: Gerencial y Flujo de Caja Efectivo Real (MOD-24)
-- Procedimientos analíticos para la toma de decisiones gerenciales
-- Compatible con PostgreSQL 15+ / Supabase
-- ============================================================================

-- Permiso de lectura sobre empleados para permitir verificación de rol y evitar error 42501
GRANT SELECT ON public.empleados TO anon, authenticated;
GRANT SELECT ON public.sucursales TO anon, authenticated;
GRANT SELECT ON public.agentes_bancarios TO anon, authenticated;
GRANT SELECT ON public.cuentas_empresa TO anon, authenticated;

-- ============================================================================
-- TABLA: metas_agente (Metas Mensuales por Corresponsal Bancario)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.metas_agente (
    id_meta BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    id_agente BIGINT NOT NULL REFERENCES agentes_bancarios(id_agente) ON DELETE CASCADE,
    anio INT NOT NULL,
    mes INT NOT NULL CHECK (mes BETWEEN 1 AND 12),
    meta_movimientos INT NOT NULL DEFAULT 0,
    created_by BIGINT REFERENCES empleados(id_empleado),
    updated_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (id_agente, anio, mes)
);

ALTER TABLE public.metas_agente ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.metas_agente TO anon, authenticated;

-- ============================================================================
-- 1. sp_reporte_gerencial_ingresos_sucursal
-- ============================================================================
DROP FUNCTION IF EXISTS sp_reporte_gerencial_ingresos_sucursal(UUID, DATE, DATE, BIGINT);

CREATE OR REPLACE FUNCTION sp_reporte_gerencial_ingresos_sucursal(
    p_token UUID,
    p_fecha_desde DATE,
    p_fecha_hasta DATE,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_filas JSON;
    v_totales JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- RN-GER-01: Exclusivo para ADMIN
    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: El módulo gerencial es exclusivo para administradores.');
    END IF;

    -- 2. Consulta y agregación por (fecha, sucursal)
    WITH sedes AS (
        SELECT id_sucursal, nombre AS sucursal_nombre
        FROM sucursales
        WHERE id_empresa = v_empresa
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR id_sucursal = p_id_sucursal)
    ),
    jornadas AS (
        -- Días con actividad de caja o remesas en el rango
        SELECT DISTINCT c.fecha_apertura::date AS fecha, c.id_sucursal
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        UNION
        SELECT DISTINCT r.fecha_creacion::date AS fecha, r.id_sucursal_origen AS id_sucursal
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND r.fecha_creacion::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal)
    ),
    cajas_resumen AS (
        SELECT 
            c.fecha_apertura::date AS fecha,
            c.id_sucursal,
            SUM(COALESCE(c.saldo_inicial_efectivo, 0)) AS saldo_inicial
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        GROUP BY c.fecha_apertura::date, c.id_sucursal
    ),
    remesas_resumen AS (
        SELECT 
            r.fecha_creacion::date AS fecha,
            r.id_sucursal_origen AS id_sucursal,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.monto * COALESCE(r.tipo_cambio, 3.75) ELSE r.monto END) AS importe,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.otros_gastos * COALESCE(r.tipo_cambio, 3.75) ELSE r.otros_gastos END) AS cargo,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.comision * COALESCE(r.tipo_cambio, 3.75) ELSE r.comision END) AS comision
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND r.estado != 'ANULADA'
          AND r.fecha_creacion::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal)
        GROUP BY r.fecha_creacion::date, r.id_sucursal_origen
    ),
    movs_ingreso AS (
        SELECT 
            c.fecha_apertura::date AS fecha,
            c.id_sucursal,
            SUM(CASE WHEN cpt.nombre ILIKE '%AJUSTE%' THEN m.monto_ingreso ELSE 0 END) AS ajustes,
            SUM(CASE WHEN cpt.nombre ILIKE '%RECARGA%' THEN m.monto_ingreso ELSE 0 END) AS recargas,
            SUM(CASE WHEN cpt.nombre ILIKE '%RET%' OR m.id_transaccion_agente IS NOT NULL OR m.id_transaccion_cuenta IS NOT NULL THEN m.monto_ingreso ELSE 0 END) AS retiro_agte_asoc,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRASLADO%AGENTE%' THEN m.monto_ingreso ELSE 0 END) AS traslado_efe_agte_sucu,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRASLADO%SUCURSAL%' THEN m.monto_ingreso ELSE 0 END) AS traslado_efe_sucu_sucu,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRANSF%' THEN m.monto_ingreso ELSE 0 END) AS transf_recibidas,
            SUM(CASE WHEN cpt.nombre NOT ILIKE '%AJUSTE%' 
                      AND cpt.nombre NOT ILIKE '%RECARGA%' 
                      AND cpt.nombre NOT ILIKE '%RET%'
                      AND cpt.nombre NOT ILIKE '%TRASLADO%'
                      AND cpt.nombre NOT ILIKE '%TRANSF%'
                      AND m.id_transaccion_agente IS NULL
                      AND m.id_transaccion_cuenta IS NULL
                 THEN m.monto_ingreso ELSE 0 END) AS otros_ing
        FROM movimientos_caja m
        JOIN cajas c ON c.id_caja = m.id_caja
        LEFT JOIN conceptos cpt ON cpt.id_concepto = m.id_concepto
        WHERE c.id_empresa = v_empresa
          AND m.medio = 'EFECTIVO'
          AND m.monto_ingreso > 0
          AND m.estado = 'ACTIVO'
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        GROUP BY c.fecha_apertura::date, c.id_sucursal
    ),
    consolidado AS (
        SELECT 
            j.fecha,
            j.id_sucursal,
            s.sucursal_nombre AS sucursal,
            COALESCE(cr.saldo_inicial, 0) AS saldo_inicial,
            COALESCE(rr.importe, 0) AS importe,
            COALESCE(rr.cargo, 0) AS cargo,
            0.00::numeric(12,2) AS otros,
            COALESCE(mi.transf_recibidas, 0) AS transf_recibidas,
            COALESCE(mi.ajustes, 0) AS ajustes,
            COALESCE(mi.otros_ing, 0) AS otros_ing,
            COALESCE(rr.comision, 0) AS comision,
            COALESCE(mi.recargas, 0) AS recargas,
            COALESCE(mi.retiro_agte_asoc, 0) AS retiro_agte_asoc,
            COALESCE(mi.traslado_efe_agte_sucu, 0) AS traslado_efe_agte_sucu,
            COALESCE(mi.traslado_efe_sucu_sucu, 0) AS traslado_efe_sucu_sucu,
            (COALESCE(rr.importe, 0) + COALESCE(rr.cargo, 0) + COALESCE(rr.comision, 0) +
             COALESCE(mi.transf_recibidas, 0) + COALESCE(mi.ajustes, 0) + COALESCE(mi.otros_ing, 0) +
             COALESCE(mi.recargas, 0) + COALESCE(mi.retiro_agte_asoc, 0) +
             COALESCE(mi.traslado_efe_agte_sucu, 0) + COALESCE(mi.traslado_efe_sucu_sucu, 0)) AS total_ingreso
        FROM jornadas j
        JOIN sedes s ON s.id_sucursal = j.id_sucursal
        LEFT JOIN cajas_resumen cr ON cr.fecha = j.fecha AND cr.id_sucursal = j.id_sucursal
        LEFT JOIN remesas_resumen rr ON rr.fecha = j.fecha AND rr.id_sucursal = j.id_sucursal
        LEFT JOIN movs_ingreso mi ON mi.fecha = j.fecha AND mi.id_sucursal = j.id_sucursal
        ORDER BY j.fecha DESC, s.sucursal_nombre ASC
    )
    SELECT 
        json_agg(c),
        json_build_object(
            'total_saldo_inicial', COALESCE(SUM(c.saldo_inicial), 0),
            'total_importe', COALESCE(SUM(c.importe), 0),
            'total_cargo', COALESCE(SUM(c.cargo), 0),
            'total_otros', COALESCE(SUM(c.otros), 0),
            'total_transf_recibidas', COALESCE(SUM(c.transf_recibidas), 0),
            'total_ajustes', COALESCE(SUM(c.ajustes), 0),
            'total_otros_ing', COALESCE(SUM(c.otros_ing), 0),
            'total_comision', COALESCE(SUM(c.comision), 0),
            'total_recargas', COALESCE(SUM(c.recargas), 0),
            'total_retiro_agte_asoc', COALESCE(SUM(c.retiro_agte_asoc), 0),
            'total_traslado_efe_agte_sucu', COALESCE(SUM(c.traslado_efe_agte_sucu), 0),
            'total_traslado_efe_sucu_sucu', COALESCE(SUM(c.traslado_efe_sucu_sucu), 0),
            'total_general_ingreso', COALESCE(SUM(c.total_ingreso), 0)
        )
    INTO v_filas, v_totales
    FROM consolidado c;

    RETURN json_build_object(
        'exito', true,
        'datos', COALESCE(v_filas, '[]'::json),
        'totales', COALESCE(v_totales, '{}'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION sp_reporte_gerencial_ingresos_sucursal(UUID, DATE, DATE, BIGINT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION sp_reporte_gerencial_ingresos_sucursal(UUID, DATE, DATE, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 2. sp_reporte_gerencial_gastos_sucursal
-- ============================================================================
DROP FUNCTION IF EXISTS sp_reporte_gerencial_gastos_sucursal(UUID, DATE, DATE, BIGINT);

CREATE OR REPLACE FUNCTION sp_reporte_gerencial_gastos_sucursal(
    p_token UUID,
    p_fecha_desde DATE,
    p_fecha_hasta DATE,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_filas JSON;
    v_totales JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- RN-GER-01: Exclusivo para ADMIN
    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: El módulo gerencial es exclusivo para administradores.');
    END IF;

    -- 2. Consulta y agregación de gastos clasificados
    WITH sedes AS (
        SELECT id_sucursal, nombre AS sucursal_nombre
        FROM sucursales
        WHERE id_empresa = v_empresa
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR id_sucursal = p_id_sucursal)
    ),
    jornadas AS (
        SELECT DISTINCT c.fecha_apertura::date AS fecha, c.id_sucursal
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        UNION
        SELECT DISTINCT m.created_at::date AS fecha, c.id_sucursal
        FROM movimientos_caja m
        JOIN cajas c ON c.id_caja = m.id_caja
        WHERE c.id_empresa = v_empresa
          AND m.created_at::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
    ),
    pendientes_calc AS (
        -- Pasivo de remesas pendientes de cobro destinadas a la sucursal al corte de cada fecha
        SELECT 
            j.fecha,
            j.id_sucursal,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.monto * COALESCE(r.tipo_cambio, 3.75) ELSE r.monto END) AS pendientes
        FROM jornadas j
        JOIN remesas r ON r.id_empresa = v_empresa
                      AND r.id_sucursal_destino = j.id_sucursal
                      AND r.fecha_creacion::date <= j.fecha
                      AND r.estado != 'ANULADA'
                      AND (r.fecha_entrega IS NULL OR r.fecha_entrega::date > j.fecha)
        GROUP BY j.fecha, j.id_sucursal
    ),
    egresos_desglose AS (
        SELECT 
            c.fecha_apertura::date AS fecha,
            c.id_sucursal,
            -- Remesas pagadas en ventanilla en efectivo
            SUM(CASE WHEN m.id_remesa IS NOT NULL OR cpt.nombre ILIKE '%PAGO DE GIRO%' THEN m.monto_salida ELSE 0 END) AS entregas,
            SUM(CASE WHEN cpt.nombre ILIKE '%GIRO%BANCO%' THEN m.monto_salida ELSE 0 END) AS giro_bancos,
            SUM(CASE WHEN cpt.nombre ILIKE '%COMISION%GIRO%' THEN m.monto_salida ELSE 0 END) AS comision_giros,
            SUM(CASE WHEN cpt.nombre ILIKE '%COMISION%RET%' THEN m.monto_salida ELSE 0 END) AS comision_retiro,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRANSPORTE%' THEN m.monto_salida ELSE 0 END) AS transporte,
            SUM(CASE WHEN cpt.nombre ILIKE '%LETRAS%' OR cpt.nombre ILIKE '%PRESTAMO%' THEN m.monto_salida ELSE 0 END) AS letras_bancos,
            SUM(CASE WHEN cpt.nombre ILIKE '%UTILES%' OR cpt.nombre ILIKE '%MANTENIMIENTO%' THEN m.monto_salida ELSE 0 END) AS utiles_mante,
            SUM(CASE WHEN cpt.nombre ILIKE '%SERVICIO%' THEN m.monto_salida ELSE 0 END) AS servicios,
            SUM(CASE WHEN cpt.nombre ILIKE '%ALIMENT%' THEN m.monto_salida ELSE 0 END) AS alimentacion,
            SUM(CASE WHEN cpt.nombre ILIKE '%VIATICO%' OR cpt.nombre ILIKE '%VIAJE%' THEN m.monto_salida ELSE 0 END) AS viaticos,
            SUM(CASE WHEN cpt.nombre ILIKE '%HONORARIO%' THEN m.monto_salida ELSE 0 END) AS honors,
            SUM(CASE WHEN cpt.nombre ILIKE '%IMPREVISTO%' THEN m.monto_salida ELSE 0 END) AS imprevistos,
            SUM(CASE WHEN cpt.nombre ILIKE '%IMPUESTO%' OR cpt.nombre ILIKE '%SUNAT%' THEN m.monto_salida ELSE 0 END) AS impuestos,
            SUM(CASE WHEN cpt.nombre ILIKE '%ALQUILER%' THEN m.monto_salida ELSE 0 END) AS alquiler,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRASLADO%CUENTA%' OR cpt.nombre ILIKE '%CUENTA-->ASOCIADO%' OR cpt.nombre ILIKE '%CUENTA-->AGENTE%' THEN m.monto_salida ELSE 0 END) AS tras_cta_agte,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRASLADO%EFECTIVO-->SUCURSAL%' THEN m.monto_salida ELSE 0 END) AS tras_efec_sucu,
            SUM(CASE WHEN cpt.nombre ILIKE '%TRASLADO%EFECTIVO-->AGENTE%' THEN m.monto_salida ELSE 0 END) AS tras_efec_agte,
            SUM(CASE WHEN (m.id_remesa IS NULL AND cpt.nombre NOT ILIKE '%PAGO DE GIRO%')
                      AND cpt.nombre NOT ILIKE '%GIRO%BANCO%'
                      AND cpt.nombre NOT ILIKE '%COMISION%GIRO%'
                      AND cpt.nombre NOT ILIKE '%COMISION%RET%'
                      AND cpt.nombre NOT ILIKE '%TRANSPORTE%'
                      AND cpt.nombre NOT ILIKE '%LETRAS%' AND cpt.nombre NOT ILIKE '%PRESTAMO%'
                      AND cpt.nombre NOT ILIKE '%UTILES%' AND cpt.nombre NOT ILIKE '%MANTENIMIENTO%'
                      AND cpt.nombre NOT ILIKE '%SERVICIO%'
                      AND cpt.nombre NOT ILIKE '%ALIMENT%'
                      AND cpt.nombre NOT ILIKE '%VIATICO%' AND cpt.nombre NOT ILIKE '%VIAJE%'
                      AND cpt.nombre NOT ILIKE '%HONORARIO%'
                      AND cpt.nombre NOT ILIKE '%IMPREVISTO%'
                      AND cpt.nombre NOT ILIKE '%IMPUESTO%' AND cpt.nombre NOT ILIKE '%SUNAT%'
                      AND cpt.nombre NOT ILIKE '%ALQUILER%'
                      AND cpt.nombre NOT ILIKE '%TRASLADO%'
                 THEN m.monto_salida ELSE 0 END) AS otros,
            SUM(m.monto_salida) AS total_gastos
        FROM movimientos_caja m
        JOIN cajas c ON c.id_caja = m.id_caja
        LEFT JOIN conceptos cpt ON cpt.id_concepto = m.id_concepto
        WHERE c.id_empresa = v_empresa
          AND m.medio = 'EFECTIVO'
          AND m.monto_salida > 0
          AND m.estado = 'ACTIVO'
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        GROUP BY c.fecha_apertura::date, c.id_sucursal
    ),
    consolidado AS (
        SELECT 
            j.fecha,
            j.id_sucursal,
            s.sucursal_nombre AS sucu,
            COALESCE(p.pendientes, 0) AS pendientes,
            COALESCE(ed.giro_bancos, 0) AS giro_bancos,
            COALESCE(ed.comision_giros, 0) AS comision_giros,
            COALESCE(ed.comision_retiro, 0) AS comision_retiro,
            COALESCE(ed.transporte, 0) AS transporte,
            COALESCE(ed.letras_bancos, 0) AS letras_bancos,
            COALESCE(ed.utiles_mante, 0) AS utiles_mante,
            COALESCE(ed.servicios, 0) AS servicios,
            COALESCE(ed.alimentacion, 0) AS alimentacion,
            COALESCE(ed.viaticos, 0) AS viaticos,
            COALESCE(ed.honors, 0) AS honors,
            COALESCE(ed.imprevistos, 0) AS imprevistos,
            COALESCE(ed.impuestos, 0) AS impuestos,
            COALESCE(ed.alquiler, 0) AS alquiler,
            COALESCE(ed.entregas, 0) AS entregas,
            COALESCE(ed.tras_cta_agte, 0) AS tras_cta_agte,
            COALESCE(ed.tras_efec_sucu, 0) AS tras_efec_sucu,
            COALESCE(ed.tras_efec_agte, 0) AS tras_efec_agte,
            COALESCE(ed.otros, 0) AS otros,
            COALESCE(ed.total_gastos, 0) AS total_gastos
        FROM jornadas j
        JOIN sedes s ON s.id_sucursal = j.id_sucursal
        LEFT JOIN pendientes_calc p ON p.fecha = j.fecha AND p.id_sucursal = j.id_sucursal
        LEFT JOIN egresos_desglose ed ON ed.fecha = j.fecha AND ed.id_sucursal = j.id_sucursal
        ORDER BY j.fecha DESC, s.sucursal_nombre ASC
    )
    SELECT 
        json_agg(c),
        json_build_object(
            'total_pendientes', COALESCE(SUM(c.pendientes), 0),
            'total_giro_bancos', COALESCE(SUM(c.giro_bancos), 0),
            'total_comision_giros', COALESCE(SUM(c.comision_giros), 0),
            'total_comision_retiro', COALESCE(SUM(c.comision_retiro), 0),
            'total_transporte', COALESCE(SUM(c.transporte), 0),
            'total_letras_bancos', COALESCE(SUM(c.letras_bancos), 0),
            'total_utiles_mante', COALESCE(SUM(c.utiles_mante), 0),
            'total_servicios', COALESCE(SUM(c.servicios), 0),
            'total_alimentacion', COALESCE(SUM(c.alimentacion), 0),
            'total_viaticos', COALESCE(SUM(c.viaticos), 0),
            'total_honors', COALESCE(SUM(c.honors), 0),
            'total_imprevistos', COALESCE(SUM(c.imprevistos), 0),
            'total_impuestos', COALESCE(SUM(c.impuestos), 0),
            'total_alquiler', COALESCE(SUM(c.alquiler), 0),
            'total_entregas', COALESCE(SUM(c.entregas), 0),
            'total_tras_cta_agte', COALESCE(SUM(c.tras_cta_agte), 0),
            'total_tras_efec_sucu', COALESCE(SUM(c.tras_efec_sucu), 0),
            'total_tras_efec_agte', COALESCE(SUM(c.tras_efec_agte), 0),
            'total_otros', COALESCE(SUM(c.otros), 0),
            'total_general_gastos', COALESCE(SUM(c.total_gastos), 0)
        )
    INTO v_filas, v_totales
    FROM consolidado c;

    RETURN json_build_object(
        'exito', true,
        'datos', COALESCE(v_filas, '[]'::json),
        'totales', COALESCE(v_totales, '{}'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION sp_reporte_gerencial_gastos_sucursal(UUID, DATE, DATE, BIGINT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION sp_reporte_gerencial_gastos_sucursal(UUID, DATE, DATE, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 3. sp_reporte_gerencial_flujo_caja_real
-- ============================================================================
DROP FUNCTION IF EXISTS sp_reporte_gerencial_flujo_caja_real(UUID, DATE, DATE, BIGINT);

CREATE OR REPLACE FUNCTION sp_reporte_gerencial_flujo_caja_real(
    p_token UUID,
    p_fecha_desde DATE,
    p_fecha_hasta DATE,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_filas JSON;
    v_totales JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- RN-GER-01: Exclusivo para ADMIN
    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: El módulo gerencial es exclusivo para administradores.');
    END IF;

    -- 2. Consolidación de Flujo de Caja Real
    WITH sedes AS (
        SELECT id_sucursal, nombre AS sucursal_nombre
        FROM sucursales
        WHERE id_empresa = v_empresa
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR id_sucursal = p_id_sucursal)
    ),
    jornadas AS (
        SELECT DISTINCT c.fecha_apertura::date AS fecha, c.id_sucursal
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        UNION
        SELECT DISTINCT r.fecha_creacion::date AS fecha, r.id_sucursal_origen AS id_sucursal
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND r.fecha_creacion::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal)
    ),
    cajas_base AS (
        SELECT 
            c.fecha_apertura::date AS fecha,
            c.id_sucursal,
            SUM(COALESCE(c.saldo_inicial_efectivo, 0)) AS saldo_inicial
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        GROUP BY c.fecha_apertura::date, c.id_sucursal
    ),
    remesas_in AS (
        SELECT 
            r.fecha_creacion::date AS fecha,
            r.id_sucursal_origen AS id_sucursal,
            SUM(CASE WHEN r.moneda = 'USD' THEN (r.monto + r.otros_gastos + r.comision) * COALESCE(r.tipo_cambio, 3.75) 
                     ELSE (r.monto + r.otros_gastos + r.comision) END) AS total_remesas_in,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.comision * COALESCE(r.tipo_cambio, 3.75) ELSE r.comision END) AS comision_remesas
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND r.estado != 'ANULADA'
          AND r.fecha_creacion::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal)
        GROUP BY r.fecha_creacion::date, r.id_sucursal_origen
    ),
    movs_totales AS (
        SELECT 
            c.fecha_apertura::date AS fecha,
            c.id_sucursal,
            SUM(COALESCE(m.monto_ingreso, 0)) AS total_movs_ingreso,
            SUM(COALESCE(m.monto_salida, 0)) AS total_movs_egreso,
            -- Gastos netos: egresos excluyendo entregas de remesas y traslados internos de efectivo
            SUM(CASE 
                WHEN (m.id_remesa IS NULL AND cpt.nombre NOT ILIKE '%PAGO DE GIRO%')
                 AND cpt.nombre NOT ILIKE '%TRASLADO%EFECTIVO%'
                THEN COALESCE(m.monto_salida, 0)
                ELSE 0 
            END) AS gastos_netos
        FROM movimientos_caja m
        JOIN cajas c ON c.id_caja = m.id_caja
        LEFT JOIN conceptos cpt ON cpt.id_concepto = m.id_concepto
        WHERE c.id_empresa = v_empresa
          AND m.medio = 'EFECTIVO'
          AND m.estado = 'ACTIVO'
          AND c.fecha_apertura::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR c.id_sucursal = p_id_sucursal)
        GROUP BY c.fecha_apertura::date, c.id_sucursal
    ),
    pendientes_totales AS (
        SELECT 
            j.fecha,
            j.id_sucursal,
            SUM(CASE WHEN r.moneda = 'USD' THEN r.monto * COALESCE(r.tipo_cambio, 3.75) ELSE r.monto END) AS pendientes
        FROM jornadas j
        JOIN remesas r ON r.id_empresa = v_empresa
                      AND r.id_sucursal_destino = j.id_sucursal
                      AND r.fecha_creacion::date <= j.fecha
                      AND r.estado != 'ANULADA'
                      AND (r.fecha_entrega IS NULL OR r.fecha_entrega::date > j.fecha)
        GROUP BY j.fecha, j.id_sucursal
    ),
    utilidades_canales AS (
        -- Utilidad de agentes asignados a la sucursal en esa fecha
        SELECT 
            t.fecha_tran::date AS fecha,
            ass.id_sucursal,
            SUM(CASE WHEN tt.naturaleza = 'INGRESO' THEN COALESCE(t.monto_ing, 0) - COALESCE(t.monto_sal, 0) ELSE 0 END) AS utilidad_agentes
        FROM transacciones_agente t
        JOIN asignacion_agentes_sucursales ass ON ass.id_agente = t.id_agente AND ass.estado = 'ACTIVO'
        JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = t.id_tipo_transaccion
        WHERE t.id_empresa = v_empresa
          AND t.estado = 'ACTIVO'
          AND t.fecha_tran::date BETWEEN p_fecha_desde AND p_fecha_hasta
        GROUP BY t.fecha_tran::date, ass.id_sucursal
    ),
    consolidado AS (
        SELECT 
            j.fecha,
            j.id_sucursal,
            s.sucursal_nombre AS sucu,
            (COALESCE(ri.total_remesas_in, 0) + COALESCE(mt.total_movs_ingreso, 0)) AS ingresos,
            COALESCE(mt.total_movs_egreso, 0) AS egresos,
            (COALESCE(cb.saldo_inicial, 0) + 
             (COALESCE(ri.total_remesas_in, 0) + COALESCE(mt.total_movs_ingreso, 0)) - 
             COALESCE(mt.total_movs_egreso, 0)) AS saldo_total,
            COALESCE(pt.pendientes, 0) AS pendientes,
            ((COALESCE(cb.saldo_inicial, 0) + 
              (COALESCE(ri.total_remesas_in, 0) + COALESCE(mt.total_movs_ingreso, 0)) - 
              COALESCE(mt.total_movs_egreso, 0)) - COALESCE(pt.pendientes, 0)) AS efectivo_neto,
            -- Utilidad x Sucursal = Comisiones de remesas emitidas + utilidad de agentes
            (COALESCE(ri.comision_remesas, 0) + COALESCE(uc.utilidad_agentes, 0)) AS utilidad_sucursal,
            COALESCE(mt.gastos_netos, 0) AS gastos_netos,
            -- Ingreso Pasivo = Utilidad x Sucursal - Gastos Netos
            ((COALESCE(ri.comision_remesas, 0) + COALESCE(uc.utilidad_agentes, 0)) - COALESCE(mt.gastos_netos, 0)) AS ingreso_pasivo
        FROM jornadas j
        JOIN sedes s ON s.id_sucursal = j.id_sucursal
        LEFT JOIN cajas_base cb ON cb.fecha = j.fecha AND cb.id_sucursal = j.id_sucursal
        LEFT JOIN remesas_in ri ON ri.fecha = j.fecha AND ri.id_sucursal = j.id_sucursal
        LEFT JOIN movs_totales mt ON mt.fecha = j.fecha AND mt.id_sucursal = j.id_sucursal
        LEFT JOIN pendientes_totales pt ON pt.fecha = j.fecha AND pt.id_sucursal = j.id_sucursal
        LEFT JOIN utilidades_canales uc ON uc.fecha = j.fecha AND uc.id_sucursal = j.id_sucursal
        ORDER BY j.fecha DESC, s.sucursal_nombre ASC
    )
    SELECT 
        json_agg(c),
        json_build_object(
            'total_ingresos', COALESCE(SUM(c.ingresos), 0),
            'total_egresos', COALESCE(SUM(c.egresos), 0),
            'total_saldo_total', COALESCE(SUM(c.saldo_total), 0),
            'total_pendientes', COALESCE(SUM(c.pendientes), 0),
            'total_efectivo_neto', COALESCE(SUM(c.efectivo_neto), 0),
            'total_utilidad_sucursal', COALESCE(SUM(c.utilidad_sucursal), 0),
            'total_gastos_netos', COALESCE(SUM(c.gastos_netos), 0),
            'total_ingreso_pasivo', COALESCE(SUM(c.ingreso_pasivo), 0)
        )
    INTO v_filas, v_totales
    FROM consolidado c;

    RETURN json_build_object(
        'exito', true,
        'datos', COALESCE(v_filas, '[]'::json),
        'totales', COALESCE(v_totales, '{}'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION sp_reporte_gerencial_flujo_caja_real(UUID, DATE, DATE, BIGINT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION sp_reporte_gerencial_flujo_caja_real(UUID, DATE, DATE, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 4. GESTIÓN DE METAS DE AGENTES
-- ============================================================================
DROP FUNCTION IF EXISTS public.sp_guardar_meta_agente(UUID, BIGINT, INT, INT, INT);

CREATE OR REPLACE FUNCTION public.sp_guardar_meta_agente(
    p_token UUID,
    p_id_agente BIGINT,
    p_anio INT,
    p_mes INT,
    p_meta INT
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_id_meta BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: Exclusivo para administradores.');
    END IF;

    INSERT INTO public.metas_agente (id_empresa, id_agente, anio, mes, meta_movimientos, created_by, updated_by)
    VALUES (v_empresa, p_id_agente, p_anio, p_mes, GREATEST(p_meta, 0), v_empleado, v_empleado)
    ON CONFLICT (id_agente, anio, mes)
    DO UPDATE SET 
        meta_movimientos = EXCLUDED.meta_movimientos,
        updated_by = v_empleado,
        updated_at = NOW()
    RETURNING id_meta INTO v_id_meta;

    RETURN json_build_object('exito', true, 'mensaje', 'Meta guardada exitosamente.', 'id_meta', v_id_meta);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION public.sp_guardar_meta_agente(UUID, BIGINT, INT, INT, INT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.sp_guardar_meta_agente(UUID, BIGINT, INT, INT, INT) TO anon, authenticated;


DROP FUNCTION IF EXISTS public.sp_listar_metas_agente(UUID, INT, INT);

CREATE OR REPLACE FUNCTION public.sp_listar_metas_agente(
    p_token UUID,
    p_anio INT,
    p_mes INT
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_filas JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: Exclusivo para administradores.');
    END IF;

    WITH lista AS (
        SELECT 
            a.id_agente,
            a.nombre_agente,
            b.nombre AS banco,
            a.numero_cuenta,
            COALESCE(m.meta_movimientos, 0) AS meta,
            p_anio AS anio,
            p_mes AS mes
        FROM agentes_bancarios a
        JOIN bancos b ON b.id_banco = a.id_banco
        LEFT JOIN metas_agente m ON m.id_agente = a.id_agente AND m.anio = p_anio AND m.mes = p_mes
        WHERE a.id_empresa = v_empresa AND a.activo = true
        ORDER BY b.nombre ASC, a.nombre_agente ASC
    )
    SELECT json_agg(json_build_object(
        'id_agente', l.id_agente,
        'nombre_agente', l.nombre_agente,
        'banco', l.banco,
        'numero_cuenta', l.numero_cuenta,
        'meta', l.meta,
        'anio', l.anio,
        'mes', l.mes
    ))
    INTO v_filas
    FROM lista l;

    RETURN json_build_object('exito', true, 'datos', COALESCE(v_filas, '[]'::json));
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION public.sp_listar_metas_agente(UUID, INT, INT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.sp_listar_metas_agente(UUID, INT, INT) TO anon, authenticated;


-- ============================================================================
-- 5. sp_reporte_gerencial_movimientos_agentes
-- ============================================================================
DROP FUNCTION IF EXISTS public.sp_reporte_gerencial_movimientos_agentes(UUID, DATE, DATE, BIGINT);

CREATE OR REPLACE FUNCTION public.sp_reporte_gerencial_movimientos_agentes(
    p_token UUID,
    p_fecha_desde DATE,
    p_fecha_hasta DATE,
    p_id_agente BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_fecha_inicio_mes DATE;
    v_filas JSON;
    v_totales JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: El módulo gerencial es exclusivo para administradores.');
    END IF;

    -- Inicio de mes de la fecha desde para calcular acumulados mensuales exactos
    v_fecha_inicio_mes := DATE_TRUNC('month', p_fecha_desde)::date;

    WITH agentes_filtrados AS (
        SELECT a.id_agente, a.nombre_agente, a.numero_cuenta, a.saldo_cuenta_actual, a.saldo_efectivo_actual, b.nombre AS banco_nombre
        FROM agentes_bancarios a
        JOIN bancos b ON b.id_banco = a.id_banco
        WHERE a.id_empresa = v_empresa
          AND (p_id_agente IS NULL OR p_id_agente = 0 OR a.id_agente = p_id_agente)
    ),
    transacciones_mes AS (
        -- Consideramos transacciones desde el primer día del mes para el cálculo de acumulación
        SELECT 
            ta.fecha_tran::date AS fecha,
            ta.id_agente,
            ta.id_transaccion_agente,
            tt.nombre AS tipo_nombre,
            tt.naturaleza,
            COALESCE(ta.monto_ing, 0) AS monto_ing,
            COALESCE(ta.monto_sal, 0) AS monto_sal,
            COALESCE(ta.nro_movs, 1) AS nro_movs,
            ta.observacion
        FROM transacciones_agente ta
        JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = ta.id_tipo_transaccion
        WHERE ta.id_empresa = v_empresa
          AND ta.estado = 'ACTIVO'
          AND ta.fecha_tran::date BETWEEN v_fecha_inicio_mes AND p_fecha_hasta
          AND (p_id_agente IS NULL OR p_id_agente = 0 OR ta.id_agente = p_id_agente)
    ),
    agrupado_dia AS (
        SELECT 
            tm.fecha,
            tm.id_agente,
            SUM(tm.nro_movs) AS movimientos_dia,
            -- Comisiones ITF
            SUM(CASE WHEN tm.tipo_nombre ILIKE '%ITF%' OR tm.observacion ILIKE '%ITF%' THEN tm.monto_sal ELSE 0 END) AS comision_itf,
            -- Comisiones de atención recibidas/ganadas por el agente
            SUM(CASE WHEN tm.tipo_nombre ILIKE '%COMISION%' OR tm.tipo_nombre ILIKE '%ATENCION%' THEN tm.monto_ing ELSE 0 END) AS comision_atencion_agente,
            -- Otros gastos
            SUM(CASE WHEN (tm.tipo_nombre ILIKE '%GASTO%' OR tm.tipo_nombre ILIKE '%OTRO%') AND tm.monto_sal > 0 AND tm.tipo_nombre NOT ILIKE '%ITF%' THEN tm.monto_sal ELSE 0 END) AS otros_gastos,
            -- Gastos del agente
            SUM(CASE WHEN tm.tipo_nombre ILIKE '%GASTO%AGENTE%' THEN tm.monto_sal ELSE 0 END) AS gastos_agente
        FROM transacciones_mes tm
        GROUP BY tm.fecha, tm.id_agente
    ),
    con_acumulado AS (
        SELECT 
            ad.fecha,
            ad.id_agente,
            ad.movimientos_dia,
            ad.comision_itf,
            ad.comision_atencion_agente,
            ad.otros_gastos,
            ad.gastos_agente,
            -- Acumulado de movimientos en el mes hasta la fecha
            SUM(ad.movimientos_dia) OVER (
                PARTITION BY ad.id_agente, DATE_TRUNC('month', ad.fecha)
                ORDER BY ad.fecha
                ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
            ) AS acumulado
        FROM agrupado_dia ad
    ),
    consolidado AS (
        SELECT 
            ca.fecha,
            af.banco_nombre AS banco,
            af.nombre_agente,
            af.numero_cuenta AS nro_cuenta,
            COALESCE(ca.comision_itf, 0) AS comision_itf,
            COALESCE(ca.comision_atencion_agente, 0) AS comision_atencion_agente,
            COALESCE(ca.otros_gastos, 0) AS otros_gastos,
            COALESCE(af.saldo_cuenta_actual, 0) AS saldo_cuenta,
            COALESCE(af.saldo_efectivo_actual, 0) AS saldo_efectivo,
            COALESCE(ca.gastos_agente, 0) AS gastos_agente,
            -- Utilidad = Comision_Atencion - Comision_ITF - Otros_Gastos - Gastos_Agente
            (COALESCE(ca.comision_atencion_agente, 0) - COALESCE(ca.comision_itf, 0) - COALESCE(ca.otros_gastos, 0) - COALESCE(ca.gastos_agente, 0)) AS utilidad_agente,
            ca.movimientos_dia AS movimientos,
            ca.acumulado,
            COALESCE(m.meta_movimientos, 0) AS meta,
            -- Diferencia = Acumulado - Meta
            (ca.acumulado - COALESCE(m.meta_movimientos, 0)) AS diferencia
        FROM con_acumulado ca
        JOIN agentes_filtrados af ON af.id_agente = ca.id_agente
        LEFT JOIN metas_agente m ON m.id_agente = ca.id_agente 
                                AND m.anio = EXTRACT(YEAR FROM ca.fecha)::int 
                                AND m.mes = EXTRACT(MONTH FROM ca.fecha)::int
        WHERE ca.fecha BETWEEN p_fecha_desde AND p_fecha_hasta
        ORDER BY ca.fecha DESC, af.banco_nombre ASC, af.nombre_agente ASC
    )
    SELECT 
        json_agg(c),
        json_build_object(
            'total_movimientos', COALESCE(SUM(c.movimientos), 0),
            'total_comision_itf', COALESCE(SUM(c.comision_itf), 0),
            'total_comision_atencion_agente', COALESCE(SUM(c.comision_atencion_agente), 0),
            'total_otros_gastos', COALESCE(SUM(c.otros_gastos), 0),
            'total_gastos_agente', COALESCE(SUM(c.gastos_agente), 0),
            'total_utilidad_agente', COALESCE(SUM(c.utilidad_agente), 0),
            'total_saldo_cuenta', COALESCE(SUM(DISTINCT c.saldo_cuenta), 0),
            'total_saldo_efectivo', COALESCE(SUM(DISTINCT c.saldo_efectivo), 0)
        )
    INTO v_filas, v_totales
    FROM consolidado c;

    RETURN json_build_object(
        'exito', true,
        'datos', COALESCE(v_filas, '[]'::json),
        'totales', COALESCE(v_totales, '{}'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION public.sp_reporte_gerencial_movimientos_agentes(UUID, DATE, DATE, BIGINT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.sp_reporte_gerencial_movimientos_agentes(UUID, DATE, DATE, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 6. sp_reporte_gerencial_movimientos_asociados
-- ============================================================================
DROP FUNCTION IF EXISTS public.sp_reporte_gerencial_movimientos_asociados(UUID, DATE, DATE, BIGINT);

CREATE OR REPLACE FUNCTION public.sp_reporte_gerencial_movimientos_asociados(
    p_token UUID,
    p_fecha_desde DATE,
    p_fecha_hasta DATE,
    p_id_cuenta_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_filas JSON;
    v_totales JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol != 'ADMIN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: El módulo gerencial es exclusivo para administradores.');
    END IF;

    WITH transacciones AS (
        SELECT 
            tce.fecha_tran::date AS fecha,
            tce.id_cuenta_empresa,
            tce.created_by,
            tce.id_remesa,
            tt.nombre AS tipo_nombre,
            COALESCE(tce.monto_ing, 0) AS monto_ing,
            COALESCE(tce.monto_sal, 0) AS monto_sal,
            tce.observacion
        FROM transacciones_cuenta_empresa tce
        JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = tce.id_tipo_transaccion
        WHERE tce.id_empresa = v_empresa
          AND tce.estado = 'ACTIVO'
          AND tce.fecha_tran::date BETWEEN p_fecha_desde AND p_fecha_hasta
          AND (p_id_cuenta_empresa IS NULL OR p_id_cuenta_empresa = 0 OR tce.id_cuenta_empresa = p_id_cuenta_empresa)
    ),
    agrupado AS (
        SELECT 
            t.fecha,
            t.id_cuenta_empresa,
            t.created_by,
            COUNT(DISTINCT t.id_remesa) FILTER (WHERE t.id_remesa IS NOT NULL) AS cant_giros,
            -- Comisión Telegiro (costo cobrado por banco)
            SUM(CASE WHEN t.tipo_nombre ILIKE '%TELEGIRO%' OR t.observacion ILIKE '%TELEGIRO%' THEN t.monto_sal ELSE 0 END) AS comision_telegiro,
            -- Comisión ITF
            SUM(CASE WHEN t.tipo_nombre ILIKE '%ITF%' OR t.observacion ILIKE '%ITF%' THEN t.monto_sal ELSE 0 END) AS comision_itf,
            -- Otros gastos bancarios
            SUM(CASE WHEN (t.tipo_nombre ILIKE '%GASTO%' OR t.tipo_nombre ILIKE '%COMISION%') 
                      AND t.tipo_nombre NOT ILIKE '%TELEGIRO%' 
                      AND t.tipo_nombre NOT ILIKE '%ITF%' 
                      AND t.monto_sal > 0 
                 THEN t.monto_sal ELSE 0 END) AS otros_gastos,
            -- Gastos generales
            SUM(CASE WHEN t.tipo_nombre ILIKE '%RETIRO%' OR t.tipo_nombre ILIKE '%EGRESO%' THEN t.monto_sal ELSE 0 END) AS gastos,
            -- Comisiones de remesas cobradas a clientes
            SUM(COALESCE(r.comision, 0)) AS comision_servicio_giros
        FROM transacciones t
        LEFT JOIN remesas r ON r.id_remesa = t.id_remesa AND r.estado != 'ANULADA'
        GROUP BY t.fecha, t.id_cuenta_empresa, t.created_by
    ),
    consolidado AS (
        SELECT 
            ag.fecha,
            COALESCE(e.nombres || ' ' || e.apellidos, 'SISTEMA') AS usuario,
            b.nombre AS banco,
            ce.numero_cuenta AS nro_cuenta,
            COALESCE(ag.otros_gastos, 0) AS otros_gastos,
            COALESCE(ag.cant_giros, 0) AS cant_giros,
            COALESCE(ag.comision_telegiro, 0) AS comision_telegiro,
            COALESCE(ag.comision_itf, 0) AS comision_itf,
            COALESCE(ce.saldo_actual, 0) AS saldo,
            COALESCE(ag.gastos, 0) AS gastos,
            -- Utilidad = Comisiones Servicio Giros - (Comision Telegiro + Comision ITF + Otros Gastos)
            (COALESCE(ag.comision_servicio_giros, 0) - COALESCE(ag.comision_telegiro, 0) - COALESCE(ag.comision_itf, 0) - COALESCE(ag.otros_gastos, 0)) AS utilidad
        FROM agrupado ag
        JOIN cuentas_empresa ce ON ce.id_cuenta_empresa = ag.id_cuenta_empresa
        JOIN bancos b ON b.id_banco = ce.id_banco
        LEFT JOIN empleados e ON e.id_empleado = ag.created_by
        ORDER BY ag.fecha DESC, b.nombre ASC, ce.numero_cuenta ASC
    )
    SELECT 
        json_agg(c),
        json_build_object(
            'total_cant_giros', COALESCE(SUM(c.cant_giros), 0),
            'total_comision_telegiro', COALESCE(SUM(c.comision_telegiro), 0),
            'total_comision_itf', COALESCE(SUM(c.comision_itf), 0),
            'total_otros_gastos', COALESCE(SUM(c.otros_gastos), 0),
            'total_gastos', COALESCE(SUM(c.gastos), 0),
            'total_utilidad', COALESCE(SUM(c.utilidad), 0),
            'total_saldo_cuentas', COALESCE(SUM(DISTINCT c.saldo), 0)
        )
    INTO v_filas, v_totales
    FROM consolidado c;

    RETURN json_build_object(
        'exito', true,
        'datos', COALESCE(v_filas, '[]'::json),
        'totales', COALESCE(v_totales, '{}'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER FUNCTION public.sp_reporte_gerencial_movimientos_asociados(UUID, DATE, DATE, BIGINT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.sp_reporte_gerencial_movimientos_asociados(UUID, DATE, DATE, BIGINT) TO anon, authenticated;

-- Notificar a PostgREST para refrescar el cache de funciones
NOTIFY pgrst, 'reload schema';
