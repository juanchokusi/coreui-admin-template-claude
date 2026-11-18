-- ============================================================================
-- crud_parametros.sql
-- Módulo B: Parámetros Globales y Políticas de Negocio (MOD-22)
-- Fase B1: Pizarra de Tipo de Cambio Diario (PEN <-> USD)
-- ============================================================================

-- 1. Tabla de Tipos de Cambio Diarios Multi-Empresa
CREATE TABLE IF NOT EXISTS tipo_cambio_diario (
    id_tipo_cambio BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    compra NUMERIC(10,4) NOT NULL CHECK (compra > 0),
    venta NUMERIC(10,4) NOT NULL CHECK (venta > 0),
    tc_remesas NUMERIC(10,4) NOT NULL CHECK (tc_remesas > 0),
    activo BOOLEAN NOT NULL DEFAULT true,
    observaciones TEXT,
    created_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (id_empresa, fecha)
);

COMMENT ON TABLE tipo_cambio_diario IS 'Registro diario de tipos de cambio oficiales (Compra, Venta, Remesas) por empresa (RN-PAR-01).';
COMMENT ON COLUMN tipo_cambio_diario.compra IS 'Tipo de cambio de compra de divisa USD a PEN';
COMMENT ON COLUMN tipo_cambio_diario.venta IS 'Tipo de cambio de venta de divisa USD a PEN';
COMMENT ON COLUMN tipo_cambio_diario.tc_remesas IS 'Tipo de cambio pactado oficial para liquidación de remesas internacionales/nacionales';

CREATE INDEX IF NOT EXISTS idx_tc_diario_empresa_fecha ON tipo_cambio_diario(id_empresa, fecha DESC);

