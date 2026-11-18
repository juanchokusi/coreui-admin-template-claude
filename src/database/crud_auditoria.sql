-- ============================================================================
-- CONSOLA CENTRAL DE AUDITORÍA, ANULACIONES Y TRAZABILIDAD (MÓDULO 3)
-- Archivo: crud_auditoria.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. sp_auditoria_anulaciones_consolidadas
-- Feed histórico de todas las operaciones anuladas en la empresa con KPIs y filtros
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.sp_auditoria_anulaciones_consolidadas(UUID, JSONB);

CREATE OR REPLACE FUNCTION public.sp_auditoria_anulaciones_consolidadas(
    p_token UUID,
    p_filtros JSONB DEFAULT '{}'::jsonb
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_fecha_inicio DATE;
    v_fecha_fin DATE;
    v_modulo TEXT;
    v_id_sucursal BIGINT;
    v_busqueda TEXT;
    v_limit INT;
    v_offset INT;
    v_total INT := 0;
    v_kpis JSON;
    v_resultado JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol::VARCHAR INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado. Exclusivo para Administrador o Supervisor.');
    END IF;

    -- 2. Extraer parámetros del JSONB
    v_fecha_inicio := NULLIF(p_filtros->>'fecha_inicio', '')::DATE;
    v_fecha_fin := NULLIF(p_filtros->>'fecha_fin', '')::DATE;
    v_modulo := NULLIF(TRIM(p_filtros->>'modulo'), '');
    v_id_sucursal := NULLIF(p_filtros->>'id_sucursal', '')::BIGINT;
    v_busqueda := NULLIF(TRIM(p_filtros->>'busqueda'), '');
    v_limit := COALESCE(NULLIF(p_filtros->>'limit', '')::INT, 50);
    v_offset := COALESCE(NULLIF(p_filtros->>'offset', '')::INT, 0);

    -- 3. Crear vista temporal con UNION ALL de todas las anulaciones
    WITH todas_anulaciones AS (
        -- 3.1 Remesas / Giros Anulados
        SELECT 
            'REMESAS'::VARCHAR AS modulo,
            'Remesa / Giro'::VARCHAR AS tipo_operacion,
            r.id_remesa::VARCHAR AS id_referencia,
            r.codigo_remesa::VARCHAR AS codigo_operacion,
            r.fecha_creacion AS fecha_operacion,
            r.updated_at AS fecha_anulacion,
            r.id_sucursal_origen AS id_sucursal,
            so.nombre AS sucursal_nombre,
            r.monto AS monto,
            r.moneda AS moneda,
            TRIM(COALESCE(ec.nombres, '') || ' ' || COALESCE(ec.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(r.observacion, 'Sin observación registrada')::TEXT AS motivo_anulacion,
            json_build_object(
                'codigo_remesa', r.codigo_remesa,
                'modo_entrega', r.modo_entrega,
                'sucursal_destino', sd.nombre,
                'comision', r.comision
            ) AS detalles_extra
        FROM remesas r
        JOIN sucursales so ON so.id_sucursal = r.id_sucursal_origen
        JOIN sucursales sd ON sd.id_sucursal = r.id_sucursal_destino
        LEFT JOIN empleados ec ON ec.id_empleado = r.creado_por
        WHERE r.id_empresa = v_empresa
          AND r.estado = 'ANULADA'

        UNION ALL

        -- 3.2 Movimientos de Caja Física Anulados (Egresos e Ingresos manuales)
        SELECT 
            'CAJA_FISICA'::VARCHAR AS modulo,
            CASE 
                WHEN COALESCE(mc.monto_salida, 0) > 0 THEN 'Egreso de Caja'
                ELSE 'Ingreso de Caja'
            END::VARCHAR AS tipo_operacion,
            mc.id_movimiento_caja::VARCHAR AS id_referencia,
            ('MOV-' || mc.id_movimiento_caja)::VARCHAR AS codigo_operacion,
            mc.created_at AS fecha_operacion,
            mc.updated_at AS fecha_anulacion,
            c.id_sucursal AS id_sucursal,
            s.nombre AS sucursal_nombre,
            COALESCE(mc.monto_salida, mc.monto_ingreso, 0.00) AS monto,
            'PEN'::VARCHAR AS moneda,
            COALESCE(mc.responsable, TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, '')))::VARCHAR AS responsable_nombre,
            COALESCE(mc.descripcion, 'Sin descripción registrada')::TEXT AS motivo_anulacion,
            json_build_object(
                'id_caja', mc.id_caja,
                'medio', mc.medio,
                'monto_ingreso', mc.monto_ingreso,
                'monto_salida', mc.monto_salida
            ) AS detalles_extra
        FROM movimientos_caja mc
        JOIN cajas c ON c.id_caja = mc.id_caja
        JOIN sucursales s ON s.id_sucursal = c.id_sucursal
        LEFT JOIN empleados e ON e.id_empleado = mc.created_by
        WHERE c.id_empresa = v_empresa
          AND mc.estado = 'ANULADO'

        UNION ALL

        -- 3.3 Operaciones de Agente Bancario Anuladas
        SELECT 
            'AGENTE_BANCARIO'::VARCHAR AS modulo,
            ('Agente: ' || COALESCE(tt.nombre, 'Operación'))::VARCHAR AS tipo_operacion,
            ta.id_transaccion_agente::VARCHAR AS id_referencia,
            COALESCE(ta.nro_operacion, 'OP-AG-' || ta.id_transaccion_agente)::VARCHAR AS codigo_operacion,
            ta.fecha_tran AS fecha_operacion,
            ta.updated_at AS fecha_anulacion,
            COALESCE(s.id_sucursal, 0) AS id_sucursal,
            COALESCE(s.nombre, 'Ventanilla')::VARCHAR AS sucursal_nombre,
            COALESCE(ta.monto_ing, ta.monto_sal, 0.00) AS monto,
            'PEN'::VARCHAR AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(ta.observacion, 'Sin observación')::TEXT AS motivo_anulacion,
            json_build_object(
                'agente_nombre', ab.nombre_agente,
                'banco', b.abreviatura,
                'naturaleza', ta.naturaleza,
                'nro_cuenta', ta.nro_cuenta
            ) AS detalles_extra
        FROM transacciones_agente ta
        JOIN agentes_bancarios ab ON ab.id_agente = ta.id_agente
        LEFT JOIN bancos b ON b.id_banco = ab.id_banco
        LEFT JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = ta.id_tipo_transaccion
        LEFT JOIN empleados e ON e.id_empleado = ta.created_by
        LEFT JOIN asignacion_agentes_sucursales aas ON aas.id_agente = ab.id_agente AND aas.estado = 'ACTIVO'
        LEFT JOIN sucursales s ON s.id_sucursal = aas.id_sucursal
        WHERE ta.id_empresa = v_empresa
          AND ta.estado = 'ANULADO'

        UNION ALL

        -- 3.4 Comprobantes Fiscales Anulados / Notas de Crédito
        SELECT 
            'COMPROBANTES'::VARCHAR AS modulo,
            ('Comprobante: ' || COALESCE(tc.nombre, 'Ticket'))::VARCHAR AS tipo_operacion,
            comp.id_comprobante::VARCHAR AS id_referencia,
            (comp.serie || '-' || comp.correlativo)::VARCHAR AS codigo_operacion,
            comp.created_at AS fecha_operacion,
            comp.updated_at AS fecha_anulacion,
            COALESCE(comp.id_sucursal, 0) AS id_sucursal,
            COALESCE(s.nombre, 'Sede Central')::VARCHAR AS sucursal_nombre,
            comp.monto_total AS monto,
            'PEN'::VARCHAR AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            'Comprobante anulado / Nota de crédito emitida'::TEXT AS motivo_anulacion,
            json_build_object(
                'serie', comp.serie,
                'correlativo', comp.correlativo,
                'tipo_comprobante', tc.nombre
            ) AS detalles_extra
        FROM comprobantes comp
        LEFT JOIN tipo_comprobante tc ON tc.id_tipo_comprobante = comp.id_tipo_comprobante
        LEFT JOIN sucursales s ON s.id_sucursal = comp.id_sucursal
        LEFT JOIN empleados e ON e.id_empleado = comp.created_by
        WHERE comp.id_empresa = v_empresa
          AND comp.estado = 'ANULADO'

        UNION ALL

        -- 3.5 Transacciones de Cuentas Empresa Anuladas
        SELECT 
            'CUENTAS_BANCARIAS'::VARCHAR AS modulo,
            ('Cuenta Corporativa: ' || COALESCE(tt.nombre, 'Operación'))::VARCHAR AS tipo_operacion,
            tce.id_transaccion_cuenta::VARCHAR AS id_referencia,
            COALESCE(tce.nro_operacion, 'OP-CTA-' || tce.id_transaccion_cuenta)::VARCHAR AS codigo_operacion,
            tce.fecha_tran AS fecha_operacion,
            tce.updated_at AS fecha_anulacion,
            0::BIGINT AS id_sucursal,
            'Cuentas Corporativas'::VARCHAR AS sucursal_nombre,
            COALESCE(tce.monto_ing, tce.monto_sal, 0.00) AS monto,
            COALESCE(ce.moneda::VARCHAR, 'PEN') AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(tce.observacion, 'Sin observación')::TEXT AS motivo_anulacion,
            json_build_object(
                'banco', b.abreviatura,
                'numero_cuenta', ce.numero_cuenta,
                'alias_cuenta', ce.alias_cuenta,
                'naturaleza', tce.naturaleza
            ) AS detalles_extra
        FROM transacciones_cuenta_empresa tce
        JOIN cuentas_empresa ce ON ce.id_cuenta_empresa = tce.id_cuenta_empresa
        LEFT JOIN bancos b ON b.id_banco = ce.id_banco
        LEFT JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = tce.id_tipo_transaccion
        LEFT JOIN empleados e ON e.id_empleado = tce.created_by
        WHERE tce.id_empresa = v_empresa
          AND tce.estado = 'ANULADO'
    ),
    anulaciones_filtradas AS (
        SELECT *
        FROM todas_anulaciones a
        WHERE (v_fecha_inicio IS NULL OR a.fecha_anulacion::DATE >= v_fecha_inicio)
          AND (v_fecha_fin IS NULL OR a.fecha_anulacion::DATE <= v_fecha_fin)
          AND (v_modulo IS NULL OR v_modulo = 'TODOS' OR a.modulo = v_modulo)
          AND (v_id_sucursal IS NULL OR v_id_sucursal = 0 OR a.id_sucursal = v_id_sucursal)
          AND (v_busqueda IS NULL OR (
              a.codigo_operacion ILIKE '%' || v_busqueda || '%' OR
              a.responsable_nombre ILIKE '%' || v_busqueda || '%' OR
              a.motivo_anulacion ILIKE '%' || v_busqueda || '%' OR
              a.sucursal_nombre ILIKE '%' || v_busqueda || '%'
          ))
    )
    SELECT 
        COUNT(*)::INT,
        json_build_object(
            'total_anulaciones', COUNT(*)::INT,
            'total_monto_pen', COALESCE(SUM(CASE WHEN moneda = 'PEN' THEN monto ELSE 0 END), 0.00)::NUMERIC(12,2),
            'total_monto_usd', COALESCE(SUM(CASE WHEN moneda = 'USD' THEN monto ELSE 0 END), 0.00)::NUMERIC(12,2),
            'count_remesas', COUNT(*) FILTER (WHERE modulo = 'REMESAS')::INT,
            'count_caja', COUNT(*) FILTER (WHERE modulo = 'CAJA_FISICA')::INT,
            'count_agente', COUNT(*) FILTER (WHERE modulo = 'AGENTE_BANCARIO')::INT,
            'count_comprobantes', COUNT(*) FILTER (WHERE modulo = 'COMPROBANTES')::INT,
            'count_cuentas', COUNT(*) FILTER (WHERE modulo = 'CUENTAS_BANCARIAS')::INT
        )
    INTO v_total, v_kpis
    FROM anulaciones_filtradas;

    -- Consultar registros paginados
    WITH todas_anulaciones AS (
        -- Remesas
        SELECT 
            'REMESAS'::VARCHAR AS modulo,
            'Remesa / Giro'::VARCHAR AS tipo_operacion,
            r.id_remesa::VARCHAR AS id_referencia,
            r.codigo_remesa::VARCHAR AS codigo_operacion,
            r.fecha_creacion AS fecha_operacion,
            r.updated_at AS fecha_anulacion,
            r.id_sucursal_origen AS id_sucursal,
            so.nombre AS sucursal_nombre,
            r.monto AS monto,
            r.moneda AS moneda,
            TRIM(COALESCE(ec.nombres, '') || ' ' || COALESCE(ec.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(r.observacion, 'Sin observación registrada')::TEXT AS motivo_anulacion,
            json_build_object('codigo_remesa', r.codigo_remesa, 'modo_entrega', r.modo_entrega, 'sucursal_destino', sd.nombre, 'comision', r.comision) AS detalles_extra
        FROM remesas r
        JOIN sucursales so ON so.id_sucursal = r.id_sucursal_origen
        JOIN sucursales sd ON sd.id_sucursal = r.id_sucursal_destino
        LEFT JOIN empleados ec ON ec.id_empleado = r.creado_por
        WHERE r.id_empresa = v_empresa AND r.estado = 'ANULADA'

        UNION ALL

        -- Caja Física
        SELECT 
            'CAJA_FISICA'::VARCHAR AS modulo,
            CASE WHEN COALESCE(mc.monto_salida, 0) > 0 THEN 'Egreso de Caja' ELSE 'Ingreso de Caja' END::VARCHAR AS tipo_operacion,
            mc.id_movimiento_caja::VARCHAR AS id_referencia,
            ('MOV-' || mc.id_movimiento_caja)::VARCHAR AS codigo_operacion,
            mc.created_at AS fecha_operacion,
            mc.updated_at AS fecha_anulacion,
            c.id_sucursal AS id_sucursal,
            s.nombre AS sucursal_nombre,
            COALESCE(mc.monto_salida, mc.monto_ingreso, 0.00) AS monto,
            'PEN'::VARCHAR AS moneda,
            COALESCE(mc.responsable, TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, '')))::VARCHAR AS responsable_nombre,
            COALESCE(mc.descripcion, 'Sin descripción registrada')::TEXT AS motivo_anulacion,
            json_build_object('id_caja', mc.id_caja, 'medio', mc.medio, 'monto_ingreso', mc.monto_ingreso, 'monto_salida', mc.monto_salida) AS detalles_extra
        FROM movimientos_caja mc
        JOIN cajas c ON c.id_caja = mc.id_caja
        JOIN sucursales s ON s.id_sucursal = c.id_sucursal
        LEFT JOIN empleados e ON e.id_empleado = mc.created_by
        WHERE c.id_empresa = v_empresa AND mc.estado = 'ANULADO'

        UNION ALL

        -- Agente Bancario
        SELECT 
            'AGENTE_BANCARIO'::VARCHAR AS modulo,
            ('Agente: ' || COALESCE(tt.nombre, 'Operación'))::VARCHAR AS tipo_operacion,
            ta.id_transaccion_agente::VARCHAR AS id_referencia,
            COALESCE(ta.nro_operacion, 'OP-AG-' || ta.id_transaccion_agente)::VARCHAR AS codigo_operacion,
            ta.fecha_tran AS fecha_operacion,
            ta.updated_at AS fecha_anulacion,
            COALESCE(s.id_sucursal, 0) AS id_sucursal,
            COALESCE(s.nombre, 'Ventanilla')::VARCHAR AS sucursal_nombre,
            COALESCE(ta.monto_ing, ta.monto_sal, 0.00) AS monto,
            'PEN'::VARCHAR AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(ta.observacion, 'Sin observación')::TEXT AS motivo_anulacion,
            json_build_object('agente_nombre', ab.nombre_agente, 'banco', b.abreviatura, 'naturaleza', ta.naturaleza, 'nro_cuenta', ta.nro_cuenta) AS detalles_extra
        FROM transacciones_agente ta
        JOIN agentes_bancarios ab ON ab.id_agente = ta.id_agente
        LEFT JOIN bancos b ON b.id_banco = ab.id_banco
        LEFT JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = ta.id_tipo_transaccion
        LEFT JOIN empleados e ON e.id_empleado = ta.created_by
        LEFT JOIN asignacion_agentes_sucursales aas ON aas.id_agente = ab.id_agente AND aas.estado = 'ACTIVO'
        LEFT JOIN sucursales s ON s.id_sucursal = aas.id_sucursal
        WHERE ta.id_empresa = v_empresa AND ta.estado = 'ANULADO'

        UNION ALL

        -- Comprobantes
        SELECT 
            'COMPROBANTES'::VARCHAR AS modulo,
            ('Comprobante: ' || COALESCE(tc.nombre, 'Ticket'))::VARCHAR AS tipo_operacion,
            comp.id_comprobante::VARCHAR AS id_referencia,
            (comp.serie || '-' || comp.correlativo)::VARCHAR AS codigo_operacion,
            comp.created_at AS fecha_operacion,
            comp.updated_at AS fecha_anulacion,
            COALESCE(comp.id_sucursal, 0) AS id_sucursal,
            COALESCE(s.nombre, 'Sede Central')::VARCHAR AS sucursal_nombre,
            comp.monto_total AS monto,
            'PEN'::VARCHAR AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            'Comprobante anulado / Nota de crédito emitida'::TEXT AS motivo_anulacion,
            json_build_object('serie', comp.serie, 'correlativo', comp.correlativo, 'tipo_comprobante', tc.nombre) AS detalles_extra
        FROM comprobantes comp
        LEFT JOIN tipo_comprobante tc ON tc.id_tipo_comprobante = comp.id_tipo_comprobante
        LEFT JOIN sucursales s ON s.id_sucursal = comp.id_sucursal
        LEFT JOIN empleados e ON e.id_empleado = comp.created_by
        WHERE comp.id_empresa = v_empresa AND comp.estado = 'ANULADO'

        UNION ALL

        -- Cuentas Empresa
        SELECT 
            'CUENTAS_BANCARIAS'::VARCHAR AS modulo,
            ('Cuenta Corporativa: ' || COALESCE(tt.nombre, 'Operación'))::VARCHAR AS tipo_operacion,
            tce.id_transaccion_cuenta::VARCHAR AS id_referencia,
            COALESCE(tce.nro_operacion, 'OP-CTA-' || tce.id_transaccion_cuenta)::VARCHAR AS codigo_operacion,
            tce.fecha_tran AS fecha_operacion,
            tce.updated_at AS fecha_anulacion,
            0::BIGINT AS id_sucursal,
            'Cuentas Corporativas'::VARCHAR AS sucursal_nombre,
            COALESCE(tce.monto_ing, tce.monto_sal, 0.00) AS monto,
            COALESCE(ce.moneda::VARCHAR, 'PEN') AS moneda,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, ''))::VARCHAR AS responsable_nombre,
            COALESCE(tce.observacion, 'Sin observación')::TEXT AS motivo_anulacion,
            json_build_object('banco', b.abreviatura, 'numero_cuenta', ce.numero_cuenta, 'alias_cuenta', ce.alias_cuenta, 'naturaleza', tce.naturaleza) AS detalles_extra
        FROM transacciones_cuenta_empresa tce
        JOIN cuentas_empresa ce ON ce.id_cuenta_empresa = tce.id_cuenta_empresa
        LEFT JOIN bancos b ON b.id_banco = ce.id_banco
        LEFT JOIN tipos_transaccion tt ON tt.id_tipo_transaccion = tce.id_tipo_transaccion
        LEFT JOIN empleados e ON e.id_empleado = tce.created_by
        WHERE tce.id_empresa = v_empresa AND tce.estado = 'ANULADO'
    ),
    anulaciones_filtradas AS (
        SELECT *
        FROM todas_anulaciones a
        WHERE (v_fecha_inicio IS NULL OR a.fecha_anulacion::DATE >= v_fecha_inicio)
          AND (v_fecha_fin IS NULL OR a.fecha_anulacion::DATE <= v_fecha_fin)
          AND (v_modulo IS NULL OR v_modulo = 'TODOS' OR a.modulo = v_modulo)
          AND (v_id_sucursal IS NULL OR v_id_sucursal = 0 OR a.id_sucursal = v_id_sucursal)
          AND (v_busqueda IS NULL OR (
              a.codigo_operacion ILIKE '%' || v_busqueda || '%' OR
              a.responsable_nombre ILIKE '%' || v_busqueda || '%' OR
              a.motivo_anulacion ILIKE '%' || v_busqueda || '%' OR
              a.sucursal_nombre ILIKE '%' || v_busqueda || '%'
          ))
    )
    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT *
        FROM anulaciones_filtradas
        ORDER BY fecha_anulacion DESC
        LIMIT v_limit OFFSET v_offset
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'total', v_total,
        'limit', v_limit,
        'offset', v_offset,
        'kpis', COALESCE(v_kpis, '{}'::json),
        'anulaciones', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.sp_auditoria_anulaciones_consolidadas(UUID, JSONB) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. sp_auditoria_sesiones_seguridad
