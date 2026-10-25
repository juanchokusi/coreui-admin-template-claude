-- ============================================================================
-- crud_caja.sql
-- Módulo: Control de Caja (Apertura, Movimientos, Arqueo y Cierre Diario)
-- Códigos de Módulo: MOD-06, MOD-07, MOD-08
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_aperturar_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Stored Procedure: Aperturar Caja (Turno)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_aperturar_caja(
    p_token UUID,
    p_saldo_inicial_efectivo NUMERIC(12,2),
    p_diferencia NUMERIC(12,2),
    p_detalles JSONB, -- Ejemplo: [{"denominacion": 200, "cantidad": 1, "subtotal": 200}, ...]
    p_codigo_supervisor VARCHAR DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_id_caja BIGINT;
    v_id_arqueo BIGINT;
    v_estado_caja VARCHAR;
    v_detalle JSONB;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- 2. Validar que no tenga ya una caja abierta
    SELECT estado INTO v_estado_caja 
    FROM cajas 
    WHERE id_empleado = v_empleado 
      AND estado = 'ABIERTA' 
    LIMIT 1;

    IF FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Ya tienes una caja abierta actualmente.');
    END IF;

    -- 2.5 Validar Código de Supervisor si hay descuadre
    IF p_diferencia != 0 THEN
        IF p_codigo_supervisor IS NULL OR TRIM(p_codigo_supervisor) = '' THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Código de supervisor obligatorio para aperturar con descuadre.');
        END IF;

        -- Validar y consumir vía sistema de autorizaciones
        BEGIN
            DECLARE
                v_res_pin JSON;
            BEGIN
                v_res_pin := fn_validar_y_consumir_pin(
                    p_token,
                    p_codigo_supervisor,
                    'APERTURA_CAJA',
                    NULL,
                    'Descuadre de apertura S/ ' || p_diferencia
                );

                IF (v_res_pin->>'exito')::BOOLEAN != true THEN
                    RETURN v_res_pin;
                END IF;
            END;
        EXCEPTION WHEN undefined_function THEN
            -- Fallback de contingencia si la función aún no se compila en el motor
            IF p_codigo_supervisor != '1234' THEN
                RETURN json_build_object('exito', false, 'mensaje', 'Código de supervisor inválido o no reconocido.');
            END IF;
        END;
    END IF;

    -- 3. Crear la Caja (Turno)
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by)
    VALUES (v_empresa, v_sucursal, v_empleado, p_saldo_inicial_efectivo, 0.00, 'ABIERTA', v_empleado)
    RETURNING id_caja INTO v_id_caja;

    -- 4. Registrar la Cabecera del Arqueo (usando APERTURA_TURNO)
    INSERT INTO arqueo_caja (id_caja, tipo, moneda, monto_fisico_contado, diferencia, created_by)
    VALUES (v_id_caja, 'APERTURA_TURNO', 'PEN', p_saldo_inicial_efectivo, p_diferencia, v_empleado)
    RETURNING id_arqueo INTO v_id_arqueo;

    -- 5. Registrar el Detalle del Arqueo (Billetes y Monedas)
    IF p_detalles IS NOT NULL AND jsonb_array_length(p_detalles) > 0 THEN
        FOR v_detalle IN SELECT * FROM jsonb_array_elements(p_detalles)
        LOOP
            IF (v_detalle->>'cantidad')::INTEGER > 0 THEN
                INSERT INTO detalle_arqueo (id_arqueo, denominacion, cantidad, subtotal, created_by)
                VALUES (
                    v_id_arqueo, 
                    (v_detalle->>'denominacion')::NUMERIC(12,2), 
                    (v_detalle->>'cantidad')::INTEGER, 
                    (v_detalle->>'subtotal')::NUMERIC(12,2),
                    v_empleado
                );
            END IF;
        END LOOP;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Caja aperturada exitosamente.', 'id_caja', v_id_caja);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_obtener_ultimo_saldo_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para obtener el saldo anterior de la Caja
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_obtener_ultimo_saldo_caja(p_token UUID)
RETURNS NUMERIC(12,2) AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_saldo NUMERIC(12,2);
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    -- Traemos el saldo_final_efectivo de la última caja cerrada por este empleado en esta sucursal
    SELECT saldo_final_efectivo INTO v_saldo
    FROM cajas
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal AND estado = 'CERRADA'
    ORDER BY fecha_cierre DESC
    LIMIT 1;

    RETURN COALESCE(v_saldo, 0.00);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_obtener_resumen_caja_activa (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_resumen_caja_activa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_resumen_caja_activa(p_token UUID)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_caja RECORD;
    v_ingresos NUMERIC(12,2) := 0;
    v_egresos NUMERIC(12,2) := 0;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT * INTO v_caja FROM cajas WHERE id_empleado = v_empleado AND estado = 'ABIERTA' LIMIT 1;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No hay caja abierta.');
    END IF;

    -- Calcular ingresos y egresos (EFECTIVO) (Sumatoria bruta real)
    SELECT COALESCE(SUM(monto_ingreso), 0) INTO v_ingresos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    SELECT COALESCE(SUM(monto_salida), 0) INTO v_egresos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    RETURN json_build_object(
        'exito', true,
        'id_caja', v_caja.id_caja,
        'saldo_inicial', v_caja.saldo_inicial_efectivo,
        'ingresos', v_ingresos,
        'egresos', v_egresos,
        'saldo_actual', (v_caja.saldo_inicial_efectivo + v_ingresos - v_egresos)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_registrar_movimiento_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_movimiento_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_caja(
    p_token UUID,
    p_monto NUMERIC(12,2),
    p_id_concepto BIGINT,
    p_descripcion TEXT,
    p_responsable VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_id_caja BIGINT;
    v_naturaleza VARCHAR;
    v_monto_ingreso NUMERIC(12,2) := NULL;
    v_monto_salida NUMERIC(12,2) := NULL;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT id_caja INTO v_id_caja FROM cajas WHERE id_empleado = v_empleado AND estado = 'ABIERTA' LIMIT 1;
    IF v_id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes aperturar la caja primero.');
    END IF;

    -- Obtener la naturaleza del concepto
    SELECT naturaleza INTO v_naturaleza FROM conceptos WHERE id_concepto = p_id_concepto;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Concepto no válido.');
    END IF;

    IF v_naturaleza = 'INGRESO' THEN
        v_monto_ingreso := p_monto;
    ELSE
        v_monto_salida := p_monto;
    END IF;

    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by)
    VALUES (v_id_caja, p_id_concepto, 'EFECTIVO', v_monto_ingreso, v_monto_salida, p_descripcion, p_responsable, v_empleado);

    RETURN json_build_object('exito', true, 'mensaje', 'Movimiento registrado correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_anular_movimiento_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_anular_movimiento_caja (Anulación Directa)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_anular_movimiento_caja(
    p_token UUID,
    p_id_movimiento BIGINT
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_mov RECORD;
    v_id_caja BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT id_caja INTO v_id_caja FROM cajas WHERE id_empleado = v_empleado AND estado = 'ABIERTA' LIMIT 1;
    IF v_id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes aperturar la caja primero.');
    END IF;

    SELECT * INTO v_mov FROM movimientos_caja WHERE id_movimiento_caja = p_id_movimiento;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Movimiento no encontrado.');
    END IF;

    IF v_mov.id_caja != v_id_caja THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento no pertenece a la caja actual abierta.');
    END IF;

    IF DATE(v_mov.created_at) != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se pueden anular movimientos del día actual.');
    END IF;

    IF v_mov.estado = 'ANULADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este movimiento ya se encuentra anulado.');
    END IF;

    -- Anulación directa cambiando el estado
    UPDATE movimientos_caja 
    SET estado = 'ANULADO' 
    WHERE id_movimiento_caja = p_id_movimiento;

    RETURN json_build_object('exito', true, 'mensaje', 'Movimiento anulado correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_obtener_movimientos_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_movimientos_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_movimientos_caja(p_token UUID, p_id_caja BIGINT)
RETURNS SETOF movimientos_caja AS $function$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY 
    SELECT m.* 
    FROM movimientos_caja m
    WHERE m.id_caja = p_id_caja
    ORDER BY m.created_at DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_obtener_conceptos_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_conceptos_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_conceptos_caja(p_token UUID)
RETURNS SETOF conceptos AS $function$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY 
    SELECT c.* 
    FROM conceptos c
    WHERE c.activo = true;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_verificar_caja_abierta (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para verificar si el empleado ya tiene una caja abierta
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_verificar_caja_abierta(p_token UUID)
RETURNS BOOLEAN AS $function$
DECLARE
    v_empleado BIGINT;
    v_existe BOOLEAN;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT EXISTS (
        SELECT 1 FROM cajas
        WHERE id_empleado = v_empleado AND estado = 'ABIERTA'
    ) INTO v_existe;

    RETURN v_existe;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_verificar_estado_caja (Fuente: fase4_control_caja_postlogin.sql)
-- ============================================================================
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
