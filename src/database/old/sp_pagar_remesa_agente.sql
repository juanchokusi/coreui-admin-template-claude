-- ============================================================================
-- PROCEDIMIENTOS ALMACENADOS: PAGO DE REMESAS "DESDE AGENTE"
-- Permite liquidar remesas completas o fracciones debitando de la cuenta del agente bancario
-- e insertando un registro en transacciones_agente con id_tipo_transaccion = 42
-- ============================================================================

-- 1. SP_PAGAR_REMESA_AGENTE (Remesa Completa)
CREATE OR REPLACE FUNCTION sp_pagar_remesa_agente(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_agente BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_agente RECORD;
    v_turno RECORD;
    v_monto_entrega NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
    v_id_transaccion_agente BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Agente.');
    END IF;

    -- 2. Validar remesa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- Control anti-duplicados a nivel de remesas no anuladas
    IF EXISTS (
        SELECT 1 FROM remesas
        WHERE TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado != 'ANULADA'
          AND id_remesa != p_id_remesa
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación ya fue registrado previamente en otra remesa.');
    END IF;

    -- 3. Validar agente bancario
    IF p_id_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar un agente bancario.');
    END IF;

    SELECT * INTO v_agente FROM agentes_bancarios WHERE id_agente = p_id_agente AND activo = true;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Agente bancario no encontrado o inactivo.');
    END IF;

    IF v_agente.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente bancario no pertenece a su empresa.');
    END IF;

    -- 4. Validar turno abierto del agente
    SELECT * INTO v_turno
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    ORDER BY fecha_apertura DESC LIMIT 1;

    IF NOT FOUND OR v_turno.id_turno_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no tiene un turno abierto. Debe aperturar turno antes de operar.');
    END IF;

    -- 5. Calcular monto de entrega y monto a debitar de la cuenta (Multi-divisa)
    IF v_remesa.moneda = v_remesa.moneda_pago THEN
        v_monto_entrega := v_remesa.monto;
    ELSE
        v_monto_entrega := ROUND(v_remesa.monto * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    END IF;

    IF v_agente.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_entrega;
    ELSIF v_agente.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_agente.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_entrega;
    END IF;

    -- 6. Insertar en transacciones_agente con id_tipo_transaccion = 42
    INSERT INTO transacciones_agente (
        id_turno_agente,
        id_agente,
        id_tipo_transaccion,
        id_remesa,
        fecha_tran,
        nro_cuenta,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        monto_cuenta_ing,
        monto_cuenta_sal,
        monto_efectivo_ing,
        monto_efectivo_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_turno.id_turno_agente,
        p_id_agente,
        42,
        p_id_remesa,
        NOW(),
        v_agente.numero_cuenta,
        TRIM(p_nro_operacion),
        'EGRESO',
        0.00,
        v_monto_debito_cuenta,
        0.00,
        v_monto_debito_cuenta,
        0.00,
        0.00,
        'Pago de remesa ' || v_remesa.codigo_remesa,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 7. Descontar saldo de la cuenta del agente (en turnos_agente y agentes_bancarios)
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_turno_agente = v_turno.id_turno_agente;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_agente = p_id_agente;

    -- 8. Actualizar remesa a COBRADA
    UPDATE remesas 
    SET estado = 'COBRADA', 
        id_sucursal_entrega = v_sucursal, 
        entregado_por = v_empleado, 
        fecha_entrega = NOW(), 
        updated_at = NOW(),
        origen_pago = 'AGENTE',
        nro_operacion = TRIM(p_nro_operacion)
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Giro pagado desde agente correctamente.', 
        'id_transaccion_agente', v_id_transaccion_agente,
        'monto_pagado', v_monto_entrega,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente(UUID, BIGINT, BIGINT, VARCHAR) TO anon;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente(UUID, BIGINT, BIGINT, VARCHAR) TO authenticated;


-- 2. SP_PAGAR_REMESA_AGENTE_FRACCION (Fracción de Remesa)
CREATE OR REPLACE FUNCTION sp_pagar_remesa_agente_fraccion(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_fraccion BIGINT,
    p_id_agente BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_fraccion RECORD;
    v_agente RECORD;
    v_turno RECORD;
    v_pendientes INTEGER;
    v_monto_fraccion NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
    v_id_transaccion_agente BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Agente.');
    END IF;

    -- 2. Validar remesa principal
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra completamente cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Validar fracción
    SELECT * INTO v_fraccion 
    FROM remesas_fracciones 
    WHERE id_fraccion = p_id_fraccion AND id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Fracción no encontrada.');
    END IF;
    IF v_fraccion.estado = 'PAGADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta fracción ya ha sido pagada.');
    END IF;

    -- Control anti-duplicados a nivel de remesas no anuladas
    IF EXISTS (
        SELECT 1 FROM remesas
        WHERE TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado != 'ANULADA'
          AND id_remesa != p_id_remesa
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación ya fue registrado previamente en otra remesa.');
    END IF;

    -- 4. Validar agente bancario
    IF p_id_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar un agente bancario.');
    END IF;

    SELECT * INTO v_agente FROM agentes_bancarios WHERE id_agente = p_id_agente AND activo = true;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Agente bancario no encontrado o inactivo.');
    END IF;

    IF v_agente.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente bancario no pertenece a su empresa.');
    END IF;

    -- 5. Validar turno abierto del agente
    SELECT * INTO v_turno
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    ORDER BY fecha_apertura DESC LIMIT 1;

    IF NOT FOUND OR v_turno.id_turno_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no tiene un turno abierto. Debe aperturar turno antes de operar.');
    END IF;

    -- 6. Calcular monto de fracción y monto a debitar (Multi-divisa)
    v_monto_fraccion := v_fraccion.monto;

    IF v_agente.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_fraccion;
    ELSIF v_agente.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_agente.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_fraccion;
    END IF;

    -- 7. Insertar en transacciones_agente con id_tipo_transaccion = 42
    INSERT INTO transacciones_agente (
        id_turno_agente,
        id_agente,
        id_tipo_transaccion,
        id_remesa,
        fecha_tran,
        nro_cuenta,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        monto_cuenta_ing,
        monto_cuenta_sal,
        monto_efectivo_ing,
        monto_efectivo_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_turno.id_turno_agente,
        p_id_agente,
        42,
        p_id_remesa,
        NOW(),
        v_agente.numero_cuenta,
        TRIM(p_nro_operacion),
        'EGRESO',
        0.00,
        v_monto_debito_cuenta,
        0.00,
        v_monto_debito_cuenta,
        0.00,
        0.00,
        'Pago fracción ' || v_fraccion.numero_parte || ' de remesa ' || v_remesa.codigo_remesa,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 8. Descontar saldo de la cuenta del agente
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_turno_agente = v_turno.id_turno_agente;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_agente = p_id_agente;

    -- 9. Actualizar la fracción y enlazar id_transaccion_agente
    UPDATE remesas_fracciones
    SET estado = 'PAGADA',
        id_transaccion_agente = v_id_transaccion_agente,
        fecha_pago = NOW(),
        updated_at = NOW()
    WHERE id_fraccion = p_id_fraccion;

    -- 10. Evaluar estado de remesa madre
    SELECT COUNT(*) INTO v_pendientes 
    FROM remesas_fracciones 
    WHERE id_remesa = p_id_remesa AND estado = 'PENDIENTE';

    IF v_pendientes > 0 THEN
        UPDATE remesas 
        SET estado = 'COBRADA_PARCIALMENTE',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            updated_at = NOW()
        WHERE id_remesa = p_id_remesa;
    ELSE
        UPDATE remesas 
        SET estado = 'COBRADA',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            fecha_entrega = NOW(),
            updated_at = NOW(),
            origen_pago = 'AGENTE',
            nro_operacion = TRIM(p_nro_operacion)
        WHERE id_remesa = p_id_remesa;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Fracción pagada vía agente correctamente.', 
        'id_transaccion_agente', v_id_transaccion_agente,
        'monto_pagado', v_monto_fraccion,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente_fraccion(UUID, BIGINT, BIGINT, BIGINT, VARCHAR) TO anon;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente_fraccion(UUID, BIGINT, BIGINT, BIGINT, VARCHAR) TO authenticated;