-- Log inmutable de cierres forzosos de cajas, bloqueos y reingresos
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.sp_auditoria_sesiones_seguridad(UUID, JSONB);

CREATE OR REPLACE FUNCTION public.sp_auditoria_sesiones_seguridad(
    p_token UUID,
    p_filtros JSONB DEFAULT '{}'::jsonb
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_fecha_inicio DATE;
    v_fecha_fin DATE;
    v_evento TEXT;
    v_id_empleado BIGINT;
    v_busqueda TEXT;
    v_limit INT;
    v_offset INT;
    v_total INT := 0;
    v_resultado JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol::VARCHAR INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado.');
    END IF;

    -- 2. Extraer parámetros
    v_fecha_inicio := NULLIF(p_filtros->>'fecha_inicio', '')::DATE;
    v_fecha_fin := NULLIF(p_filtros->>'fecha_fin', '')::DATE;
    v_evento := NULLIF(TRIM(p_filtros->>'evento'), '');
    v_id_empleado := NULLIF(p_filtros->>'id_empleado', '')::BIGINT;
    v_busqueda := NULLIF(TRIM(p_filtros->>'busqueda'), '');
    v_limit := COALESCE(NULLIF(p_filtros->>'limit', '')::INT, 50);
    v_offset := COALESCE(NULLIF(p_filtros->>'offset', '')::INT, 0);

    -- 3. Conteo total
    SELECT COUNT(*)::INT INTO v_total
    FROM auditoria_sesiones a
    LEFT JOIN empleados e ON e.id_empleado = a.id_empleado
    WHERE a.id_empresa = v_empresa
      AND (v_fecha_inicio IS NULL OR a.created_at::DATE >= v_fecha_inicio)
      AND (v_fecha_fin IS NULL OR a.created_at::DATE <= v_fecha_fin)
      AND (v_evento IS NULL OR v_evento = 'TODOS' OR a.evento = v_evento)
      AND (v_id_empleado IS NULL OR v_id_empleado = 0 OR a.id_empleado = v_id_empleado)
      AND (v_busqueda IS NULL OR (
          a.evento ILIKE '%' || v_busqueda || '%' OR
          a.descripcion ILIKE '%' || v_busqueda || '%' OR
          a.ip_address ILIKE '%' || v_busqueda || '%' OR
          COALESCE(e.nombres || ' ' || e.apellidos, '') ILIKE '%' || v_busqueda || '%'
      ));

    -- 4. Resultados paginados
    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT 
            a.id_auditoria,
            a.evento,
            a.descripcion,
            a.ip_address,
            a.nombre_pc,
            a.created_at,
            a.id_empleado,
            e.codigo_empleado,
            TRIM(COALESCE(e.nombres, '') || ' ' || COALESCE(e.apellidos, '')) AS empleado_nombre,
            e.rol::VARCHAR AS empleado_rol
        FROM auditoria_sesiones a
        LEFT JOIN empleados e ON e.id_empleado = a.id_empleado
        WHERE a.id_empresa = v_empresa
          AND (v_fecha_inicio IS NULL OR a.created_at::DATE >= v_fecha_inicio)
          AND (v_fecha_fin IS NULL OR a.created_at::DATE <= v_fecha_fin)
          AND (v_evento IS NULL OR v_evento = 'TODOS' OR a.evento = v_evento)
          AND (v_id_empleado IS NULL OR v_id_empleado = 0 OR a.id_empleado = v_id_empleado)
          AND (v_busqueda IS NULL OR (
              a.evento ILIKE '%' || v_busqueda || '%' OR
              a.descripcion ILIKE '%' || v_busqueda || '%' OR
              a.ip_address ILIKE '%' || v_busqueda || '%' OR
              COALESCE(e.nombres || ' ' || e.apellidos, '') ILIKE '%' || v_busqueda || '%'
          ))
        ORDER BY a.created_at DESC
        LIMIT v_limit OFFSET v_offset
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'total', v_total,
        'limit', v_limit,
        'offset', v_offset,
        'sesiones', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.sp_auditoria_sesiones_seguridad(UUID, JSONB) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. sp_auditoria_listar_pins
-- Monitor maestro paginado y filtrable de códigos PIN de autorización (MOD-19)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.sp_auditoria_listar_pins(UUID, JSONB);

CREATE OR REPLACE FUNCTION public.sp_auditoria_listar_pins(
    p_token UUID,
    p_filtros JSONB DEFAULT '{}'::jsonb
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_fecha_inicio DATE;
    v_fecha_fin DATE;
    v_estado TEXT;
    v_accion TEXT;
    v_id_sucursal BIGINT;
    v_busqueda TEXT;
    v_limit INT;
    v_offset INT;
    v_total INT := 0;
    v_kpis JSON;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol::VARCHAR INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado.');
    END IF;

    -- Extraer parámetros
    v_fecha_inicio := NULLIF(p_filtros->>'fecha_inicio', '')::DATE;
    v_fecha_fin := NULLIF(p_filtros->>'fecha_fin', '')::DATE;
    v_estado := NULLIF(TRIM(p_filtros->>'estado'), '');
    v_accion := NULLIF(TRIM(p_filtros->>'accion'), '');
    v_id_sucursal := NULLIF(p_filtros->>'id_sucursal', '')::BIGINT;
    v_busqueda := NULLIF(TRIM(p_filtros->>'busqueda'), '');
    v_limit := COALESCE(NULLIF(p_filtros->>'limit', '')::INT, 50);
    v_offset := COALESCE(NULLIF(p_filtros->>'offset', '')::INT, 0);

    -- KPIs de estados
    SELECT 
        COUNT(*)::INT,
        json_build_object(
            'total_pins', COUNT(*)::INT,
            'activos', COUNT(*) FILTER (WHERE ca.estado = 'ACTIVO')::INT,
            'consumidos', COUNT(*) FILTER (WHERE ca.estado = 'CONSUMIDO')::INT,
            'revocados', COUNT(*) FILTER (WHERE ca.estado = 'REVOCADO')::INT,
            'expirados', COUNT(*) FILTER (WHERE ca.estado = 'EXPIRADO')::INT
        )
    INTO v_total, v_kpis
    FROM codigos_autorizacion ca
    JOIN sucursales s ON s.id_sucursal = ca.id_sucursal
    JOIN empleados em_dest ON em_dest.id_empleado = ca.id_empleado_destino
    JOIN empleados em_emi ON em_emi.id_empleado = ca.id_empleado_emisor
    WHERE ca.id_empresa = v_empresa
      AND (v_fecha_inicio IS NULL OR ca.created_at::DATE >= v_fecha_inicio)
      AND (v_fecha_fin IS NULL OR ca.created_at::DATE <= v_fecha_fin)
      AND (v_estado IS NULL OR v_estado = 'TODOS' OR ca.estado = v_estado)
      AND (v_accion IS NULL OR v_accion = 'TODOS' OR ca.accion = v_accion)
      AND (v_id_sucursal IS NULL OR v_id_sucursal = 0 OR ca.id_sucursal = v_id_sucursal)
      AND (v_busqueda IS NULL OR (
          ca.codigo ILIKE '%' || v_busqueda || '%' OR
          ca.motivo ILIKE '%' || v_busqueda || '%' OR
          COALESCE(ca.referencia_operacion, '') ILIKE '%' || v_busqueda || '%' OR
          (em_dest.nombres || ' ' || em_dest.apellidos) ILIKE '%' || v_busqueda || '%' OR
          (em_emi.nombres || ' ' || em_emi.apellidos) ILIKE '%' || v_busqueda || '%'
      ));

    -- Registros paginados
    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT 
            ca.id_codigo,
            ca.codigo,
            ca.accion,
            ca.motivo,
            ca.estado,
            ca.created_at,
            ca.expira_en,
            ca.consumido_en,
            ca.referencia_operacion,
            ca.id_sucursal,
            s.nombre AS sucursal_nombre,
            TRIM(COALESCE(em_dest.nombres, '') || ' ' || COALESCE(em_dest.apellidos, '')) AS destino_nombre,
            TRIM(COALESCE(em_emi.nombres, '') || ' ' || COALESCE(em_emi.apellidos, '')) AS emisor_nombre,
            TRIM(COALESCE(em_cons.nombres, '') || ' ' || COALESCE(em_cons.apellidos, '')) AS consumido_por_nombre,
            ca.id_caja_consumo
        FROM codigos_autorizacion ca
        JOIN sucursales s ON s.id_sucursal = ca.id_sucursal
        JOIN empleados em_dest ON em_dest.id_empleado = ca.id_empleado_destino
        JOIN empleados em_emi ON em_emi.id_empleado = ca.id_empleado_emisor
        LEFT JOIN empleados em_cons ON em_cons.id_empleado = ca.consumido_por
        WHERE ca.id_empresa = v_empresa
          AND (v_fecha_inicio IS NULL OR ca.created_at::DATE >= v_fecha_inicio)
          AND (v_fecha_fin IS NULL OR ca.created_at::DATE <= v_fecha_fin)
          AND (v_estado IS NULL OR v_estado = 'TODOS' OR ca.estado = v_estado)
          AND (v_accion IS NULL OR v_accion = 'TODOS' OR ca.accion = v_accion)
          AND (v_id_sucursal IS NULL OR v_id_sucursal = 0 OR ca.id_sucursal = v_id_sucursal)
          AND (v_busqueda IS NULL OR (
              ca.codigo ILIKE '%' || v_busqueda || '%' OR
              ca.motivo ILIKE '%' || v_busqueda || '%' OR
              COALESCE(ca.referencia_operacion, '') ILIKE '%' || v_busqueda || '%' OR
              (em_dest.nombres || ' ' || em_dest.apellidos) ILIKE '%' || v_busqueda || '%' OR
              (em_emi.nombres || ' ' || em_emi.apellidos) ILIKE '%' || v_busqueda || '%'
          ))
        ORDER BY ca.created_at DESC
        LIMIT v_limit OFFSET v_offset
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'total', v_total,
        'limit', v_limit,
        'offset', v_offset,
        'kpis', COALESCE(v_kpis, '{}'::json),
        'pins', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.sp_auditoria_listar_pins(UUID, JSONB) TO anon, authenticated;

