-- ============================================================================
-- crud_cuentas_empresa.sql
-- Módulo: Cuentas Empresa (Cuentas Asociados, Movimientos y Asignaciones)
-- Códigos de Módulo: MOD-09
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- fn_listar_cuentas_empresa (Fuente: actualizar_fn_cuentas_empresa_logo.sql)
-- ============================================================================
-- ============================================================================
-- 1. Listar Cuentas Empresa (Administración General)
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_cuentas_empresa(
    p_token UUID,
    p_id_empresa BIGINT
)
RETURNS TABLE (
    id_cuenta_empresa BIGINT,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    banco_logo_url TEXT,
    numero_cuenta VARCHAR,
    moneda VARCHAR,
    tipo_cuenta VARCHAR,
    cci VARCHAR,
    alias_cuenta VARCHAR,
    saldo_actual NUMERIC(12,2),
    estado VARCHAR,
    activo BOOLEAN,
    empleado_asignado_id BIGINT,
    empleado_asignado_nombre TEXT
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ce.id_cuenta_empresa,
        ce.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        b.logo_url AS banco_logo_url,
        ce.numero_cuenta,
        ce.moneda::VARCHAR,
        ce.tipo_cuenta::VARCHAR,
        ce.cci,
        ce.alias_cuenta,
        ce.saldo_actual,
        ce.estado::VARCHAR,
        ce.activo,
        ace.id_empleado AS empleado_asignado_id,
        (emp.nombres || ' ' || emp.apellidos)::TEXT AS empleado_asignado_nombre
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN asignacion_cuenta_empleado ace ON ce.id_cuenta_empresa = ace.id_cuenta_empresa AND ace.estado = 'ACTIVO'
    LEFT JOIN empleados emp ON ace.id_empleado = emp.id_empleado
    WHERE (p_id_empresa IS NULL OR ce.id_empresa = p_id_empresa)
    ORDER BY ce.id_cuenta_empresa DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa(UUID, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa(UUID, BIGINT) TO anon;

-- ============================================================================
-- fn_listar_cuentas_empresa_por_banco (Fuente: actualizar_fn_cuentas_empresa_logo.sql)
-- ============================================================================
-- ============================================================================
-- 2. Listar Cuentas Empresa por Banco
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_cuentas_empresa_por_banco(
    p_token UUID,
    p_id_empresa BIGINT,
    p_id_banco BIGINT
)
RETURNS TABLE (
    id_cuenta_empresa BIGINT,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    banco_logo_url TEXT,
    numero_cuenta VARCHAR,
    moneda VARCHAR,
    tipo_cuenta VARCHAR,
    cci VARCHAR,
    alias_cuenta VARCHAR,
    saldo_actual NUMERIC(12,2),
    estado VARCHAR,
    activo BOOLEAN,
    empleado_asignado_id BIGINT,
    empleado_asignado_nombre TEXT
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ce.id_cuenta_empresa,
        ce.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        b.logo_url AS banco_logo_url,
        ce.numero_cuenta,
        ce.moneda::VARCHAR,
        ce.tipo_cuenta::VARCHAR,
        ce.cci,
        ce.alias_cuenta,
        ce.saldo_actual,
        ce.estado::VARCHAR,
        ce.activo,
        ace.id_empleado AS empleado_asignado_id,
        (emp.nombres || ' ' || emp.apellidos)::TEXT AS empleado_asignado_nombre
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN asignacion_cuenta_empleado ace ON ce.id_cuenta_empresa = ace.id_cuenta_empresa AND ace.estado = 'ACTIVO'
    LEFT JOIN empleados emp ON ace.id_empleado = emp.id_empleado
    WHERE (p_id_empresa IS NULL OR ce.id_empresa = p_id_empresa)
      AND ce.id_banco = p_id_banco
      AND ce.activo = true
      AND ce.estado IN ('ACTIVO', 'ENUSO')
    ORDER BY ce.id_cuenta_empresa DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_banco(UUID, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_banco(UUID, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- fn_listar_cuentas_empresa_por_banco_saldo (Fuente: actualizar_fn_cuentas_empresa_logo.sql)
-- ============================================================================
-- ============================================================================
-- 3. Listar Cuentas Empresa por Banco con Saldo Actual
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_cuentas_empresa_por_banco_saldo(
    p_token UUID,
    p_id_empresa BIGINT,
    p_id_banco BIGINT
)
RETURNS TABLE (
    id_cuenta_empresa BIGINT,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    banco_logo_url TEXT,
    numero_cuenta VARCHAR,
    moneda VARCHAR,
    tipo_cuenta VARCHAR,
    cci VARCHAR,
    alias_cuenta VARCHAR,
    saldo_actual NUMERIC(12,2),
    estado VARCHAR,
    activo BOOLEAN,
    empleado_asignado_id BIGINT,
    empleado_asignado_nombre TEXT
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ce.id_cuenta_empresa,
        ce.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        b.logo_url AS banco_logo_url,
        ce.numero_cuenta,
        ce.moneda::VARCHAR,
        ce.tipo_cuenta::VARCHAR,
        ce.cci,
        ce.alias_cuenta,
        ce.saldo_actual,
        ce.estado::VARCHAR,
        ce.activo,
        ace.id_empleado AS empleado_asignado_id,
        (emp.nombres || ' ' || emp.apellidos)::TEXT AS empleado_asignado_nombre
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN asignacion_cuenta_empleado ace ON ce.id_cuenta_empresa = ace.id_cuenta_empresa AND ace.estado = 'ACTIVO'
    LEFT JOIN empleados emp ON ace.id_empleado = emp.id_empleado
    WHERE (p_id_empresa IS NULL OR ce.id_empresa = p_id_empresa)
      AND ce.id_banco = p_id_banco
      AND ce.activo = true
      AND ce.estado IN ('ACTIVO', 'ENUSO')
    ORDER BY ce.id_cuenta_empresa DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_banco_saldo(UUID, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_banco_saldo(UUID, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- fn_listar_cuentas_empresa_por_empleado (Fuente: actualizar_fn_cuentas_empresa_logo.sql)
-- ============================================================================
-- ============================================================================
-- 4. Listar Cuentas Empresa por Empleado
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_cuentas_empresa_por_empleado(
    p_token UUID,
    p_id_empresa BIGINT DEFAULT NULL,
    p_id_banco BIGINT DEFAULT NULL
)
RETURNS TABLE (
    id_cuenta_empresa BIGINT,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    banco_logo_url TEXT,
    numero_cuenta VARCHAR,
    moneda VARCHAR,
    tipo_cuenta VARCHAR,
    cci VARCHAR,
    alias_cuenta VARCHAR,
    saldo_actual NUMERIC(12,2),
    estado VARCHAR,
    activo BOOLEAN,
    empleado_asignado_id BIGINT,
    empleado_asignado_nombre TEXT
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_es_admin BOOLEAN := FALSE;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') OR v_sucursal = 0 THEN
        v_es_admin := TRUE;
    END IF;

    RETURN QUERY
    SELECT 
        ce.id_cuenta_empresa,
        ce.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        b.logo_url AS banco_logo_url,
        ce.numero_cuenta,
        ce.moneda::VARCHAR,
        ce.tipo_cuenta::VARCHAR,
        ce.cci,
        ce.alias_cuenta,
        ce.saldo_actual,
        ce.estado::VARCHAR,
        ce.activo,
        ace.id_empleado AS empleado_asignado_id,
        (emp.nombres || ' ' || emp.apellidos)::TEXT AS empleado_asignado_nombre
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN asignacion_cuenta_empleado ace ON ce.id_cuenta_empresa = ace.id_cuenta_empresa AND ace.estado = 'ACTIVO'
    LEFT JOIN empleados emp ON ace.id_empleado = emp.id_empleado
    WHERE (p_id_empresa IS NULL OR ce.id_empresa = COALESCE(p_id_empresa, v_empresa))
      AND (p_id_banco IS NULL OR ce.id_banco = p_id_banco)
      AND ce.activo = true
      AND ce.estado IN ('ACTIVO', 'ENUSO')
      AND (
          v_es_admin = TRUE 
          OR 
          ace.id_empleado = v_empleado
      )
    ORDER BY ce.id_cuenta_empresa DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_empleado(UUID, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION fn_listar_cuentas_empresa_por_empleado(UUID, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- fn_crear_cuenta_empresa (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 2. Crear Cuenta Empresa
CREATE OR REPLACE FUNCTION fn_crear_cuenta_empresa(
    p_token UUID,
    p_id_empresa BIGINT,
    p_id_banco BIGINT,
    p_numero_cuenta VARCHAR,
    p_moneda VARCHAR,
    p_tipo_cuenta VARCHAR,
    p_cci VARCHAR,
    p_alias_cuenta VARCHAR,
    p_saldo_inicial NUMERIC(12,2)
) RETURNS BIGINT AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_id_cuenta BIGINT;
BEGIN
    -- Validar token y obtener empleado
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    INSERT INTO cuentas_empresa (
        id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, cci, alias_cuenta, saldo_actual, estado, created_by
    ) VALUES (
        p_id_empresa, p_id_banco, p_numero_cuenta, p_moneda::tipo_moneda, p_tipo_cuenta::tipo_cuenta_bancaria, p_cci, p_alias_cuenta, COALESCE(p_saldo_inicial, 0), 'ACTIVO', v_empleado
    ) RETURNING cuentas_empresa.id_cuenta_empresa INTO v_id_cuenta;
    
    RETURN v_id_cuenta;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_actualizar_cuenta_empresa (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 3. Actualizar Cuenta Empresa
CREATE OR REPLACE FUNCTION fn_actualizar_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_id_banco BIGINT,
    p_numero_cuenta VARCHAR,
    p_moneda VARCHAR,
    p_tipo_cuenta VARCHAR,
    p_cci VARCHAR,
    p_alias_cuenta VARCHAR,
    p_activo BOOLEAN
) RETURNS VOID AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    UPDATE cuentas_empresa
    SET 
        id_banco = p_id_banco,
        numero_cuenta = p_numero_cuenta,
        moneda = p_moneda::tipo_moneda,
        tipo_cuenta = p_tipo_cuenta::tipo_cuenta_bancaria,
        cci = p_cci,
        alias_cuenta = p_alias_cuenta,
        activo = p_activo,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_asignar_cuenta_empleado (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 4. Asignar Cuenta Empresa a Empleado
CREATE OR REPLACE FUNCTION fn_asignar_cuenta_empleado(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_id_empleado BIGINT
) RETURNS VOID AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado_auth, v_sucursal FROM fn_validar_token(p_token) f;

    -- Desactivar asignación anterior si existe
    UPDATE asignacion_cuenta_empleado
    SET estado = 'INACTIVO', updated_by = v_empleado_auth, updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa AND estado = 'ACTIVO';
    
    IF p_id_empleado IS NOT NULL THEN
        -- Crear nueva asignación
        INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by)
        VALUES (p_id_cuenta_empresa, p_id_empleado, 'ACTIVO', v_empleado_auth);
        
        -- Cambiar estado de cuenta a ENUSO
        UPDATE cuentas_empresa SET estado = 'ENUSO' WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    ELSE
        -- Si se envía NULL, significa desasignar
        UPDATE cuentas_empresa SET estado = 'ACTIVO' WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_cuentas_empresa (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_cuentas_empresa
-- Lista todas las cuentas de empresa activas (o todas)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_cuentas_empresa(p_token UUID)
RETURNS TABLE (
    id_cuenta_empresa bigint,
    id_empresa bigint,
    id_banco bigint,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    numero_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ce.id_cuenta_empresa,
        ce.id_empresa,
        ce.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        ce.numero_cuenta,
        ce.activo
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    ORDER BY ce.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_verificar_cuenta_empresa (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_verificar_cuenta_empresa
-- Verifica unicidad del número de cuenta, excluyendo la cuenta actual
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_verificar_cuenta_empresa(
    p_numero_cuenta VARCHAR,
    p_id_cuenta_empresa bigint DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_existe BOOLEAN;
BEGIN
    SELECT EXISTS(
        SELECT 1 
        FROM cuentas_empresa 
        WHERE numero_cuenta = p_numero_cuenta 
        AND (p_id_cuenta_empresa IS NULL OR id_cuenta_empresa != p_id_cuenta_empresa)
    ) INTO v_existe;
    
    IF v_existe THEN
        RETURN json_build_object('existe', true, 'mensaje', 'El número de cuenta ya está registrado en la empresa.');
    ELSE
        RETURN json_build_object('existe', false, 'mensaje', 'Número disponible.');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_aperturar_saldo_cuenta (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Stored Procedure: Aperturar Saldo de Cuenta Empresa (Inicio de día)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_aperturar_saldo_cuenta(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_saldo_inicial NUMERIC(12,2)
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_existe_hoy BOOLEAN;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Validar que no haya un registro de saldo para hoy
    SELECT EXISTS (
        SELECT 1 FROM saldos_cuenta_empresa
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND DATE(fecha_saldo) = CURRENT_DATE
    ) INTO v_existe_hoy;

    IF v_existe_hoy THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta cuenta ya tiene saldo aperturado para el día de hoy.');
    END IF;

    -- Registrar el saldo inicial del día
    INSERT INTO saldos_cuenta_empresa (id_cuenta_empresa, fecha_saldo, saldo_inicial, saldo_final)
    VALUES (p_id_cuenta_empresa, CURRENT_TIMESTAMP, p_saldo_inicial, NULL);

    RETURN json_build_object('exito', true, 'mensaje', 'Saldo de cuenta aperturado.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_obtener_ultimo_saldo_cuenta (Fuente: funciones_remesas.sql)
-- ============================================================================
-- Función para obtener el último saldo de la Cuenta de Empresa
CREATE OR REPLACE FUNCTION fn_obtener_ultimo_saldo_cuenta(p_token UUID, p_id_cuenta_empresa BIGINT)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_sucursal_auth BIGINT;
    v_saldo NUMERIC(12,2);
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado_auth, v_sucursal_auth FROM fn_validar_token(p_token) f;

    -- Buscamos el saldo final del turno más reciente de esta cuenta
    SELECT saldo_final INTO v_saldo
    FROM saldos_cuenta_empresa
    WHERE id_cuenta_empresa = p_id_cuenta_empresa
    ORDER BY fecha_saldo DESC
    LIMIT 1;

    RETURN COALESCE(v_saldo, 0.00);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_registrar_movimiento_cuenta_empresa (Fuente: fase4_blindaje_transaccional_multiempresa.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 7. SP_REGISTRAR_MOVIMIENTO_CUENTA_EMPRESA (Aislamiento de Cuentas Corporativas)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_id_tipo BIGINT,
    p_tipo_movimiento VARCHAR(10),
    p_monto NUMERIC(12,2),
    p_nro_operacion VARCHAR(50) DEFAULT NULL,
    p_beneficiario VARCHAR(150) DEFAULT NULL,
    p_detalle TEXT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_es_admin BOOLEAN := FALSE;
    v_cuenta RECORD;
    v_tipo RECORD;
    v_nuevo_saldo NUMERIC(12,2);
    v_monto_ing NUMERIC(12,2);
    v_monto_sal NUMERIC(12,2);
    v_id_transaccion BIGINT;
    v_fecha_tran TIMESTAMP;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') OR v_sucursal = 0 THEN
        v_es_admin := TRUE;
    END IF;

    -- 2. Validar monto
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RAISE EXCEPTION 'El monto debe ser un valor positivo mayor a 0.';
    END IF;

    -- 3. Validar existencia y pertenencia a la empresa activa
    SELECT * INTO v_cuenta 
    FROM cuentas_empresa 
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    IF v_cuenta.id_cuenta_empresa IS NULL THEN
        RAISE EXCEPTION 'La cuenta corporativa indicada no existe.';
    END IF;

    IF v_cuenta.id_empresa <> v_empresa THEN
        RAISE EXCEPTION 'La cuenta corporativa no pertenece a la empresa activa de su sesión.';
    END IF;

    IF v_cuenta.activo = FALSE OR v_cuenta.estado NOT IN ('ACTIVO', 'ENUSO') THEN
        RAISE EXCEPTION 'La cuenta corporativa no se encuentra activa para operar.';
    END IF;

    -- 4. Validar permisos del empleado si no es admin/supervisor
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

    -- 5. Calcular nuevo saldo
    IF p_tipo_movimiento = 'ENTRADA' THEN
        v_nuevo_saldo := v_cuenta.saldo_actual + p_monto;
        v_monto_ing := p_monto;
        v_monto_sal := NULL;
    ELSIF p_tipo_movimiento = 'SALIDA' THEN
        IF v_cuenta.permite_sobregiro = FALSE AND (v_cuenta.saldo_actual - p_monto) < 0 THEN
            RAISE EXCEPTION 'Saldo insuficiente. La cuenta no permite sobregiro.';
        END IF;
        v_nuevo_saldo := v_cuenta.saldo_actual - p_monto;
        v_monto_ing := NULL;
        v_monto_sal := p_monto;
    ELSE
        RAISE EXCEPTION 'Tipo de movimiento inválido. Debe ser ENTRADA o SALIDA.';
    END IF;

    -- 6. Insertar movimiento
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo, id_empleado, id_sucursal,
        tipo_movimiento, monto, saldo_anterior, saldo_nuevo,
        nro_operacion, beneficiario, detalle, estado
    ) VALUES (
        p_id_cuenta_empresa, p_id_tipo, v_empleado, v_sucursal,
        p_tipo_movimiento, p_monto, v_cuenta.saldo_actual, v_nuevo_saldo,
        TRIM(p_nro_operacion), p_beneficiario, p_detalle, 'COMPLETADO'
    ) RETURNING id_transaccion_cuenta, created_at INTO v_id_transaccion, v_fecha_tran;

    UPDATE cuentas_empresa
    SET saldo_actual = v_nuevo_saldo,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    RETURN json_build_object(
        'exito', true,
        'id_transaccion', v_id_transaccion,
        'nuevo_saldo', v_nuevo_saldo,
        'mensaje', 'Movimiento corporativo registrado exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- sp_listar_movimientos_cuenta_empresa (Fuente: sp_operaciones_cuentas_empresa.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_anular_movimiento_cuenta_empresa (Fuente: sp_operaciones_cuentas_empresa.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_listar_tipos_transaccion_empresa (Fuente: sp_operaciones_cuentas_empresa.sql)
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

-- ============================================================================
-- sp_listar_tipos_transaccion_modocuenta (Fuente: sp_operaciones_cuentas_empresa.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_listar_asignaciones_cuentas_empleado (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_asignaciones_cuentas_empleado
-- Lista las cuentas de empresa asignadas a un empleado específico
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_asignaciones_cuentas_empleado(
    p_token UUID,
    v_empleado_destino bigint
)
RETURNS TABLE (
    id_asignacion_cuenta bigint,
    id_cuenta_empresa bigint,
    numero_cuenta VARCHAR,
    id_banco bigint,
    banco_nombre VARCHAR,
    estado VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ace.id_asignacion_cuenta,
        ce.id_cuenta_empresa,
        ce.numero_cuenta,
        b.id_banco,
        b.nombre AS banco_nombre,
        ace.estado::VARCHAR
    FROM asignacion_cuenta_empleado ace
    JOIN cuentas_empresa ce ON ace.id_cuenta_empresa = ce.id_cuenta_empresa
    JOIN bancos b ON ce.id_banco = b.id_banco
    WHERE ace.id_empleado = v_empleado_destino
      AND ace.estado = 'ACTIVO';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_asignaciones_cuentas_empleado (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_asignaciones_cuentas_empleado
-- Asigna una sola cuenta de empresa a un empleado (relación 1 a 1)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_asignaciones_cuentas_empleado(
    p_token UUID,
    v_empleado_destino bigint,
    p_id_cuenta_empresa bigint -- Puede ser NULL si se desea quitar la asignación
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- 2. Desactivar cualquier cuenta que el empleado tuviera asignada previamente
    UPDATE asignacion_cuenta_empleado
    SET estado = 'INACTIVO', updated_by = v_empleado
    WHERE id_empleado = v_empleado_destino AND estado = 'ACTIVO';

    -- 3. Si se envía una cuenta, asignarla de forma exclusiva
    IF p_id_cuenta_empresa IS NOT NULL THEN
        -- Desactivar esta cuenta de cualquier otro empleado que la tenga asignada
        UPDATE asignacion_cuenta_empleado
        SET estado = 'INACTIVO', updated_by = v_empleado
        WHERE id_cuenta_empresa = p_id_cuenta_empresa AND estado = 'ACTIVO';

        -- Insertar o reactivar la asignación
        IF EXISTS (SELECT 1 FROM asignacion_cuenta_empleado WHERE id_cuenta_empresa = p_id_cuenta_empresa AND id_empleado = v_empleado_destino) THEN
            UPDATE asignacion_cuenta_empleado
            SET estado = 'ACTIVO', updated_by = v_empleado
            WHERE id_cuenta_empresa = p_id_cuenta_empresa AND id_empleado = v_empleado_destino;
        ELSE
            INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by, updated_by)
            VALUES (p_id_cuenta_empresa, v_empleado_destino, 'ACTIVO', v_empleado, v_empleado);
        END IF;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Asignación de cuenta guardada correctamente');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
