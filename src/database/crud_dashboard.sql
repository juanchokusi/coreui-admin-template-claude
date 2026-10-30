-- ============================================================================
-- crud_dashboard.sql
-- Módulo: Dashboard Operativo y Analítico
-- Código de Módulo: MOD-20
-- Procedimientos almacenados para KPIs, gráficos temporales y monitor operativo.
-- ============================================================================

-- ============================================================================
-- 1. sp_obtener_kpis_dashboard
-- Retorna en un único JSON los 4 KPIs superiores, multi-divisa y alertas operativas
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_kpis_dashboard;
DROP FUNCTION IF EXISTS sp_obtener_kpis_dashboard(UUID, BIGINT);

CREATE OR REPLACE FUNCTION sp_obtener_kpis_dashboard(
    p_token       UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado                 BIGINT;
    v_sesion_sucursal          BIGINT;
    v_sesion                   BIGINT;
    v_empresa                  BIGINT;
    v_rol                      VARCHAR;
    v_sucursal                 BIGINT;
    v_sucursal_nombre          VARCHAR;
    
    -- Tarjeta 1: Cajas Diarias (PEN)
    v_saldo_efectivo_cajas_pen NUMERIC(12,2) := 0.00;
    v_cajas_abiertas_count     INTEGER := 0;
    v_cajas_total_hoy          INTEGER := 0;
    
    -- Tarjeta 2: Flujo Remesas Hoy (Enviadas vs. Entregadas)
    v_remesas_env_cant_pen     INTEGER := 0;
    v_remesas_env_monto_pen    NUMERIC(12,2) := 0.00;
    v_remesas_env_cant_usd     INTEGER := 0;
    v_remesas_env_monto_usd    NUMERIC(12,2) := 0.00;
    
    v_remesas_ent_cant_pen     INTEGER := 0;
    v_remesas_ent_monto_pen    NUMERIC(12,2) := 0.00;
    v_remesas_ent_cant_usd     INTEGER := 0;
    v_remesas_ent_monto_usd    NUMERIC(12,2) := 0.00;
    
    -- Tarjeta 3: Liquidez en Agentes Corresponsales
    v_agentes_saldo_cuenta_pen   NUMERIC(12,2) := 0.00;
    v_agentes_saldo_efectivo_pen NUMERIC(12,2) := 0.00;
    v_agentes_saldo_cuenta_usd   NUMERIC(12,2) := 0.00;
    v_agentes_saldo_efectivo_usd NUMERIC(12,2) := 0.00;
    v_agentes_activos_count      INTEGER := 0;
    
    -- Tarjeta 4: Cuentas Empresa / Comisiones (Admin/Super) o Asignadas / Pendientes (Empleado)
    v_cuentas_saldo_pen          NUMERIC(12,2) := 0.00;
    v_cuentas_saldo_usd          NUMERIC(12,2) := 0.00;
    v_cuentas_count              INTEGER := 0;
    v_comisiones_pen             NUMERIC(12,2) := 0.00;
    v_comisiones_usd             NUMERIC(12,2) := 0.00;
    v_pendientes_entrega_count   INTEGER := 0;
    v_pendientes_monto_pen       NUMERIC(12,2) := 0.00;
    v_pendientes_monto_usd       NUMERIC(12,2) := 0.00;
    
    -- Alertas
    v_estado_caja_alerta         VARCHAR := 'ABIERTA_HOY';
    v_cajas_huerfanas_count      INTEGER := 0;
    v_agentes_sobregirados_count INTEGER := 0;
    v_cuentas_sobregiradas_count INTEGER := 0;
    v_caja_check                 RECORD;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sesion_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión inválida o expirada.');
    END IF;

    -- Obtener rol del empleado
    SELECT e.rol::VARCHAR INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Alcance por rol (RN-DSH-01)
    IF v_rol = 'EMPLEADO' THEN
        v_sucursal := v_sesion_sucursal;
    ELSE
        IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
            v_sucursal := p_id_sucursal;
        ELSE
            v_sucursal := NULL; -- Consolidado global de toda la empresa
        END IF;
    END IF;

    -- Nombre de la sucursal de alcance
    IF v_sucursal IS NOT NULL THEN
        SELECT s.nombre INTO v_sucursal_nombre FROM sucursales s WHERE s.id_sucursal = v_sucursal;
    ELSE
        v_sucursal_nombre := 'Todas las Sucursales (Consolidado)';
    END IF;

    -- ------------------------------------------------------------------------
    -- Tarjeta 1: Saldo Estimado Físico en Ventanilla (PEN)
    -- ------------------------------------------------------------------------
    IF v_rol = 'EMPLEADO' THEN
        SELECT 
            ROUND(COALESCE(SUM(
                c.saldo_inicial_efectivo +
                COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0) +
                COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) 
                          FROM remesas r 
                          WHERE r.id_empresa = c.id_empresa 
                            AND r.id_sucursal_origen = c.id_sucursal 
                            AND r.creado_por = c.id_empleado 
                            AND r.fecha_creacion::date = c.fecha_apertura::date 
                            AND r.estado != 'ANULADA' 
                            AND r.moneda = 'PEN'), 0) -
                COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0)
            ), 0.00), 2)::numeric(12,2),
            COUNT(c.id_caja)::INTEGER
        INTO v_saldo_efectivo_cajas_pen, v_cajas_abiertas_count
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.id_empleado = v_empleado
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE;

        SELECT COUNT(*)::INTEGER INTO v_cajas_total_hoy
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.id_empleado = v_empleado
          AND c.fecha_apertura::date = CURRENT_DATE;
    ELSE
        SELECT 
            ROUND(COALESCE(SUM(
                c.saldo_inicial_efectivo +
                COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0) +
                COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) 
                          FROM remesas r 
                          WHERE r.id_empresa = c.id_empresa 
                            AND r.id_sucursal_origen = c.id_sucursal 
                            AND r.creado_por = c.id_empleado 
                            AND r.fecha_creacion::date = c.fecha_apertura::date 
                            AND r.estado != 'ANULADA' 
                            AND r.moneda = 'PEN'), 0) -
                COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0)
            ), 0.00), 2)::numeric(12,2),
            COUNT(c.id_caja)::INTEGER
        INTO v_saldo_efectivo_cajas_pen, v_cajas_abiertas_count
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND (v_sucursal IS NULL OR c.id_sucursal = v_sucursal)
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE;

        SELECT COUNT(*)::INTEGER INTO v_cajas_total_hoy
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND (v_sucursal IS NULL OR c.id_sucursal = v_sucursal)
          AND c.fecha_apertura::date = CURRENT_DATE;
    END IF;

    -- ------------------------------------------------------------------------
    -- Tarjeta 2: Flujo de Remesas del Día (Enviadas vs. Entregadas)
    -- ------------------------------------------------------------------------
    -- Enviadas PEN
    SELECT COUNT(*)::INTEGER, ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_remesas_env_cant_pen, v_remesas_env_monto_pen
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR r.id_sucursal_origen = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.creado_por = v_empleado)
      AND r.fecha_creacion::date = CURRENT_DATE
      AND r.estado != 'ANULADA'
      AND r.moneda = 'PEN';

    -- Enviadas USD
    SELECT COUNT(*)::INTEGER, ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_remesas_env_cant_usd, v_remesas_env_monto_usd
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR r.id_sucursal_origen = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.creado_por = v_empleado)
      AND r.fecha_creacion::date = CURRENT_DATE
      AND r.estado != 'ANULADA'
      AND r.moneda = 'USD';

    -- Entregadas PEN
    SELECT COUNT(*)::INTEGER, ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_remesas_ent_cant_pen, v_remesas_ent_monto_pen
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
      AND r.fecha_entrega::date = CURRENT_DATE
      AND r.estado != 'ANULADA'
      AND COALESCE(r.moneda_pago, r.moneda) = 'PEN';

    -- Entregadas USD
    SELECT COUNT(*)::INTEGER, ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_remesas_ent_cant_usd, v_remesas_ent_monto_usd
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
      AND r.fecha_entrega::date = CURRENT_DATE
      AND r.estado != 'ANULADA'
      AND COALESCE(r.moneda_pago, r.moneda) = 'USD';

    -- ------------------------------------------------------------------------
    -- Tarjeta 3: Liquidez en Agentes Bancarios
    -- ------------------------------------------------------------------------
    -- PEN
    SELECT 
        ROUND(COALESCE(SUM(a.saldo_cuenta_actual), 0.00), 2)::numeric(12,2),
        ROUND(COALESCE(SUM(a.saldo_efectivo_actual), 0.00), 2)::numeric(12,2)
    INTO v_agentes_saldo_cuenta_pen, v_agentes_saldo_efectivo_pen
    FROM agentes_bancarios a
    WHERE a.id_empresa = v_empresa
      AND a.activo = true
      AND a.moneda = 'PEN'
      AND (v_sucursal IS NULL OR EXISTS (
          SELECT 1 FROM asignacion_agentes_sucursales aas 
          WHERE aas.id_agente = a.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado = 'ACTIVO'
      ));

    -- USD
    SELECT 
        ROUND(COALESCE(SUM(a.saldo_cuenta_actual), 0.00), 2)::numeric(12,2),
        ROUND(COALESCE(SUM(a.saldo_efectivo_actual), 0.00), 2)::numeric(12,2)
    INTO v_agentes_saldo_cuenta_usd, v_agentes_saldo_efectivo_usd
    FROM agentes_bancarios a
    WHERE a.id_empresa = v_empresa
      AND a.activo = true
      AND a.moneda = 'USD'
      AND (v_sucursal IS NULL OR EXISTS (
          SELECT 1 FROM asignacion_agentes_sucursales aas 
          WHERE aas.id_agente = a.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado = 'ACTIVO'
      ));

    SELECT COUNT(*)::INTEGER INTO v_agentes_activos_count
    FROM agentes_bancarios a
    WHERE a.id_empresa = v_empresa
      AND a.activo = true
      AND (v_sucursal IS NULL OR EXISTS (
          SELECT 1 FROM asignacion_agentes_sucursales aas 
          WHERE aas.id_agente = a.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado = 'ACTIVO'
      ));

    -- ------------------------------------------------------------------------
    -- Tarjeta 4: Indicador Diferenciado según Rol
    -- ------------------------------------------------------------------------
    IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
        -- Saldos en Cuentas Corporativas
        SELECT 
            ROUND(COALESCE(SUM(CASE WHEN ce.moneda = 'PEN' THEN ce.saldo_actual ELSE 0 END), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(CASE WHEN ce.moneda = 'USD' THEN ce.saldo_actual ELSE 0 END), 0.00), 2)::numeric(12,2),
            COUNT(*)::INTEGER
        INTO v_cuentas_saldo_pen, v_cuentas_saldo_usd, v_cuentas_count
        FROM cuentas_empresa ce
        WHERE ce.id_empresa = v_empresa AND ce.activo = true AND ce.estado = 'ACTIVO';

        -- Comisiones generadas hoy
        SELECT 
            ROUND(COALESCE(SUM(CASE WHEN r.moneda = 'PEN' THEN r.comision ELSE 0 END), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(CASE WHEN r.moneda = 'USD' THEN r.comision ELSE 0 END), 0.00), 2)::numeric(12,2)
        INTO v_comisiones_pen, v_comisiones_usd
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND (v_sucursal IS NULL OR r.id_sucursal_origen = v_sucursal)
          AND r.fecha_creacion::date = CURRENT_DATE
          AND r.estado != 'ANULADA';
    ELSE
        -- Empleado: Solo Cuentas Corporativas asignadas a él
        SELECT 
            ROUND(COALESCE(SUM(CASE WHEN ce.moneda = 'PEN' THEN ce.saldo_actual ELSE 0 END), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(CASE WHEN ce.moneda = 'USD' THEN ce.saldo_actual ELSE 0 END), 0.00), 2)::numeric(12,2),
            COUNT(ce.id_cuenta_empresa)::INTEGER
        INTO v_cuentas_saldo_pen, v_cuentas_saldo_usd, v_cuentas_count
        FROM cuentas_empresa ce
        JOIN asignacion_cuenta_empleado ace ON ace.id_cuenta_empresa = ce.id_cuenta_empresa
        WHERE ce.id_empresa = v_empresa 
          AND ce.activo = true 
          AND ce.estado = 'ACTIVO'
          AND ace.id_empleado = v_empleado
          AND ace.estado = 'ACTIVO';

        -- Remesas pendientes de entrega en su sucursal
        SELECT 
            COUNT(*)::INTEGER,
            ROUND(COALESCE(SUM(CASE WHEN r.moneda = 'PEN' THEN r.monto ELSE 0 END), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(CASE WHEN r.moneda = 'USD' THEN r.monto ELSE 0 END), 0.00), 2)::numeric(12,2)
        INTO v_pendientes_entrega_count, v_pendientes_monto_pen, v_pendientes_monto_usd
        FROM remesas r
        WHERE r.id_empresa = v_empresa
          AND r.id_sucursal_destino = v_sucursal
          AND r.estado IN ('REGISTRADA', 'COBRADA_PARCIALMENTE');
    END IF;

    -- ------------------------------------------------------------------------
    -- Alertas Operativas Inteligentes
    -- ------------------------------------------------------------------------
    -- 1. Alerta de estado de caja para la sucursal activa
    IF v_sucursal IS NOT NULL THEN
        -- Buscar caja huérfana previa
        SELECT * INTO v_caja_check
        FROM cajas
        WHERE id_empresa = v_empresa
          AND id_sucursal = v_sucursal
          AND estado = 'ABIERTA'
          AND fecha_apertura::date < CURRENT_DATE
        ORDER BY fecha_apertura DESC
        LIMIT 1;

        IF v_caja_check.id_caja IS NOT NULL THEN
            v_estado_caja_alerta := 'PENDIENTE_CIERRE';
        ELSE
            -- Buscar si hay caja abierta hoy
            SELECT * INTO v_caja_check
            FROM cajas
            WHERE id_empresa = v_empresa
              AND id_sucursal = v_sucursal
              AND estado = 'ABIERTA'
              AND fecha_apertura::date = CURRENT_DATE
            LIMIT 1;

            IF v_caja_check.id_caja IS NOT NULL THEN
                v_estado_caja_alerta := 'ABIERTA_HOY';
            ELSE
                -- Verificar si hubo caja cerrada hoy
                SELECT * INTO v_caja_check
                FROM cajas
                WHERE id_empresa = v_empresa
                  AND id_sucursal = v_sucursal
                  AND estado = 'CERRADA'
                  AND fecha_apertura::date = CURRENT_DATE
                LIMIT 1;

                IF v_caja_check.id_caja IS NOT NULL THEN
                    v_estado_caja_alerta := 'CERRADA_HOY';
                ELSE
                    v_estado_caja_alerta := 'SIN_CAJA_HOY';
                END IF;
            END IF;
        END IF;
    END IF;

    -- 2. Conteo de cajas huérfanas
    SELECT COUNT(*)::INTEGER INTO v_cajas_huerfanas_count
    FROM cajas c
    WHERE c.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR c.id_sucursal = v_sucursal)
      AND c.estado = 'ABIERTA'
      AND c.fecha_apertura::date < CURRENT_DATE;

    -- 3. Agentes sobregirados (< 0)
    SELECT COUNT(*)::INTEGER INTO v_agentes_sobregirados_count
    FROM agentes_bancarios a
    WHERE a.id_empresa = v_empresa
      AND a.activo = true
      AND (a.saldo_cuenta_actual < 0 OR a.saldo_efectivo_actual < 0)
      AND (v_sucursal IS NULL OR EXISTS (
          SELECT 1 FROM asignacion_agentes_sucursales aas 
          WHERE aas.id_agente = a.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado = 'ACTIVO'
      ));

    -- 4. Cuentas empresa sobregiradas (< 0)
    SELECT COUNT(*)::INTEGER INTO v_cuentas_sobregiradas_count
    FROM cuentas_empresa ce
    WHERE ce.id_empresa = v_empresa
      AND ce.activo = true
      AND ce.saldo_actual < 0
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR EXISTS (
          SELECT 1 FROM asignacion_cuenta_empleado ace 
          WHERE ace.id_cuenta_empresa = ce.id_cuenta_empresa AND ace.id_empleado = v_empleado AND ace.estado = 'ACTIVO'
      ));

    -- Retornar estructura consolidada tipada
    RETURN json_build_object(
        'exito', true,
        'rol', v_rol,
        'id_sucursal', v_sucursal,
        'sucursal_nombre', v_sucursal_nombre,
        'kpis', json_build_object(
            'tarjeta1_efectivo_cajas', json_build_object(
                'saldo_estimado_pen', v_saldo_efectivo_cajas_pen,
                'cajas_abiertas_count', v_cajas_abiertas_count,
                'cajas_total_count', v_cajas_total_hoy
            ),
            'tarjeta2_flujo_remesas_hoy', json_build_object(
                'enviadas', json_build_object(
                    'cantidad', (v_remesas_env_cant_pen + v_remesas_env_cant_usd),
                    'cantidad_pen', v_remesas_env_cant_pen,
                    'monto_pen', v_remesas_env_monto_pen,
                    'cantidad_usd', v_remesas_env_cant_usd,
                    'monto_usd', v_remesas_env_monto_usd
                ),
                'entregadas', json_build_object(
                    'cantidad', (v_remesas_ent_cant_pen + v_remesas_ent_cant_usd),
                    'cantidad_pen', v_remesas_ent_cant_pen,
                    'monto_pen', v_remesas_ent_monto_pen,
                    'cantidad_usd', v_remesas_ent_cant_usd,
                    'monto_usd', v_remesas_ent_monto_usd
                )
            ),
            'tarjeta3_liquidez_agentes', json_build_object(
                'agentes_activos_count', v_agentes_activos_count,
                'pen', json_build_object(
                    'saldo_cuenta', v_agentes_saldo_cuenta_pen,
                    'saldo_efectivo', v_agentes_saldo_efectivo_pen,
                    'saldo_total', ROUND(v_agentes_saldo_cuenta_pen + v_agentes_saldo_efectivo_pen, 2)::numeric(12,2)
                ),
                'usd', json_build_object(
                    'saldo_cuenta', v_agentes_saldo_cuenta_usd,
                    'saldo_efectivo', v_agentes_saldo_efectivo_usd,
                    'saldo_total', ROUND(v_agentes_saldo_cuenta_usd + v_agentes_saldo_efectivo_usd, 2)::numeric(12,2)
                )
            ),
            'tarjeta4_rol_indicador', json_build_object(
                'tipo_vista', CASE WHEN v_rol IN ('ADMIN', 'SUPERVISOR') THEN 'ADMIN_SUPERVISOR' ELSE 'EMPLEADO' END,
                'cuentas_empresa', json_build_object(
                    'cuentas_count', v_cuentas_count,
                    'saldo_pen', v_cuentas_saldo_pen,
                    'saldo_usd', v_cuentas_saldo_usd
                ),
                'comisiones_hoy', json_build_object(
                    'monto_pen', v_comisiones_pen,
                    'monto_usd', v_comisiones_usd
                ),
                'remesas_pendientes_entrega', json_build_object(
                    'cantidad', v_pendientes_entrega_count,
                    'monto_pen', v_pendientes_monto_pen,
                    'monto_usd', v_pendientes_monto_usd
                )
            )
        ),
        'alertas', json_build_object(
            'estado_caja', v_estado_caja_alerta,
            'cajas_huerfanas_count', v_cajas_huerfanas_count,
            'agentes_sobregirados_count', v_agentes_sobregirados_count,
            'cuentas_sobregiradas_count', v_cuentas_sobregiradas_count
        )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_kpis_dashboard(UUID, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 2. sp_obtener_grafico_dashboard
-- Genera series temporales (7D, MES, ANIO) y pie de distribución por canal
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_grafico_dashboard;
DROP FUNCTION IF EXISTS sp_obtener_grafico_dashboard(UUID, VARCHAR, VARCHAR, BIGINT);
DROP FUNCTION IF EXISTS sp_obtener_grafico_dashboard(UUID, TEXT, TEXT, BIGINT);

CREATE OR REPLACE FUNCTION sp_obtener_grafico_dashboard(
    p_token       UUID,
    p_periodo     TEXT DEFAULT '7D',
    p_moneda      TEXT DEFAULT 'PEN',
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado             BIGINT;
    v_sesion_sucursal      BIGINT;
    v_sesion               BIGINT;
    v_empresa              BIGINT;
    v_rol                  VARCHAR;
    v_sucursal             BIGINT;
    v_periodo              TEXT;
    v_moneda               TEXT;
    
    v_labels               JSON;
    v_series_enviadas      JSON;
    v_series_entregadas    JSON;
    v_series_agentes       JSON;
    
    v_total_enviadas       NUMERIC(12,2) := 0.00;
    v_total_entregadas     NUMERIC(12,2) := 0.00;
    v_total_agentes        NUMERIC(12,2) := 0.00;
    
    -- Resumen por canal para el footer del gráfico
    v_monto_efectivo       NUMERIC(12,2) := 0.00;
    v_cant_efectivo        INTEGER := 0;
    v_monto_asociado       NUMERIC(12,2) := 0.00;
    v_cant_asociado        INTEGER := 0;
    v_monto_agente         NUMERIC(12,2) := 0.00;
    v_cant_agente          INTEGER := 0;
    v_monto_pendientes     NUMERIC(12,2) := 0.00;
    v_cant_pendientes      INTEGER := 0;
    v_total_liquidado      NUMERIC(12,2) := 0.00;
    
    v_fecha_inicio         DATE;
    v_fecha_fin            DATE := CURRENT_DATE;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sesion_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión inválida o expirada.');
    END IF;

    SELECT e.rol::VARCHAR INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Alcance por rol
    IF v_rol = 'EMPLEADO' THEN
        v_sucursal := v_sesion_sucursal;
    ELSE
        IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
            v_sucursal := p_id_sucursal;
        ELSE
            v_sucursal := NULL;
        END IF;
    END IF;

    -- Normalizar parámetros
    v_periodo := UPPER(COALESCE(NULLIF(TRIM(p_periodo), ''), '7D'));
    v_moneda  := UPPER(COALESCE(NULLIF(TRIM(p_moneda), ''), 'PEN'));
    IF v_moneda NOT IN ('PEN', 'USD') THEN
        v_moneda := 'PEN';
    END IF;

    -- Determinar ventana de tiempo
    IF v_periodo = 'MES' THEN
        v_fecha_inicio := date_trunc('month', CURRENT_DATE)::DATE;
    ELSIF v_periodo = 'ANIO' THEN
        v_fecha_inicio := date_trunc('year', CURRENT_DATE)::DATE;
    ELSE -- '7D'
        v_periodo := '7D';
        v_fecha_inicio := (CURRENT_DATE - 6);
    END IF;

    -- ------------------------------------------------------------------------
    -- Generar Series Temporales
    -- ------------------------------------------------------------------------
    IF v_periodo IN ('7D', 'MES') THEN
        -- Agrupación diaria
        WITH dias AS (
            SELECT generate_series(v_fecha_inicio::timestamp, v_fecha_fin::timestamp, '1 day'::interval)::DATE AS dia
        ),
        datos_enviadas AS (
            SELECT 
                r.fecha_creacion::DATE AS dia,
                COALESCE(SUM(r.monto + r.comision + r.otros_gastos), 0.00) AS total
            FROM remesas r
            WHERE r.id_empresa = v_empresa
              AND (v_sucursal IS NULL OR r.id_sucursal_origen = v_sucursal)
              AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.creado_por = v_empleado)
              AND r.estado::TEXT != 'ANULADA'
              AND r.moneda::TEXT = v_moneda
              AND r.fecha_creacion::DATE >= v_fecha_inicio
              AND r.fecha_creacion::DATE <= v_fecha_fin
            GROUP BY r.fecha_creacion::DATE
        ),
        datos_entregadas AS (
            SELECT 
                r.fecha_entrega::DATE AS dia,
                COALESCE(SUM(r.monto), 0.00) AS total
            FROM remesas r
            WHERE r.id_empresa = v_empresa
              AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
              AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
              AND r.estado::TEXT != 'ANULADA'
              AND COALESCE(r.moneda_pago::TEXT, r.moneda::TEXT) = v_moneda
              AND r.fecha_entrega::DATE >= v_fecha_inicio
              AND r.fecha_entrega::DATE <= v_fecha_fin
            GROUP BY r.fecha_entrega::DATE
        ),
        datos_agentes AS (
            SELECT 
                ta.fecha_tran::DATE AS dia,
                COALESCE(SUM(COALESCE(ta.monto_ing, 0) + COALESCE(ta.monto_sal, 0)), 0.00) AS total
            FROM transacciones_agente ta
            JOIN agentes_bancarios a ON a.id_agente = ta.id_agente
            WHERE ta.id_empresa = v_empresa
              AND ta.estado::TEXT = 'ACTIVO'
              AND a.moneda::TEXT = v_moneda
              AND (v_sucursal IS NULL OR EXISTS (
                  SELECT 1 FROM asignacion_agentes_sucursales aas 
                  WHERE aas.id_agente = ta.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado::TEXT = 'ACTIVO'
              ))
              AND ta.fecha_tran::DATE >= v_fecha_inicio
              AND ta.fecha_tran::DATE <= v_fecha_fin
            GROUP BY ta.fecha_tran::DATE
        ),
        consolidado AS (
            SELECT 
                d.dia,
                to_char(d.dia, 'DD/MM') AS label,
                ROUND(COALESCE(env.total, 0.00), 2)::numeric(12,2) AS m_enviadas,
                ROUND(COALESCE(ent.total, 0.00), 2)::numeric(12,2) AS m_entregadas,
                ROUND(COALESCE(ag.total, 0.00), 2)::numeric(12,2) AS m_agentes
            FROM dias d
            LEFT JOIN datos_enviadas env ON env.dia = d.dia
            LEFT JOIN datos_entregadas ent ON ent.dia = d.dia
            LEFT JOIN datos_agentes ag ON ag.dia = d.dia
            ORDER BY d.dia ASC
        )
        SELECT 
            json_agg(label),
            json_agg(m_enviadas),
            json_agg(m_entregadas),
            json_agg(m_agentes),
            ROUND(COALESCE(SUM(m_enviadas), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(m_entregadas), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(m_agentes), 0.00), 2)::numeric(12,2)
        INTO v_labels, v_series_enviadas, v_series_entregadas, v_series_agentes,
             v_total_enviadas, v_total_entregadas, v_total_agentes
        FROM consolidado;

    ELSE
        -- Agrupación mensual para 'ANIO'
        WITH meses AS (
            SELECT generate_series(date_trunc('year', CURRENT_DATE)::timestamp, 
                                   (date_trunc('year', CURRENT_DATE) + INTERVAL '11 months')::timestamp, 
                                   '1 month'::interval)::DATE AS mes
        ),
        datos_enviadas_mes AS (
            SELECT 
                date_trunc('month', r.fecha_creacion)::DATE AS mes,
                COALESCE(SUM(r.monto + r.comision + r.otros_gastos), 0.00) AS total
            FROM remesas r
            WHERE r.id_empresa = v_empresa
              AND (v_sucursal IS NULL OR r.id_sucursal_origen = v_sucursal)
              AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.creado_por = v_empleado)
              AND r.estado::TEXT != 'ANULADA'
              AND r.moneda::TEXT = v_moneda
              AND r.fecha_creacion::DATE >= v_fecha_inicio
              AND r.fecha_creacion::DATE <= (date_trunc('year', CURRENT_DATE) + INTERVAL '1 year' - INTERVAL '1 day')::DATE
            GROUP BY date_trunc('month', r.fecha_creacion)::DATE
        ),
        datos_entregadas_mes AS (
            SELECT 
                date_trunc('month', r.fecha_entrega)::DATE AS mes,
                COALESCE(SUM(r.monto), 0.00) AS total
            FROM remesas r
            WHERE r.id_empresa = v_empresa
              AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
              AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
              AND r.estado::TEXT != 'ANULADA'
              AND COALESCE(r.moneda_pago::TEXT, r.moneda::TEXT) = v_moneda
              AND r.fecha_entrega::DATE >= v_fecha_inicio
              AND r.fecha_entrega::DATE <= (date_trunc('year', CURRENT_DATE) + INTERVAL '1 year' - INTERVAL '1 day')::DATE
            GROUP BY date_trunc('month', r.fecha_entrega)::DATE
        ),
        datos_agentes_mes AS (
            SELECT 
                date_trunc('month', ta.fecha_tran)::DATE AS mes,
                COALESCE(SUM(COALESCE(ta.monto_ing, 0) + COALESCE(ta.monto_sal, 0)), 0.00) AS total
            FROM transacciones_agente ta
            JOIN agentes_bancarios a ON a.id_agente = ta.id_agente
            WHERE ta.id_empresa = v_empresa
              AND ta.estado::TEXT = 'ACTIVO'
              AND a.moneda::TEXT = v_moneda
              AND (v_sucursal IS NULL OR EXISTS (
                  SELECT 1 FROM asignacion_agentes_sucursales aas 
                  WHERE aas.id_agente = ta.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado::TEXT = 'ACTIVO'
              ))
              AND ta.fecha_tran::DATE >= v_fecha_inicio
              AND ta.fecha_tran::DATE <= (date_trunc('year', CURRENT_DATE) + INTERVAL '1 year' - INTERVAL '1 day')::DATE
            GROUP BY date_trunc('month', ta.fecha_tran)::DATE
        ),
        consolidado_mes AS (
            SELECT 
                m.mes,
                to_char(m.mes, 'Mon') AS label,
                ROUND(COALESCE(env.total, 0.00), 2)::numeric(12,2) AS m_enviadas,
                ROUND(COALESCE(ent.total, 0.00), 2)::numeric(12,2) AS m_entregadas,
                ROUND(COALESCE(ag.total, 0.00), 2)::numeric(12,2) AS m_agentes
            FROM meses m
            LEFT JOIN datos_enviadas_mes env ON env.mes = m.mes
            LEFT JOIN datos_entregadas_mes ent ON ent.mes = m.mes
            LEFT JOIN datos_agentes_mes ag ON ag.mes = m.mes
            ORDER BY m.mes ASC
        )
        SELECT 
            json_agg(label),
            json_agg(m_enviadas),
            json_agg(m_entregadas),
            json_agg(m_agentes),
            ROUND(COALESCE(SUM(m_enviadas), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(m_entregadas), 0.00), 2)::numeric(12,2),
            ROUND(COALESCE(SUM(m_agentes), 0.00), 2)::numeric(12,2)
        INTO v_labels, v_series_enviadas, v_series_entregadas, v_series_agentes,
             v_total_enviadas, v_total_entregadas, v_total_agentes
        FROM consolidado_mes;
    END IF;

    -- ------------------------------------------------------------------------
    -- Resumen por Canal de Liquidación (Pie / Footer del Gráfico)
    -- ------------------------------------------------------------------------
    -- Remesas Pagadas en Efectivo (Ventanilla)
    SELECT 
        COUNT(*)::INTEGER, 
        ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_cant_efectivo, v_monto_efectivo
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
      AND r.estado::TEXT = 'COBRADA'
      AND COALESCE(r.moneda_pago::TEXT, r.moneda::TEXT) = v_moneda
      AND r.fecha_entrega::DATE >= v_fecha_inicio
      AND r.fecha_entrega::DATE <= v_fecha_fin
      AND (r.origen_pago::TEXT = 'EFECTIVO' OR (r.origen_pago IS NULL AND r.modo_entrega::TEXT = 'EFECTIVO'));

    -- Remesas Pagadas desde Asociado (Cuentas Empresa)
    SELECT 
        COUNT(*)::INTEGER, 
        ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_cant_asociado, v_monto_asociado
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
      AND r.estado::TEXT = 'COBRADA'
      AND COALESCE(r.moneda_pago::TEXT, r.moneda::TEXT) = v_moneda
      AND r.fecha_entrega::DATE >= v_fecha_inicio
      AND r.fecha_entrega::DATE <= v_fecha_fin
      AND r.origen_pago::TEXT = 'ASOCIADO';

    -- Remesas Pagadas desde Agente Bancario
    SELECT 
        COUNT(*)::INTEGER, 
        ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_cant_agente, v_monto_agente
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR COALESCE(r.id_sucursal_entrega, r.id_sucursal_destino) = v_sucursal)
      AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR r.entregado_por = v_empleado)
      AND r.estado::TEXT = 'COBRADA'
      AND COALESCE(r.moneda_pago::TEXT, r.moneda::TEXT) = v_moneda
      AND r.fecha_entrega::DATE >= v_fecha_inicio
      AND r.fecha_entrega::DATE <= v_fecha_fin
      AND r.origen_pago::TEXT = 'AGENTE';

    -- Remesas Pendientes de Cobro creadas en el período
    SELECT 
        COUNT(*)::INTEGER, 
        ROUND(COALESCE(SUM(r.monto), 0.00), 2)::numeric(12,2)
    INTO v_cant_pendientes, v_monto_pendientes
    FROM remesas r
    WHERE r.id_empresa = v_empresa
      AND (v_sucursal IS NULL OR r.id_sucursal_destino = v_sucursal)
      AND r.estado::TEXT IN ('REGISTRADA', 'COBRADA_PARCIALMENTE')
      AND r.moneda::TEXT = v_moneda
      AND r.fecha_creacion::DATE >= v_fecha_inicio
      AND r.fecha_creacion::DATE <= v_fecha_fin;

    v_total_liquidado := v_monto_efectivo + v_monto_asociado + v_monto_agente;

    RETURN json_build_object(
        'exito', true,
        'periodo', v_periodo,
        'moneda', v_moneda,
        'labels', COALESCE(v_labels, '[]'::json),
        'series', json_build_object(
            'remesas_enviadas', COALESCE(v_series_enviadas, '[]'::json),
            'remesas_entregadas', COALESCE(v_series_entregadas, '[]'::json),
            'operaciones_agente', COALESCE(v_series_agentes, '[]'::json)
        ),
        'totales', json_build_object(
            'total_enviadas', v_total_enviadas,
            'total_entregadas', v_total_entregadas,
            'total_agentes', v_total_agentes
        ),
        'resumen_canales', json_build_object(
            'total_liquidado', v_total_liquidado,
            'efectivo_ventanilla', json_build_object(
                'monto', v_monto_efectivo,
                'cantidad', v_cant_efectivo,
                'porcentaje', CASE WHEN v_total_liquidado > 0 THEN ROUND((v_monto_efectivo / v_total_liquidado) * 100, 2)::numeric(5,2) ELSE 0.00 END
            ),
            'asociado_cuenta', json_build_object(
                'monto', v_monto_asociado,
                'cantidad', v_cant_asociado,
                'porcentaje', CASE WHEN v_total_liquidado > 0 THEN ROUND((v_monto_asociado / v_total_liquidado) * 100, 2)::numeric(5,2) ELSE 0.00 END
            ),
            'agente_bancario', json_build_object(
                'monto', v_monto_agente,
                'cantidad', v_cant_agente,
                'porcentaje', CASE WHEN v_total_liquidado > 0 THEN ROUND((v_monto_agente / v_total_liquidado) * 100, 2)::numeric(5,2) ELSE 0.00 END
            ),
            'pendientes_cobro', json_build_object(
                'monto', v_monto_pendientes,
                'cantidad', v_cant_pendientes
            )
        )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_grafico_dashboard(UUID, TEXT, TEXT, BIGINT) TO anon, authenticated;


-- ============================================================================
-- 3. sp_obtener_monitor_operativo_dashboard
-- Retorna Cajas Diarias del día, Agentes Corresponsales y Remesas Pendientes
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_monitor_operativo_dashboard;
DROP FUNCTION IF EXISTS sp_obtener_monitor_operativo_dashboard(UUID, BIGINT);

CREATE OR REPLACE FUNCTION sp_obtener_monitor_operativo_dashboard(
    p_token       UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado             BIGINT;
    v_sesion_sucursal      BIGINT;
    v_sesion               BIGINT;
    v_empresa              BIGINT;
    v_rol                  VARCHAR;
    v_sucursal             BIGINT;
    
    v_cajas_dia            JSON;
    v_agentes_activos      JSON;
    v_remesas_pendientes   JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sesion_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión inválida o expirada.');
    END IF;

    SELECT e.rol::VARCHAR INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Alcance por rol
    IF v_rol = 'EMPLEADO' THEN
        v_sucursal := v_sesion_sucursal;
    ELSE
        IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
            v_sucursal := p_id_sucursal;
        ELSE
            v_sucursal := NULL;
        END IF;
    END IF;

    -- ------------------------------------------------------------------------
    -- 1. Cajas del Día (o cajas abiertas huérfanas)
    -- ------------------------------------------------------------------------
    SELECT json_agg(c_row) INTO v_cajas_dia
    FROM (
        SELECT 
            c.id_caja,
            c.id_empleado,
            (e.nombres || ' ' || e.apellidos) AS cajero_nombre,
            s.nombre AS sucursal_nombre,
            c.fecha_apertura,
            c.fecha_cierre,
            c.saldo_inicial_efectivo,
            c.saldo_final_efectivo,
            c.estado::TEXT AS estado,
            ROUND(COALESCE(
                (c.saldo_inicial_efectivo + 
                 COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio::TEXT = 'EFECTIVO' AND m.estado::TEXT = 'ACTIVO'), 0) +
                 COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) 
                           FROM remesas r 
                           WHERE r.id_empresa = c.id_empresa 
                             AND r.id_sucursal_origen = c.id_sucursal 
                             AND r.creado_por = c.id_empleado 
                             AND r.fecha_creacion::date = c.fecha_apertura::date 
                             AND r.estado::TEXT != 'ANULADA' 
                             AND r.moneda::TEXT = 'PEN'), 0) -
                 COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio::TEXT = 'EFECTIVO' AND m.estado::TEXT = 'ACTIVO'), 0)
                ), c.saldo_inicial_efectivo
            ), 2)::numeric(12,2) AS saldo_estimado,
            (c.id_empleado = v_empleado) AS es_mi_caja
        FROM cajas c
        JOIN empleados e ON e.id_empleado = c.id_empleado
        JOIN sucursales s ON s.id_sucursal = c.id_sucursal
        WHERE c.id_empresa = v_empresa
          AND (v_sucursal IS NULL OR c.id_sucursal = v_sucursal)
          AND (v_rol IN ('ADMIN', 'SUPERVISOR') OR c.id_empleado = v_empleado)
          AND (c.fecha_apertura::DATE = CURRENT_DATE OR c.estado::TEXT = 'ABIERTA')
        ORDER BY (c.estado::TEXT = 'ABIERTA') DESC, c.fecha_apertura DESC
    ) c_row;

    -- ------------------------------------------------------------------------
    -- 2. Agentes Bancarios y Turno en Vivo
    -- ------------------------------------------------------------------------
    SELECT json_agg(a_row) INTO v_agentes_activos
    FROM (
        SELECT 
            a.id_agente,
            a.nombre_agente,
            b.nombre AS banco_nombre,
            b.abreviatura AS banco_abreviatura,
            b.logo_url AS banco_logo_url,
            a.numero_cuenta,
            a.moneda::TEXT AS moneda,
            a.saldo_cuenta_actual,
            a.saldo_efectivo_actual,
            ROUND(a.saldo_cuenta_actual + a.saldo_efectivo_actual, 2)::numeric(12,2) AS saldo_total,
            COALESCE(t_act.estado::TEXT, 'SIN_TURNO') AS estado_turno,
            t_act.id_turno_agente,
            t_act.fecha_apertura AS turno_fecha_apertura,
            (emp.nombres || ' ' || emp.apellidos) AS cajero_turno
        FROM agentes_bancarios a
        JOIN bancos b ON b.id_banco = a.id_banco
        LEFT JOIN LATERAL (
            SELECT t.id_turno_agente, t.id_empleado, t.estado, t.fecha_apertura
            FROM turnos_agente t
            WHERE t.id_agente = a.id_agente AND t.estado::TEXT = 'ABIERTA'
            ORDER BY t.fecha_apertura DESC
            LIMIT 1
        ) t_act ON true
        LEFT JOIN empleados emp ON emp.id_empleado = t_act.id_empleado
        WHERE a.id_empresa = v_empresa
          AND a.activo = true
          AND (v_sucursal IS NULL OR EXISTS (
              SELECT 1 FROM asignacion_agentes_sucursales aas 
              WHERE aas.id_agente = a.id_agente AND aas.id_sucursal = v_sucursal AND aas.estado::TEXT = 'ACTIVO'
          ))
        ORDER BY (t_act.id_turno_agente IS NOT NULL) DESC, a.nombre_agente ASC
    ) a_row;

    -- ------------------------------------------------------------------------
    -- 3. Top 10 Remesas Pendientes de Cobro
    -- ------------------------------------------------------------------------
    SELECT json_agg(r_row) INTO v_remesas_pendientes
    FROM (
        SELECT 
            r.id_remesa,
            r.codigo_remesa,
            TRIM(COALESCE(c_rem.razon_social, c_rem.nombres || ' ' || COALESCE(c_rem.apellidos, ''))) AS remitente_nombre,
            TRIM(COALESCE(c_ben.razon_social, c_ben.nombres || ' ' || COALESCE(c_ben.apellidos, ''))) AS beneficiario_nombre,
            so.nombre AS sucursal_origen_nombre,
            sd.nombre AS sucursal_destino_nombre,
            r.modo_entrega::TEXT AS modo_entrega,
            r.monto,
            r.moneda,
            r.estado::TEXT AS estado,
            r.fecha_creacion
        FROM remesas r
        JOIN clientes c_rem ON c_rem.id_cliente = r.id_remitente
        JOIN clientes c_ben ON c_ben.id_cliente = r.id_beneficiario
        JOIN sucursales so ON so.id_sucursal = r.id_sucursal_origen
        JOIN sucursales sd ON sd.id_sucursal = r.id_sucursal_destino
        WHERE r.id_empresa = v_empresa
          AND (v_sucursal IS NULL OR r.id_sucursal_destino = v_sucursal)
          AND r.estado::TEXT IN ('REGISTRADA', 'COBRADA_PARCIALMENTE')
        ORDER BY r.fecha_creacion DESC
        LIMIT 10
    ) r_row;

    RETURN json_build_object(
        'exito', true,
        'cajas_dia', COALESCE(v_cajas_dia, '[]'::json),
        'agentes_activos', COALESCE(v_agentes_activos, '[]'::json),
        'remesas_pendientes', COALESCE(v_remesas_pendientes, '[]'::json)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_monitor_operativo_dashboard(UUID, BIGINT) TO anon, authenticated;

-- Notificar recarga del schema cache de PostgREST
NOTIFY pgrst, 'reload schema';

