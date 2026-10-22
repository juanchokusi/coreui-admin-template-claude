-- ============================================================================
-- SCRIPT DE MIGRACIÓN: Soporte de logotipos para Billeteras Digitales
-- FASE 1 y FASE 2: Catálogo Maestro y Propagación en Remesas / Clientes
-- ============================================================================

-- 1. Agregar columna logo_url a la tabla billeteras si no existe
ALTER TABLE billeteras ADD COLUMN IF NOT EXISTS logo_url text;

-- 2. Eliminar funciones anteriores para permitir cambio en la firma de retorno
DROP FUNCTION IF EXISTS sp_listar_billeteras(UUID);
DROP FUNCTION IF EXISTS sp_listar_billeteras_activas(UUID);
DROP FUNCTION IF EXISTS sp_guardar_billetera(UUID, BIGINT, VARCHAR, BOOLEAN);
DROP FUNCTION IF EXISTS sp_guardar_billetera(UUID, BIGINT, VARCHAR, BOOLEAN, TEXT);

-- ============================================================================
-- sp_listar_billeteras
-- Lista todas las billeteras incluyendo su logotipo
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_billeteras(p_token UUID)
RETURNS TABLE (
    id_billetera bigint,
    nombre VARCHAR,
    activo BOOLEAN,
    logo_url TEXT
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_billetera, b.nombre, b.activo, b.logo_url
    FROM billeteras b
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_billeteras_activas
-- Lista solo las billeteras activas incluyendo su logotipo
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_billeteras_activas(p_token UUID)
RETURNS TABLE (
    id_billetera bigint,
    nombre VARCHAR,
    activo BOOLEAN,
    logo_url TEXT
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_billetera, b.nombre, b.activo, b.logo_url
    FROM billeteras b 
    WHERE b.activo = true
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_billetera
-- Crea o actualiza una billetera (CRUD) con soporte para logotipo
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_billetera(
    p_token UUID,
    p_id_billetera bigint,
    p_nombre VARCHAR,
    p_activo BOOLEAN,
    p_logo_url TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_id_nuevo bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    IF p_id_billetera IS NULL THEN
        -- Es un registro nuevo
        INSERT INTO billeteras (nombre, activo, logo_url, created_by, updated_by)
        VALUES (p_nombre, p_activo, p_logo_url, v_empleado, v_empleado)
        RETURNING id_billetera INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Billetera creada correctamente', 'id_billetera', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE billeteras
        SET nombre = p_nombre,
            activo = p_activo,
            logo_url = p_logo_url,
            updated_by = v_empleado
        WHERE id_billetera = p_id_billetera;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Billetera actualizada correctamente', 'id_billetera', p_id_billetera);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. Semillas de Logotipos Vectoriales para Billeteras Principales de Perú
-- ============================================================================
UPDATE billeteras
SET logo_url = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23742284"/><path d="M32 30 L46 54 L46 72 L54 72 L54 54 L68 30 L58 30 L50 46 L42 30 Z" fill="white"/><circle cx="50" cy="30" r="4" fill="%2300D4B2"/></svg>'
WHERE UPPER(nombre) LIKE '%YAPE%' AND (logo_url IS NULL OR logo_url = '');

UPDATE billeteras
SET logo_url = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2300A8F3"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="white" text-anchor="middle">plin</text></svg>'
WHERE UPPER(nombre) LIKE '%PLIN%' AND (logo_url IS NULL OR logo_url = '');

UPDATE billeteras
SET logo_url = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23F7B500"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="32" fill="%23222222" text-anchor="middle">bim</text></svg>'
WHERE UPPER(nombre) LIKE '%BIM%' AND (logo_url IS NULL OR logo_url = '');

UPDATE billeteras
SET logo_url = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%230055A5"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="28" fill="%23FFD100" text-anchor="middle">agora</text></svg>'
WHERE UPPER(nombre) LIKE '%AGORA%' AND (logo_url IS NULL OR logo_url = '');

-- ============================================================================
-- 4. Actualización de Búsqueda y Listado de Clientes con Logo de Billetera
-- ============================================================================

CREATE OR REPLACE FUNCTION sp_buscar_cliente(p_termino VARCHAR, p_tipo_busqueda VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_id_cliente bigint;
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    IF p_tipo_busqueda IN ('DNI', 'RUC', 'DOCUMENTO') THEN
        SELECT c.id_cliente INTO v_id_cliente
        FROM clientes c
        WHERE c.numero_documento = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'TELEFONO' OR p_tipo_busqueda = 'BILLETERA' THEN
        SELECT bd.id_cliente INTO v_id_cliente
        FROM billeteras_digitales bd
        WHERE bd.numero_telefono = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'CUENTA' OR p_tipo_busqueda = 'NRO_CUENTA' THEN
        SELECT cc.id_cliente INTO v_id_cliente
        FROM cuentas_cliente cc
        WHERE cc.numero_cuenta = p_termino
        LIMIT 1;
    END IF;

    IF v_id_cliente IS NOT NULL THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, 
            c.tipo_documento, 
            c.numero_documento, 
            c.nombres, 
            c.apellidos, 
            (
                SELECT COALESCE(json_agg(
                    json_build_object('id_cuenta', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)
                ), '[]'::json)
                FROM cuentas_cliente cc 
                JOIN bancos b ON cc.id_banco = b.id_banco
                WHERE cc.id_cliente = c.id_cliente
            ) AS cuentas,
            (
                SELECT COALESCE(json_agg(
                    json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)
                ), '[]'::json)
                FROM billeteras_digitales bd 
                JOIN billeteras b ON bd.id_billetera = b.id_billetera
                WHERE bd.id_cliente = c.id_cliente
            ) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.id_cliente = v_id_cliente;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION sp_buscar_clientes_por_nombre(p_nombres VARCHAR, p_apellidos VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    RETURN QUERY
    SELECT 
        c.id_cliente, 
        c.tipo_documento, 
        c.numero_documento, 
        c.nombres, 
        c.apellidos, 
        (
            SELECT COALESCE(json_agg(
                json_build_object('id_cuenta', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)
            ), '[]'::json)
            FROM cuentas_cliente cc 
            JOIN bancos b ON cc.id_banco = b.id_banco
            WHERE cc.id_cliente = c.id_cliente
        ) AS cuentas,
        (
            SELECT COALESCE(json_agg(
                json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)
            ), '[]'::json)
            FROM billeteras_digitales bd 
            JOIN billeteras b ON bd.id_billetera = b.id_billetera
            WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras,
        COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
        ec.observaciones AS observaciones_empresa
    FROM clientes c
    LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
    WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
      AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION sp_buscar_cliente_completo(
    p_termino VARCHAR, 
    p_tipo_busqueda VARCHAR, 
    p_nombres VARCHAR DEFAULT '', 
    p_apellidos VARCHAR DEFAULT '', 
    p_token UUID DEFAULT NULL
)
RETURNS TABLE (
    id_cliente bigint,
    tipo_cliente tipo_cliente_enum,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    razon_social VARCHAR,
    nombre_comercial VARCHAR,
    direccion_fiscal VARCHAR,
    correo VARCHAR,
    telefono_fijo VARCHAR,
    digito_verificador VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    IF p_tipo_busqueda = 'NOMBRES_APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
          AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
    ELSIF p_tipo_busqueda IN ('DNI', 'RUC', 'DOCUMENTO') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.numero_documento = p_termino;
    ELSIF p_tipo_busqueda IN ('TELEFONO', 'BILLETERA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        JOIN billeteras_digitales bd_sub ON bd_sub.id_cliente = c.id_cliente
        WHERE bd_sub.numero_telefono = p_termino;
    ELSIF p_tipo_busqueda IN ('CUENTA', 'NRO_CUENTA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        JOIN cuentas_cliente cc_sub ON cc_sub.id_cliente = c.id_cliente
        WHERE cc_sub.numero_cuenta = p_termino;
    ELSIF p_tipo_busqueda = 'NOMBRES' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.nombres ILIKE '%' || REPLACE(p_termino, ' ', '%') || '%';
    ELSIF p_tipo_busqueda = 'APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre, 'logo_url', b.logo_url)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.apellidos ILIKE '%' || REPLACE(p_termino, ' ', '%') || '%';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION sp_listar_clientes(p_token UUID)
RETURNS TABLE (
    id_cliente bigint,
    tipo_cliente tipo_cliente_enum,
    tipo_documento tipo_documento_cliente,
    numero_documento varchar,
    nombres varchar,
    apellidos varchar,
    razon_social varchar,
    nombre_comercial varchar,
    direccion_fiscal varchar,
    correo varchar,
    digito_verificador varchar,
    telefono_fijo varchar,
    billeteras json,
    cuentas json,
    estado_empresa varchar,
    observaciones_empresa text
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    -- Validar sesión antes de permitir la consulta
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;

    RETURN QUERY
    SELECT 
        c.id_cliente,
        c.tipo_cliente,
        c.tipo_documento,
        c.numero_documento,
        c.nombres,
        c.apellidos,
        c.razon_social,
        c.nombre_comercial,
        c.direccion_fiscal,
        c.correo,
        c.digito_verificador,
        c.telefono_fijo,
        (
            SELECT COALESCE(json_agg(json_build_object(
                'id_billetera_digital', bd.id_billetera_digital, 
                'numero_telefono', bd.numero_telefono,
                'id_billetera', bd.id_billetera,
                'nombre_billetera', b.nombre,
                'logo_url', b.logo_url
            )), '[]'::json)
            FROM billeteras_digitales bd
            LEFT JOIN billeteras b ON b.id_billetera = bd.id_billetera
            WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras,
        (
            SELECT COALESCE(json_agg(json_build_object(
                'id_cuenta_cliente', cc.id_cuenta_cliente, 
                'numero_cuenta', cc.numero_cuenta,
                'id_banco', cc.id_banco, 
                'abreviatura_banco', b.abreviatura
            )), '[]'::json)
            FROM cuentas_cliente cc
            LEFT JOIN bancos b ON b.id_banco = cc.id_banco
            WHERE cc.id_cliente = c.id_cliente
        ) AS cuentas,
        COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
        ec.observaciones AS observaciones_empresa
    FROM clientes c
    LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
    ORDER BY c.id_cliente DESC
    LIMIT 100;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
