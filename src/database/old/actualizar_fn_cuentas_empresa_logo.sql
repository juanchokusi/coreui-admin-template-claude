-- ============================================================================
-- SCRIPT DE MIGRACIÓN: Soporte de logotipos de banco en listados de Cuentas Empresa
-- Actualiza las funciones RPC para retornar banco_logo_url desde la tabla bancos
-- ============================================================================

-- 1. Eliminar funciones previas para permitir el cambio en la firma de retorno (RETURNS TABLE)
DROP FUNCTION IF EXISTS fn_listar_cuentas_empresa(UUID, BIGINT);
DROP FUNCTION IF EXISTS fn_listar_cuentas_empresa_por_banco(UUID, BIGINT, BIGINT);
DROP FUNCTION IF EXISTS fn_listar_cuentas_empresa_por_banco_saldo(UUID, BIGINT, BIGINT);
DROP FUNCTION IF EXISTS fn_listar_cuentas_empresa_por_empleado(UUID, BIGINT, BIGINT);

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
