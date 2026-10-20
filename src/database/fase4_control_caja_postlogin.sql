-- ============================================================================
-- FASE 4: Control Estricto de Caja Post-Login (RN-LOG-10)
-- Verifica si el operador tiene caja pendiente de cierre o debe aperturar turno
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_verificar_estado_caja(
    p_token       UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado    BIGINT;
    v_empresa     BIGINT;
    v_sucursal    BIGINT;
    v_rol         rol_empleado;
    v_caja_previa RECORD;
    v_caja_hoy    RECORD;
BEGIN
    -- Validar sesión y obtener contexto
    SELECT s.id_empleado, s.id_empresa, COALESCE(p_id_sucursal, s.id_sucursal), e.rol
    INTO v_empleado, v_empresa, v_sucursal, v_rol
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RETURN json_build_object(
            'exito', false,
            'estado_caja', 'SESION_INVALIDA',
            'mensaje', 'Sesión no válida o expirada.'
        );
    END IF;

    -- Si es ADMIN, no está obligado a operar una caja física de ventanilla
    IF v_rol = 'ADMIN' THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'ABIERTA_HOY',
            'mensaje', 'Acceso administrativo sin restricción de caja de ventanilla.'
        );
    END IF;

    -- 1. Verificar si hay alguna caja abierta de fechas anteriores (caja huérfana de días pasados)
    SELECT * INTO v_caja_previa
    FROM cajas
    WHERE id_empleado = v_empleado
      AND id_empresa = v_empresa
      AND estado = 'ABIERTA'
      AND fecha_apertura::date < CURRENT_DATE
    ORDER BY fecha_apertura DESC
    LIMIT 1;

    IF v_caja_previa.id_caja IS NOT NULL THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'PENDIENTE_CIERRE',
            'id_caja', v_caja_previa.id_caja,
            'fecha_apertura', v_caja_previa.fecha_apertura,
            'id_sucursal', v_caja_previa.id_sucursal,
            'mensaje', 'Tiene una caja pendiente de cierre del día anterior. Debe realizar el arqueo y cierre antes de continuar.'
        );
    END IF;

    -- 2. Verificar si ya tiene caja abierta HOY en la sucursal activa
    SELECT * INTO v_caja_hoy
    FROM cajas
    WHERE id_empleado = v_empleado
      AND id_empresa = v_empresa
      AND (v_sucursal IS NULL OR id_sucursal = v_sucursal)
      AND estado = 'ABIERTA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY fecha_apertura DESC
    LIMIT 1;

    IF v_caja_hoy.id_caja IS NOT NULL THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'ABIERTA_HOY',
            'id_caja', v_caja_hoy.id_caja,
            'fecha_apertura', v_caja_hoy.fecha_apertura,
            'id_sucursal', v_caja_hoy.id_sucursal,
            'mensaje', 'Caja del día activa y operativa.'
        );
    END IF;

    -- 3. No tiene caja abierta hoy: debe aperturar turno
    RETURN json_build_object(
        'exito', true,
        'estado_caja', 'SIN_CAJA_HOY',
        'id_sucursal', v_sucursal,
        'mensaje', 'No cuenta con una caja abierta para su jornada de hoy. Debe realizar la apertura de turno.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_verificar_estado_caja IS 'Verifica si el operador tiene caja de días anteriores pendiente de cierre o debe aperturar caja hoy (RN-LOG-10).';

GRANT EXECUTE ON FUNCTION fn_verificar_estado_caja(UUID, BIGINT) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