-- ============================================================================
-- 2. sp_guardar_tipo_cambio (RN-PAR-01)
-- Permite al Administrador o Supervisor registrar o actualizar la tasa del día
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_tipo_cambio(
    p_token UUID,
    p_fecha DATE,
    p_compra NUMERIC(10,4),
    p_venta NUMERIC(10,4),
    p_tc_remesas NUMERIC(10,4) DEFAULT NULL,
    p_observaciones TEXT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_admin_nombre VARCHAR;
    v_fecha_efectiva DATE;
    v_tc_remesas_final NUMERIC(10,4);
    v_id_tc BIGINT;
    v_accion VARCHAR;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol, TRIM(e.nombres || ' ' || COALESCE(e.apellidos, ''))
    INTO v_empresa, v_rol, v_admin_nombre
    FROM empleados e 
    WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden fijar el tipo de cambio oficial.');
    END IF;

    -- 2. Validaciones monetarias
    IF p_compra IS NULL OR p_compra <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El tipo de cambio de compra debe ser mayor a 0.0000.');
    END IF;

    IF p_venta IS NULL OR p_venta <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El tipo de cambio de venta debe ser mayor a 0.0000.');
    END IF;

    IF p_compra > p_venta THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Advertencia financiera: El T/C compra no puede ser superior al T/C venta.');
    END IF;

    v_fecha_efectiva := COALESCE(p_fecha, CURRENT_DATE);
    v_tc_remesas_final := COALESCE(NULLIF(p_tc_remesas, 0), p_compra);

    -- 3. Upsert en tipo_cambio_diario
    INSERT INTO tipo_cambio_diario (
        id_empresa,
        fecha,
        compra,
        venta,
        tc_remesas,
        activo,
        observaciones,
        created_by,
        created_at,
        updated_at
    ) VALUES (
        v_empresa,
        v_fecha_efectiva,
        p_compra,
        p_venta,
        v_tc_remesas_final,
        true,
        p_observaciones,
        v_empleado,
        now(),
        now()
    )
    ON CONFLICT (id_empresa, fecha) DO UPDATE
    SET compra = EXCLUDED.compra,
        venta = EXCLUDED.venta,
        tc_remesas = EXCLUDED.tc_remesas,
        observaciones = EXCLUDED.observaciones,
        activo = true,
        updated_at = now()
    RETURNING id_tipo_cambio INTO v_id_tc;

    -- 4. Asentar en auditoría de sesiones
    INSERT INTO auditoria_sesiones (
        id_empleado,
        id_empresa,
        evento,
        ip_address,
        nombre_pc,
        descripcion
    ) VALUES (
        v_empleado,
        v_empresa,
        'REGISTRO_TIPO_CAMBIO',
        'PANEL_PARAMETROS',
        'ADMIN_PANEL',
        'T/C fijado para fecha ' || v_fecha_efectiva || ': Compra=' || p_compra || ', Venta=' || p_venta || ', Remesas=' || v_tc_remesas_final || ' por ' || v_admin_nombre
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Tipo de cambio registrado exitosamente para la fecha ' || to_char(v_fecha_efectiva, 'DD/MM/YYYY') || '.',
        'id_tipo_cambio', v_id_tc,
        'fecha', v_fecha_efectiva,
        'compra', p_compra,
        'venta', p_venta,
        'tc_remesas', v_tc_remesas_final
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_tipo_cambio(UUID, DATE, NUMERIC, NUMERIC, NUMERIC, TEXT) TO anon, authenticated;

-- ============================================================================
-- 3. sp_obtener_tipo_cambio_vigente (RN-PAR-02: Herencia Automática)
-- Retorna la tasa para hoy; si no existe, toma la última registrada indicando
-- el flag es_del_dia = false para alertar al operador en ventanilla.
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_tipo_cambio_vigente(
    p_token UUID,
    p_fecha DATE DEFAULT CURRENT_DATE
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_fecha_consulta DATE;
    v_record RECORD;
    v_es_del_dia BOOLEAN := false;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    v_fecha_consulta := COALESCE(p_fecha, CURRENT_DATE);

    -- 2. Buscar primero si existe para la fecha consultada exacta
    SELECT 
        tc.id_tipo_cambio,
        tc.fecha,
        tc.compra,
        tc.venta,
        tc.tc_remesas,
        tc.observaciones,
        tc.created_at,
        tc.updated_at,
        TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS registrado_por
    INTO v_record
    FROM tipo_cambio_diario tc
    LEFT JOIN empleados e ON e.id_empleado = tc.created_by
    WHERE tc.id_empresa = v_empresa 
      AND tc.fecha = v_fecha_consulta 
      AND tc.activo = true
    LIMIT 1;

    IF v_record.id_tipo_cambio IS NOT NULL THEN
        v_es_del_dia := true;
    ELSE
        -- 3. Si no existe hoy, buscar la última tasa histórica registrada anterior o igual
        SELECT 
            tc.id_tipo_cambio,
            tc.fecha,
            tc.compra,
            tc.venta,
            tc.tc_remesas,
            tc.observaciones,
            tc.created_at,
            tc.updated_at,
            TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS registrado_por
        INTO v_record
        FROM tipo_cambio_diario tc
        LEFT JOIN empleados e ON e.id_empleado = tc.created_by
        WHERE tc.id_empresa = v_empresa 
          AND tc.fecha <= v_fecha_consulta 
          AND tc.activo = true
        ORDER BY tc.fecha DESC
        LIMIT 1;

        v_es_del_dia := false;
    END IF;

    IF v_record.id_tipo_cambio IS NULL THEN
        RETURN json_build_object(
            'exito', true,
            'hay_tipo_cambio', false,
            'mensaje', 'No existe ningún tipo de cambio registrado para tu empresa en el sistema.',
            'tipo_cambio', NULL
        );
    END IF;

    RETURN json_build_object(
        'exito', true,
        'hay_tipo_cambio', true,
        'es_del_dia', v_es_del_dia,
        'fecha_consultada', v_fecha_consulta,
        'tipo_cambio', json_build_object(
            'id_tipo_cambio', v_record.id_tipo_cambio,
            'fecha', v_record.fecha,
            'compra', v_record.compra,
            'venta', v_record.venta,
            'tc_remesas', v_record.tc_remesas,
            'observaciones', v_record.observaciones,
            'registrado_por', v_record.registrado_por,
            'updated_at', v_record.updated_at
        )
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_tipo_cambio_vigente(UUID, DATE) TO anon, authenticated;

-- ============================================================================
-- 4. sp_listar_historial_tipo_cambio
-- Retorna el histórico de los últimos N días con cálculo de variación
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_historial_tipo_cambio(
    p_token UUID,
    p_limite INT DEFAULT 30
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT 
            tc.id_tipo_cambio,
            tc.fecha,
            tc.compra,
            tc.venta,
            tc.tc_remesas,
            ROUND(tc.venta - tc.compra, 4) AS spread,
            tc.activo,
            tc.observaciones,
            tc.created_at,
            tc.updated_at,
            TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS registrado_por,
            (tc.fecha = CURRENT_DATE) AS es_hoy
        FROM tipo_cambio_diario tc
        LEFT JOIN empleados e ON e.id_empleado = tc.created_by
        WHERE tc.id_empresa = v_empresa
        ORDER BY tc.fecha DESC
        LIMIT COALESCE(p_limite, 30)
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'historial', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_historial_tipo_cambio(UUID, INT) TO anon, authenticated;

-- ============================================================================
-- FASE B2: MATRIZ DE COMISIONES Y TARIFARIO DE REMESAS (RN-PAR-04, RN-PAR-05, RN-PAR-06)
-- ============================================================================

-- 5. Tabla de Tarifario de Comisiones por Tramos
CREATE TABLE IF NOT EXISTS tarifario_comisiones_remesas (
    id_tarifa BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    monto_min NUMERIC(12,2) NOT NULL CHECK (monto_min >= 0),
    monto_max NUMERIC(12,2) NOT NULL CHECK (monto_max >= monto_min),
    tipo_calculo VARCHAR(20) NOT NULL CHECK (tipo_calculo IN ('FIJO', 'PORCENTUAL', 'MIXTO')),
    comision_fija NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (comision_fija >= 0),
    porcentaje NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (porcentaje >= 0),
    descripcion VARCHAR(150),
    activo BOOLEAN NOT NULL DEFAULT true,
    orden INT NOT NULL DEFAULT 0,
    created_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

COMMENT ON TABLE tarifario_comisiones_remesas IS 'Matriz escalonada de comisiones de remesas en Soles (PEN) por empresa (RN-PAR-04).';
COMMENT ON COLUMN tarifario_comisiones_remesas.monto_min IS 'Monto mínimo del tramo en Soles';
COMMENT ON COLUMN tarifario_comisiones_remesas.monto_max IS 'Monto máximo del tramo en Soles';
COMMENT ON COLUMN tarifario_comisiones_remesas.tipo_calculo IS 'Modalidad: FIJO (monto exacto), PORCENTUAL (% sobre giro), MIXTO (fijo + %)';
COMMENT ON COLUMN tarifario_comisiones_remesas.comision_fija IS 'Valor monetario fijo a cobrar en Soles';
COMMENT ON COLUMN tarifario_comisiones_remesas.porcentaje IS 'Porcentaje a cobrar sobre el monto del giro';

CREATE INDEX IF NOT EXISTS idx_tarifario_empresa_act_montos ON tarifario_comisiones_remesas(id_empresa, activo, monto_min, monto_max);

-- ============================================================================
-- 6. sp_guardar_tarifa_remesa (Crear o Editar Tramo Tarifario)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_tarifa_remesa(
    p_token UUID,
    p_id_tarifa BIGINT DEFAULT NULL,
    p_monto_min NUMERIC(12,2) DEFAULT 0.00,
    p_monto_max NUMERIC(12,2) DEFAULT 999999.99,
    p_tipo_calculo VARCHAR DEFAULT 'FIJO',
    p_comision_fija NUMERIC(12,2) DEFAULT 0.00,
    p_porcentaje NUMERIC(5,2) DEFAULT 0.00,
    p_descripcion VARCHAR DEFAULT NULL,
    p_orden INT DEFAULT 0,
    p_activo BOOLEAN DEFAULT true
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_admin_nombre VARCHAR;
    v_id_tarifa_retorno BIGINT;
    v_desc_tarifa TEXT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol, TRIM(e.nombres || ' ' || COALESCE(e.apellidos, ''))
    INTO v_empresa, v_rol, v_admin_nombre
    FROM empleados e 
    WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden gestionar el tarifario.');
    END IF;

    -- 2. Validaciones básicas
    IF p_monto_min IS NULL OR p_monto_min < 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto mínimo debe ser mayor o igual a 0.00.');
    END IF;

    IF p_monto_max IS NULL OR p_monto_max < p_monto_min THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto máximo debe ser mayor o igual al monto mínimo.');
    END IF;

    IF p_tipo_calculo NOT IN ('FIJO', 'PORCENTUAL', 'MIXTO') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Tipo de cálculo no reconocido. Debe ser FIJO, PORCENTUAL o MIXTO.');
    END IF;

    IF p_tipo_calculo IN ('FIJO', 'MIXTO') AND (p_comision_fija IS NULL OR p_comision_fija < 0) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La comisión fija debe ser un valor mayor o igual a 0.00.');
    END IF;

    IF p_tipo_calculo IN ('PORCENTUAL', 'MIXTO') AND (p_porcentaje IS NULL OR p_porcentaje < 0) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El porcentaje debe ser un valor mayor o igual a 0.00.');
    END IF;

    -- 3. INSERT o UPDATE
    IF p_id_tarifa IS NULL THEN
        INSERT INTO tarifario_comisiones_remesas (
            id_empresa,
            monto_min,
            monto_max,
            tipo_calculo,
            comision_fija,
            porcentaje,
            descripcion,
            activo,
            orden,
            created_by,
            created_at,
            updated_at
        ) VALUES (
            v_empresa,
            p_monto_min,
            p_monto_max,
            p_tipo_calculo,
            COALESCE(p_comision_fija, 0.00),
            COALESCE(p_porcentaje, 0.00),
            p_descripcion,
            COALESCE(p_activo, true),
            COALESCE(p_orden, 0),
            v_empleado,
            now(),
            now()
        ) RETURNING id_tarifa INTO v_id_tarifa_retorno;

        v_desc_tarifa := 'Creación de tramo tarifario #' || v_id_tarifa_retorno || ': S/ ' || p_monto_min || ' - S/ ' || p_monto_max || ' (' || p_tipo_calculo || ')';
    ELSE
        UPDATE tarifario_comisiones_remesas
        SET monto_min = p_monto_min,
            monto_max = p_monto_max,
            tipo_calculo = p_tipo_calculo,
            comision_fija = COALESCE(p_comision_fija, 0.00),
            porcentaje = COALESCE(p_porcentaje, 0.00),
            descripcion = p_descripcion,
            activo = COALESCE(p_activo, activo),
            orden = COALESCE(p_orden, orden),
            updated_at = now()
        WHERE id_tarifa = p_id_tarifa AND id_empresa = v_empresa
        RETURNING id_tarifa INTO v_id_tarifa_retorno;

        IF v_id_tarifa_retorno IS NULL THEN
            RETURN json_build_object('exito', false, 'mensaje', 'El tramo tarifario especificado no existe o no pertenece a tu empresa.');
        END IF;

        v_desc_tarifa := 'Actualización de tramo tarifario #' || v_id_tarifa_retorno || ': S/ ' || p_monto_min || ' - S/ ' || p_monto_max || ' (' || p_tipo_calculo || ')';
    END IF;

    -- 4. Asentar en auditoría
    INSERT INTO auditoria_sesiones (
        id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion
    ) VALUES (
        v_empleado, v_empresa, 'GESTION_TARIFARIO_REMESAS', 'PANEL_PARAMETROS', 'ADMIN_PANEL',
        v_desc_tarifa || ' por ' || v_admin_nombre
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Tramo tarifario guardado correctamente.',
        'id_tarifa', v_id_tarifa_retorno
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_tarifa_remesa(UUID, BIGINT, NUMERIC, NUMERIC, VARCHAR, NUMERIC, NUMERIC, VARCHAR, INT, BOOLEAN) TO anon, authenticated;

-- ============================================================================
-- 7. sp_listar_tarifario_remesas
-- Retorna todos los tramos de la empresa para la grilla administrativa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_tarifario_remesas(
    p_token UUID
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT 
            t.id_tarifa,
            t.monto_min,
            t.monto_max,
            t.tipo_calculo,
            t.comision_fija,
            t.porcentaje,
            t.descripcion,
            t.activo,
            t.orden,
            t.updated_at,
            TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS registrado_por
        FROM tarifario_comisiones_remesas t
        LEFT JOIN empleados e ON e.id_empleado = t.created_by
        WHERE t.id_empresa = v_empresa
        ORDER BY t.orden ASC, t.monto_min ASC
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'tarifas', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_tarifario_remesas(UUID) TO anon, authenticated;

-- ============================================================================
-- 8. sp_calcular_comision_remesa (Cotizador Reactivo en Ventanilla)
-- Evalúa el monto ingresado contra la matriz en Soles (RN-PAR-04, RN-PAR-05)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_calcular_comision_remesa(
    p_token UUID,
    p_monto NUMERIC(12,2),
    p_moneda VARCHAR DEFAULT 'PEN',
    p_tipo_cambio NUMERIC(10,4) DEFAULT 0.00
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_monto_pen NUMERIC(12,2);
    v_tc_efectivo NUMERIC(10,4);
    v_tarifa RECORD;
    v_comision_pen NUMERIC(12,2) := 0.00;
    v_comision_final NUMERIC(12,2) := 0.00;
    v_detalle_calculo TEXT := '';
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object(
            'exito', true,
            'tiene_tarifa', false,
            'comision_sugerida', 0.00,
            'mensaje', 'El monto debe ser mayor a 0.00.'
        );
    END IF;

    -- 1. Si es USD, convertir monto a Soles para ubicar el tramo correspondiente (RN-PAR-04)
    IF UPPER(p_moneda) = 'USD' THEN
        v_tc_efectivo := COALESCE(NULLIF(p_tipo_cambio, 0), 1.0000);
        v_monto_pen := ROUND(p_monto * v_tc_efectivo, 2);
    ELSE
        v_monto_pen := p_monto;
        v_tc_efectivo := 1.0000;
    END IF;

    -- 2. Buscar el tramo tarifario que encaje en el monto en Soles
    SELECT * INTO v_tarifa
    FROM tarifario_comisiones_remesas
    WHERE id_empresa = v_empresa
      AND activo = true
      AND v_monto_pen >= monto_min
      AND v_monto_pen <= monto_max
    ORDER BY monto_min DESC
    LIMIT 1;

    -- 3. Si no encaja en ningún tramo específico, buscar si existe un tramo "techo" abierto
    IF v_tarifa.id_tarifa IS NULL THEN
        SELECT * INTO v_tarifa
        FROM tarifario_comisiones_remesas
        WHERE id_empresa = v_empresa
          AND activo = true
          AND v_monto_pen >= monto_min
        ORDER BY monto_min DESC
        LIMIT 1;
    END IF;

    -- 4. Si aún no hay tarifa configurada en la empresa
    IF v_tarifa.id_tarifa IS NULL THEN
        RETURN json_build_object(
            'exito', true,
            'tiene_tarifa', false,
            'comision_sugerida', 0.00,
            'mensaje', 'No existe ningún tramo tarifario aplicable para este monto en la empresa.'
        );
    END IF;

    -- 5. Calcular comisión en Soles según modalidad (RN-PAR-05)
    IF v_tarifa.tipo_calculo = 'FIJO' THEN
        v_comision_pen := v_tarifa.comision_fija;
        v_detalle_calculo := 'Tarifa fija: S/ ' || v_tarifa.comision_fija;
    ELSIF v_tarifa.tipo_calculo = 'PORCENTUAL' THEN
        v_comision_pen := ROUND(v_monto_pen * (v_tarifa.porcentaje / 100.0), 2);
        v_detalle_calculo := v_tarifa.porcentaje || '% sobre S/ ' || v_monto_pen;
    ELSIF v_tarifa.tipo_calculo = 'MIXTO' THEN
        v_comision_pen := ROUND(v_tarifa.comision_fija + (v_monto_pen * (v_tarifa.porcentaje / 100.0)), 2);
        v_detalle_calculo := 'S/ ' || v_tarifa.comision_fija || ' fijo + ' || v_tarifa.porcentaje || '% sobre S/ ' || v_monto_pen;
    END IF;

    -- 6. Si el giro es en USD, reconvertir la comisión calculada a Dólares
    IF UPPER(p_moneda) = 'USD' THEN
        v_comision_final := ROUND(v_comision_pen / v_tc_efectivo, 2);
        v_detalle_calculo := v_detalle_calculo || ' -> Equivalente USD: $' || v_comision_final || ' (T.C. ' || v_tc_efectivo || ')';
    ELSE
        v_comision_final := v_comision_pen;
    END IF;

    RETURN json_build_object(
        'exito', true,
        'tiene_tarifa', true,
        'id_tarifa', v_tarifa.id_tarifa,
        'tipo_calculo', v_tarifa.tipo_calculo,
        'monto_evaluado_pen', v_monto_pen,
        'comision_pen', v_comision_pen,
        'comision_sugerida', v_comision_final,
        'detalle_calculo', v_detalle_calculo,
        'descripcion_tramo', COALESCE(v_tarifa.descripcion, 'Tramo S/ ' || v_tarifa.monto_min || ' a S/ ' || v_tarifa.monto_max)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_calcular_comision_remesa(UUID, NUMERIC, VARCHAR, NUMERIC) TO anon, authenticated;

-- ============================================================================
-- 9. sp_cambiar_estado_tarifa_remesa (Activar / Desactivar Tramo)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_cambiar_estado_tarifa_remesa(
    p_token UUID,
    p_id_tarifa BIGINT,
    p_activo BOOLEAN
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado.');
    END IF;

    UPDATE tarifario_comisiones_remesas
    SET activo = p_activo,
        updated_at = now()
    WHERE id_tarifa = p_id_tarifa AND id_empresa = v_empresa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Tramo tarifario no encontrado.');
    END IF;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Estado del tramo tarifario actualizado correctamente.',
        'id_tarifa', p_id_tarifa,
        'activo', p_activo
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_cambiar_estado_tarifa_remesa(UUID, BIGINT, BOOLEAN) TO anon, authenticated;

-- ============================================================================
-- FASE B3: UMBRALES DE SUPERVISIÓN Y LÍMITES OPERATIVOS POR PIN (RN-PAR-07)
-- ============================================================================

-- 10. Tabla de Políticas y Umbrales Operativos por Empresa
CREATE TABLE IF NOT EXISTS politicas_empresa (
    id_politica BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT UNIQUE,
    max_monto_envio_remesa NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_envio_remesa >= 0),
    max_monto_pago_remesa NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_pago_remesa >= 0),
    max_monto_egreso_caja NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_egreso_caja >= 0),
    max_monto_agente NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (max_monto_agente >= 0),
    tolerancia_descuadre_caja NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (tolerancia_descuadre_caja >= 0),
    updated_by BIGINT REFERENCES empleados(id_empleado),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

COMMENT ON TABLE politicas_empresa IS 'Políticas y umbrales monetarios máximos por empresa que exigen PIN supervisor al superarse (RN-PAR-07). Cero = Sin límite.';
COMMENT ON COLUMN politicas_empresa.max_monto_envio_remesa IS 'Monto máximo de envío de remesa sin PIN supervisor en Soles. 0.00 = Sin límite';
COMMENT ON COLUMN politicas_empresa.max_monto_pago_remesa IS 'Monto máximo de pago/desembolso de remesa sin PIN supervisor en Soles. 0.00 = Sin límite';
COMMENT ON COLUMN politicas_empresa.max_monto_egreso_caja IS 'Monto máximo de egreso manual de caja sin PIN supervisor en Soles. 0.00 = Sin límite';
COMMENT ON COLUMN politicas_empresa.max_monto_agente IS 'Monto máximo de transacción de agente bancario sin PIN supervisor en Soles. 0.00 = Sin límite';
COMMENT ON COLUMN politicas_empresa.tolerancia_descuadre_caja IS 'Margen de descuadre en arqueo de caja permitido sin exigir PIN de supervisor en Soles. 0.00 = Estricto';

-- ----------------------------------------------------------------------------
-- 11. sp_obtener_politicas_empresa
-- Retorna las políticas vigentes de la empresa. Si no existen, las inicializa en 0.00.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_obtener_politicas_empresa(
    p_token UUID
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_politica RECORD;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Buscar o insertar registro por defecto si no existe aún
    SELECT * INTO v_politica FROM politicas_empresa WHERE id_empresa = v_empresa;

    IF v_politica.id_politica IS NULL THEN
        INSERT INTO politicas_empresa (
            id_empresa,
            max_monto_envio_remesa,
            max_monto_pago_remesa,
            max_monto_egreso_caja,
            max_monto_agente,
            tolerancia_descuadre_caja,
            updated_by,
            created_at,
            updated_at
        ) VALUES (
            v_empresa,
            0.00,
            0.00,
            0.00,
            0.00,
            0.00,
            v_empleado,
            now(),
            now()
        ) RETURNING * INTO v_politica;
    END IF;

    RETURN json_build_object(
        'exito', true,
        'politicas', json_build_object(
            'id_politica', v_politica.id_politica,
            'id_empresa', v_politica.id_empresa,
            'max_monto_envio_remesa', v_politica.max_monto_envio_remesa,
            'max_monto_pago_remesa', v_politica.max_monto_pago_remesa,
            'max_monto_egreso_caja', v_politica.max_monto_egreso_caja,
            'max_monto_agente', v_politica.max_monto_agente,
            'tolerancia_descuadre_caja', v_politica.tolerancia_descuadre_caja,
            'updated_at', v_politica.updated_at
        )
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_politicas_empresa(UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 12. sp_guardar_politicas_empresa
-- Guarda los umbrales operativos de supervisión por PIN
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_guardar_politicas_empresa(
    p_token UUID,
    p_max_envio NUMERIC(12,2) DEFAULT 0.00,
    p_max_pago NUMERIC(12,2) DEFAULT 0.00,
    p_max_egreso NUMERIC(12,2) DEFAULT 0.00,
    p_max_agente NUMERIC(12,2) DEFAULT 0.00,
    p_tolerancia_caja NUMERIC(12,2) DEFAULT 0.00
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_admin_nombre VARCHAR;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol, TRIM(e.nombres || ' ' || COALESCE(e.apellidos, ''))
    INTO v_empresa, v_rol, v_admin_nombre
    FROM empleados e 
    WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden configurar las políticas de empresa.');
    END IF;

    -- Validaciones de límites no negativos
    IF p_max_envio < 0 OR p_max_pago < 0 OR p_max_egreso < 0 OR p_max_agente < 0 OR p_tolerancia_caja < 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Los montos de umbral no pueden ser negativos.');
    END IF;

    -- Upsert en politicas_empresa
    INSERT INTO politicas_empresa (
        id_empresa,
        max_monto_envio_remesa,
        max_monto_pago_remesa,
        max_monto_egreso_caja,
        max_monto_agente,
        tolerancia_descuadre_caja,
        updated_by,
        created_at,
        updated_at
    ) VALUES (
        v_empresa,
        COALESCE(p_max_envio, 0.00),
        COALESCE(p_max_pago, 0.00),
        COALESCE(p_max_egreso, 0.00),
        COALESCE(p_max_agente, 0.00),
        COALESCE(p_tolerancia_caja, 0.00),
        v_empleado,
        now(),
        now()
    )
    ON CONFLICT (id_empresa) DO UPDATE
    SET max_monto_envio_remesa = EXCLUDED.max_monto_envio_remesa,
        max_monto_pago_remesa = EXCLUDED.max_monto_pago_remesa,
        max_monto_egreso_caja = EXCLUDED.max_monto_egreso_caja,
        max_monto_agente = EXCLUDED.max_monto_agente,
        tolerancia_descuadre_caja = EXCLUDED.tolerancia_descuadre_caja,
        updated_by = v_empleado,
        updated_at = now();

    -- Auditoría
    INSERT INTO auditoria_sesiones (
        id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion
    ) VALUES (
        v_empleado, v_empresa, 'ACTUALIZACION_POLITICAS_EMPRESA', 'PANEL_PARAMETROS', 'ADMIN_PANEL',
        'Actualización de umbrales PIN: Envío max=' || p_max_envio || ', Pago max=' || p_max_pago || ', Egreso max=' || p_max_egreso || ', Agente max=' || p_max_agente || ', Tolerancia caja=' || p_tolerancia_caja || ' por ' || v_admin_nombre
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Políticas y umbrales de supervisión actualizados correctamente.'
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_politicas_empresa(UUID, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC) TO anon, authenticated;



