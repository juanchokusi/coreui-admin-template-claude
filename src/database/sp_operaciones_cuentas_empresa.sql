-- ============================================================================
-- PROCEDIMIENTOS ALMACENADOS PARA EL MÓDULO:
-- "Operaciones Cuentas/Empresa" (Movimientos de Cuenta Empresa)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) sp_listar_tipos_transaccion_empresa
-- Retorna los tipos de transacción aplicables a cuentas corporativas (EMPRESA y AMBOS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_tipos_transaccion_empresa(p_token UUID)
RETURNS TABLE (
    id_tipo_transaccion BIGINT,
    nombre VARCHAR,
    modulo_aplica VARCHAR,
    naturaleza VARCHAR,
    impacto_saldo VARCHAR,
    modo_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado BIGINT;
BEGIN
    -- Validar token de sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        t.id_tipo_transaccion,
        t.nombre,
        t.modulo_aplica::VARCHAR,
        t.naturaleza::VARCHAR,
        t.impacto_saldo::VARCHAR,
        t.modo_cuenta::VARCHAR,
        t.activo
    FROM tipos_transaccion t
    WHERE t.activo = TRUE
      AND t.modo_cuenta IN ('EMPRESA', 'AMBOS')
    ORDER BY t.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_empresa(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_empresa(UUID) TO anon;

-- ----------------------------------------------------------------------------
-- 1.1) sp_listar_tipos_transaccion_modocuenta
-- Retorna los tipos de transacción filtrados por modo_cuenta (EMPRESA, AGENTE, etc.)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_tipos_transaccion_modocuenta(
    p_token UUID,
    p_modo_cuenta VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    id_tipo_transaccion bigint,
    nombre VARCHAR,
    modulo_aplica VARCHAR,
    naturaleza VARCHAR,
    impacto_saldo VARCHAR,
    modo_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        t.id_tipo_transaccion, 
        t.nombre, 
        t.modulo_aplica::VARCHAR, 
        t.naturaleza::VARCHAR, 
        t.impacto_saldo::VARCHAR, 
        t.modo_cuenta::VARCHAR,
        t.activo
    FROM tipos_transaccion t
    WHERE t.activo = TRUE
      AND (
          p_modo_cuenta IS NULL
          OR UPPER(t.modo_cuenta::VARCHAR) = UPPER(p_modo_cuenta)
          OR t.modo_cuenta = 'AMBOS'
      )
    ORDER BY t.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_modocuenta(UUID, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_modocuenta(UUID, VARCHAR) TO anon;


-- ----------------------------------------------------------------------------
-- 2) sp_registrar_movimiento_cuenta_empresa
-- Registra un movimiento de ingreso o egreso en una cuenta bancaria corporativa.
-- Opera 24/7 sin depender de apertura de caja física.
-- Actualiza cuentas_empresa y saldos_cuenta_empresa.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_id_tipo_transaccion BIGINT,
    p_monto NUMERIC(12,2),
    p_nro_operacion VARCHAR DEFAULT NULL,
    p_observacion VARCHAR DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_es_admin BOOLEAN := FALSE;

    v_cuenta RECORD;
    v_tipo RECORD;
    v_nro_operacion VARCHAR(50);
    v_nuevo_saldo NUMERIC(12,2);
    v_monto_ing NUMERIC(12,2);
    v_monto_sal NUMERIC(12,2);
    v_id_transaccion BIGINT;
    v_fecha_tran TIMESTAMP;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') OR v_sucursal = 0 THEN
        v_es_admin := TRUE;
    END IF;

    -- 2. Validar monto
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RAISE EXCEPTION 'El monto debe ser un valor positivo mayor a 0.';
    END IF;

    -- 3. Validar existencia y estado de la cuenta empresa
    SELECT * INTO v_cuenta 
    FROM cuentas_empresa 
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    IF v_cuenta.id_cuenta_empresa IS NULL THEN
        RAISE EXCEPTION 'La cuenta corporativa indicada no existe.';
    END IF;

    IF v_cuenta.activo = FALSE OR v_cuenta.estado NOT IN ('ACTIVO', 'ENUSO') THEN
        RAISE EXCEPTION 'La cuenta corporativa no se encuentra activa para operar.';
    END IF;

    -- 4. Validar permisos del empleado sobre la cuenta si no es admin/supervisor
    IF v_es_admin = FALSE THEN
        IF NOT EXISTS (
            SELECT 1 
            FROM asignacion_cuenta_empleado 
            WHERE id_cuenta_empresa = p_id_cuenta_empresa 
              AND id_empleado = v_empleado 
              AND estado = 'ACTIVO'
        ) THEN
            RAISE EXCEPTION 'No cuenta con permisos asignados para operar esta cuenta corporativa.';
        END IF;
    END IF;

    -- 5. Validar tipo de transacción
    SELECT * INTO v_tipo 
    FROM tipos_transaccion 
    WHERE id_tipo_transaccion = p_id_tipo_transaccion;

    IF v_tipo.id_tipo_transaccion IS NULL THEN
        RAISE EXCEPTION 'El tipo de transacción seleccionado no existe.';
    END IF;

    IF v_tipo.activo = FALSE THEN
        RAISE EXCEPTION 'El tipo de transacción seleccionado está inactivo.';
    END IF;

    -- 6. Validar unicidad del número de operación (si fue provisto)
    v_nro_operacion := NULLIF(TRIM(p_nro_operacion), '');
    IF v_nro_operacion IS NOT NULL THEN
        IF EXISTS (
            SELECT 1 
            FROM transacciones_cuenta_empresa 
            WHERE id_cuenta_empresa = p_id_cuenta_empresa 
              AND nro_operacion = v_nro_operacion 
              AND estado = 'ACTIVO'
        ) THEN
            RAISE EXCEPTION 'El número de operación "%" ya fue registrado previamente en esta cuenta.', v_nro_operacion;
        END IF;
    END IF;

    -- 7. Determinar montos según naturaleza (INGRESO o EGRESO) y calcular nuevo saldo
    -- (Permite sobregiro comercial)
    IF v_tipo.naturaleza = 'INGRESO' THEN
        v_monto_ing := p_monto;
        v_monto_sal := NULL;
        v_nuevo_saldo := v_cuenta.saldo_actual + p_monto;
    ELSIF v_tipo.naturaleza = 'EGRESO' THEN
        v_monto_ing := NULL;
        v_monto_sal := p_monto;
        v_nuevo_saldo := v_cuenta.saldo_actual - p_monto;
    ELSE
        RAISE EXCEPTION 'Naturaleza de transacción inválida: %', v_tipo.naturaleza;
    END IF;

    -- 8. Control de saldo diario en saldos_cuenta_empresa (Autodetección 1ra del día)
    IF NOT EXISTS (
        SELECT 1 
        FROM saldos_cuenta_empresa 
        WHERE id_cuenta_empresa = p_id_cuenta_empresa 
          AND DATE(fecha_saldo) = CURRENT_DATE
    ) THEN
        INSERT INTO saldos_cuenta_empresa (
            id_cuenta_empresa,
            fecha_saldo,
            saldo_inicial,
            saldo_final
        ) VALUES (
            p_id_cuenta_empresa,
            NOW(),
            v_cuenta.saldo_actual,
            v_nuevo_saldo
        );
    ELSE
        UPDATE saldos_cuenta_empresa
        SET saldo_final = v_nuevo_saldo,
            updated_at = NOW()
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND DATE(fecha_saldo) = CURRENT_DATE;
    END IF;

    -- 9. Insertar transacción en transacciones_cuenta_empresa
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa,
        id_tipo_transaccion,
        fecha_tran,
        nro_cuenta,
        nro_cuenta_dest,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        p_id_cuenta_empresa,
        p_id_tipo_transaccion,
        NOW(),
        v_cuenta.numero_cuenta,
        NULL,
        v_nro_operacion,
        v_tipo.naturaleza,
        v_monto_ing,
        v_monto_sal,
        NULLIF(TRIM(p_observacion), ''),
        v_empleado,
        COALESCE(v_cuenta.id_empresa, v_empresa),
        'ACTIVO'
    ) RETURNING id_transaccion_cuenta, fecha_tran INTO v_id_transaccion, v_fecha_tran;

    -- 10. Actualizar saldo actual en cuentas_empresa
    UPDATE cuentas_empresa
    SET saldo_actual = v_nuevo_saldo,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    -- 11. Retornar resultado estructurado
    RETURN json_build_object(
        'success', true,
        'message', 'Movimiento registrado exitosamente.',
        'id_transaccion_cuenta', v_id_transaccion,
        'id_cuenta_empresa', p_id_cuenta_empresa,
        'numero_cuenta', v_cuenta.numero_cuenta,
        'moneda', v_cuenta.moneda,
        'tipo_transaccion', v_tipo.nombre,
        'naturaleza', v_tipo.naturaleza,
        'monto', p_monto,
        'nro_operacion', v_nro_operacion,
        'saldo_anterior', v_cuenta.saldo_actual,
        'saldo_actual', v_nuevo_saldo,
        'fecha_tran', v_fecha_tran
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_cuenta_empresa(UUID, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_cuenta_empresa(UUID, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO anon;

-- ----------------------------------------------------------------------------
-- 3) sp_listar_movimientos_cuenta_empresa
-- Retorna las transacciones detalladas de una cuenta corporativa para una fecha.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_movimientos_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_fecha DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    id_transaccion_cuenta BIGINT,
    id_cuenta_empresa BIGINT,
    id_tipo_transaccion BIGINT,
    tipo_transaccion_nombre VARCHAR,
    fecha_tran TIMESTAMP,
    nro_cuenta VARCHAR,
    nro_cuenta_dest VARCHAR,
    nro_operacion VARCHAR,
    naturaleza VARCHAR,
    monto_ing NUMERIC(12,2),
    monto_sal NUMERIC(12,2),
    observacion VARCHAR,
    estado VARCHAR,
    created_by BIGINT,
    empleado_nombre TEXT
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_rol rol_empleado;
    v_es_admin BOOLEAN := FALSE;
    v_fecha_filtro DATE;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') OR v_sucursal = 0 THEN
        v_es_admin := TRUE;
    END IF;

    -- Validar permisos sobre la cuenta
    IF v_es_admin = FALSE THEN
        IF NOT EXISTS (
            SELECT 1 
            FROM asignacion_cuenta_empleado 
            WHERE id_cuenta_empresa = p_id_cuenta_empresa 
              AND id_empleado = v_empleado 
              AND estado = 'ACTIVO'
        ) THEN
            RAISE EXCEPTION 'No cuenta con permisos para consultar los movimientos de esta cuenta.';
        END IF;

        -- El operador regular solo puede ver el día en curso
        v_fecha_filtro := CURRENT_DATE;
    ELSE
        v_fecha_filtro := COALESCE(p_fecha, CURRENT_DATE);
    END IF;

    RETURN QUERY
    SELECT 
        tce.id_transaccion_cuenta,
        tce.id_cuenta_empresa,
        tce.id_tipo_transaccion,
        tt.nombre AS tipo_transaccion_nombre,
        tce.fecha_tran,
        tce.nro_cuenta,
        tce.nro_cuenta_dest,
        tce.nro_operacion,
        tce.naturaleza::VARCHAR,
        tce.monto_ing,
        tce.monto_sal,
        tce.observacion,
        tce.estado::VARCHAR,
        tce.created_by,
        (emp.nombres || ' ' || emp.apellidos)::TEXT AS empleado_nombre
    FROM transacciones_cuenta_empresa tce
    JOIN tipos_transaccion tt ON tce.id_tipo_transaccion = tt.id_tipo_transaccion
    LEFT JOIN empleados emp ON tce.created_by = emp.id_empleado
    WHERE tce.id_cuenta_empresa = p_id_cuenta_empresa
      AND DATE(tce.fecha_tran) = v_fecha_filtro
    ORDER BY tce.fecha_tran DESC, tce.id_transaccion_cuenta DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_movimientos_cuenta_empresa(UUID, BIGINT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_movimientos_cuenta_empresa(UUID, BIGINT, DATE) TO anon;

-- ----------------------------------------------------------------------------
-- 4) sp_anular_movimiento_cuenta_empresa
-- Anula una transacción activa de cuenta empresa y revierte automáticamente el saldo.
-- Exclusivo para ADMIN o SUPERVISOR.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_anular_movimiento_cuenta_empresa(
    p_token UUID,
    p_id_transaccion_cuenta BIGINT,
    p_motivo VARCHAR
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_rol rol_empleado;
    v_transaccion RECORD;
    v_cuenta RECORD;
    v_nuevo_saldo NUMERIC(12,2);
    v_motivo_limpio VARCHAR(200);
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- 2. Permisos estrictos: solo ADMIN y SUPERVISOR
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Solo un Administrador o Supervisor tiene autorización para anular movimientos de cuenta.';
    END IF;

    -- 3. Validar motivo obligatorio (mínimo 10 caracteres)
    v_motivo_limpio := TRIM(p_motivo);
    IF v_motivo_limpio IS NULL OR LENGTH(v_motivo_limpio) < 10 THEN
        RAISE EXCEPTION 'El motivo de anulación es obligatorio y debe tener al menos 10 caracteres explicativos.';
    END IF;

    -- 4. Obtener transacción
    SELECT * INTO v_transaccion 
    FROM transacciones_cuenta_empresa 
    WHERE id_transaccion_cuenta = p_id_transaccion_cuenta;

    IF v_transaccion.id_transaccion_cuenta IS NULL THEN
        RAISE EXCEPTION 'La transacción indicada no existe.';
    END IF;

    IF v_transaccion.estado = 'ANULADO' THEN
        RAISE EXCEPTION 'La transacción ya se encuentra anulada.';
    END IF;

    IF v_transaccion.id_remesa IS NOT NULL THEN
        RAISE EXCEPTION 'Esta transacción está vinculada al pago de una remesa (ID: %). Debe anularse mediante el flujo oficial de remesas.', v_transaccion.id_remesa;
    END IF;

    -- 5. Obtener cuenta empresa
    SELECT * INTO v_cuenta 
    FROM cuentas_empresa 
    WHERE id_cuenta_empresa = v_transaccion.id_cuenta_empresa;

    -- 6. Revertir saldo según naturaleza original
    IF v_transaccion.naturaleza = 'INGRESO' THEN
        -- Si sumó saldo originalmente, se le resta
        v_nuevo_saldo := v_cuenta.saldo_actual - COALESCE(v_transaccion.monto_ing, 0);
    ELSIF v_transaccion.naturaleza = 'EGRESO' THEN
        -- Si restó saldo originalmente, se le devuelve
        v_nuevo_saldo := v_cuenta.saldo_actual + COALESCE(v_transaccion.monto_sal, 0);
    ELSE
        RAISE EXCEPTION 'Naturaleza no identificada para revertir saldo.';
    END IF;

    -- 7. Actualizar saldo en cuentas_empresa
    UPDATE cuentas_empresa
    SET saldo_actual = v_nuevo_saldo,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_cuenta_empresa = v_cuenta.id_cuenta_empresa;

    -- 8. Actualizar saldos_cuenta_empresa para la fecha de la transacción si existe
    UPDATE saldos_cuenta_empresa
    SET saldo_final = v_nuevo_saldo,
        updated_at = NOW()
    WHERE id_cuenta_empresa = v_cuenta.id_cuenta_empresa
      AND DATE(fecha_saldo) = DATE(v_transaccion.fecha_tran);

    -- 9. Cambiar estado a ANULADO y registrar auditoría
    UPDATE transacciones_cuenta_empresa
    SET estado = 'ANULADO',
        updated_by = v_empleado,
        updated_at = NOW(),
        observacion = CASE 
            WHEN observacion IS NULL OR observacion = '' THEN '[ANULADO: ' || v_motivo_limpio || ']'
            ELSE observacion || ' [ANULADO: ' || v_motivo_limpio || ']'
        END
    WHERE id_transaccion_cuenta = p_id_transaccion_cuenta;

    RETURN json_build_object(
        'success', true,
        'message', 'Transacción anulada correctamente y saldo revertido en la cuenta empresa.',
        'id_transaccion_cuenta', p_id_transaccion_cuenta,
        'id_cuenta_empresa', v_cuenta.id_cuenta_empresa,
        'saldo_anterior', v_cuenta.saldo_actual,
        'saldo_actual', v_nuevo_saldo
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_movimiento_cuenta_empresa(UUID, BIGINT, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_anular_movimiento_cuenta_empresa(UUID, BIGINT, VARCHAR) TO anon;
