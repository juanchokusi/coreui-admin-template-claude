-- ============================================================================
-- sp_echema_remesas_v2.sql
-- Procedimientos almacenados para el sistema de remesas
-- ============================================================================

DROP FUNCTION IF EXISTS sp_buscar_cliente(VARCHAR, VARCHAR, UUID);
DROP FUNCTION IF EXISTS sp_buscar_cliente(VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS sp_buscar_clientes_por_nombre(VARCHAR, VARCHAR, UUID);
DROP FUNCTION IF EXISTS sp_buscar_clientes_por_nombre(VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS sp_buscar_cliente_completo(VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID);

-- Función para buscar clientes por DNI/Documento, Teléfono (Billetera) o Número de Cuenta con estado local por empresa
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

    -- Determinar la empresa según el token del empleado si está presente
    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    -- 1. Identificar el cliente según el criterio de búsqueda
    IF p_tipo_busqueda = 'DNI' OR p_tipo_busqueda = 'DOCUMENTO' THEN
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

    -- 2. Si encontramos el cliente, retornamos su información estructurada y su estado local en la empresa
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

-- ============================================================================
-- Función para buscar clientes por Nombres y Apellidos
-- Retorna múltiples resultados con estado local por empresa
-- ============================================================================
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

-- ============================================================================
-- Función para buscar clientes COMPLETA (Para el Admin de Clientes)
-- Retorna todos los campos y permite buscar por múltiples tipos de datos
-- ============================================================================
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

-- ----------------------------------------------------------------------------
-- 4) PROCEDIMIENTOS Y FUNCIONES
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_crear_cliente_rapido(
    p_tipo_documento tipo_documento_cliente,
    p_numero_documento VARCHAR,
    p_nombres VARCHAR,
    p_apellidos VARCHAR,
    p_telefono VARCHAR DEFAULT NULL,
    p_id_billetera bigint DEFAULT NULL,
    p_nro_cuenta VARCHAR DEFAULT NULL,
    p_id_banco_cuenta bigint DEFAULT NULL,
    p_created_by bigint DEFAULT NULL
) returns bigint AS $$
DECLARE
    v_id_cliente bigint;
BEGIN
    -- 1. Insertar el cliente
    INSERT INTO clientes(tipo_documento, numero_documento, nombres, apellidos, created_by, updated_by)
    VALUES (p_tipo_documento, p_numero_documento, p_nombres, p_apellidos, p_created_by, p_created_by)
    RETURNING id_cliente INTO v_id_cliente;

    -- 2. Insertar billetera si hay teléfono y billetera
    IF p_telefono IS NOT NULL AND p_telefono <> '' AND p_id_billetera IS NOT NULL THEN
        INSERT INTO billeteras_digitales(id_cliente, id_billetera, numero_telefono, created_by, updated_by)
        VALUES (v_id_cliente, p_id_billetera, p_telefono, p_created_by, p_created_by);
    END IF;

    -- 3. Insertar cuenta si hay número de cuenta y banco
    IF p_nro_cuenta IS NOT NULL AND p_nro_cuenta <> '' AND p_id_banco_cuenta IS NOT NULL THEN
        INSERT INTO cuentas_cliente(id_cliente, id_banco, numero_cuenta, created_by, updated_by)
        VALUES (v_id_cliente, p_id_banco_cuenta, p_nro_cuenta, p_created_by, p_created_by);
    END IF;

    RETURN v_id_cliente;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_cambiar_estado_cliente_empresa
-- Cambia el estado de admisión/bloqueo de un cliente para la empresa activa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_cambiar_estado_cliente_empresa(
    p_token UUID,
    p_id_cliente BIGINT,
    p_estado VARCHAR,
    p_observaciones TEXT DEFAULT NULL
) RETURNS JSON AS $$
#variable_conflict use_column
DECLARE
    v_empleado BIGINT;
    v_empresa  BIGINT;
    v_rol      VARCHAR;
    v_res_estado VARCHAR;
BEGIN
    SET search_path = public, extensions;

    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT emp.id_empresa, emp.rol INTO v_empresa, v_rol FROM empleados emp WHERE emp.id_empleado = v_empleado;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no vinculada a una empresa válida.');
    END IF;

    -- 2. Validar estado permitido
    p_estado := UPPER(TRIM(p_estado));
    IF p_estado NOT IN ('ACTIVO', 'BLOQUEADO', 'OBSERVADO') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Estado no válido. Valores permitidos: ACTIVO, BLOQUEADO, OBSERVADO.');
    END IF;

    -- 3. Validar existencia del cliente
    IF NOT EXISTS (SELECT 1 FROM clientes WHERE id_cliente = p_id_cliente) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El cliente especificado no existe.');
    END IF;

    -- 4. Registrar o actualizar estado en empresa_cliente
    INSERT INTO empresa_cliente (
        id_empresa, id_cliente, estado, observaciones, updated_by, updated_at
    ) VALUES (
        v_empresa, p_id_cliente, p_estado, p_observaciones, v_empleado, now()
    )
    ON CONFLICT (id_empresa, id_cliente)
    DO UPDATE SET
        estado = EXCLUDED.estado,
        observaciones = EXCLUDED.observaciones,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
    RETURNING estado INTO v_res_estado;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Estado del cliente actualizado correctamente para esta empresa.',
        'id_cliente', p_id_cliente,
        'id_empresa', v_empresa,
        'estado', v_res_estado,
        'observaciones', p_observaciones
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_clientes
-- Lista clientes recientes con su estado local en la empresa que ejecuta la consulta
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_clientes(UUID);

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
    ORDER BY c.created_at DESC
    LIMIT 100;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_cliente_completo
-- Guarda un cliente, sus billeteras y cuentas saltando RLS mediante validación de token
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_cliente_completo(
    p_token UUID,
    p_cliente JSON,
    p_billeteras JSON,
    p_cuentas JSON
) RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_id_cliente bigint;
    v_id_existente bigint;
    b JSON;
    c JSON;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Extraer el ID que viene del frontend (puede ser NULL si es nuevo)
    v_id_cliente := (p_cliente->>'id_cliente')::bigint;

    -- 2. Verificar si el documento ya existe
    SELECT id_cliente INTO v_id_existente 
    FROM clientes 
    WHERE tipo_documento = (p_cliente->>'tipo_documento')::tipo_documento_cliente
      AND numero_documento = p_cliente->>'numero_documento';

    -- Si existe un cliente con ese documento
    IF v_id_existente IS NOT NULL THEN
        -- Si estamos intentando crear uno nuevo (v_id_cliente es nulo)
        IF v_id_cliente IS NULL THEN
            RETURN json_build_object('exito', false, 'mensaje', 'El cliente con este documento ya existe.');
        -- Si estamos intentando actualizar, pero el documento pertenece a otro cliente
        ELSIF v_id_cliente != v_id_existente THEN
            RETURN json_build_object('exito', false, 'mensaje', 'El número de documento ingresado ya está registrado a otro cliente.');
        END IF;
    END IF;

    -- 3. Crear o Actualizar Cliente
    IF v_id_cliente IS NULL THEN
        -- Es un cliente nuevo: INSERT SIN el campo id_cliente para que se autogenere (identity)
        INSERT INTO clientes (
            tipo_cliente, tipo_documento, numero_documento, 
            nombres, apellidos, razon_social, nombre_comercial, digito_verificador, 
            direccion_fiscal, correo, telefono_fijo, created_by, updated_by
        ) VALUES (
            (p_cliente->>'tipo_cliente')::tipo_cliente_enum,
            (p_cliente->>'tipo_documento')::tipo_documento_cliente,
            p_cliente->>'numero_documento',
            p_cliente->>'nombres',
            p_cliente->>'apellidos',
            p_cliente->>'razon_social',
            p_cliente->>'nombre_comercial',
            p_cliente->>'digito_verificador',
            p_cliente->>'direccion_fiscal',
            p_cliente->>'correo',
            p_cliente->>'telefono_fijo',
            v_empleado, v_empleado
        ) RETURNING id_cliente INTO v_id_cliente;
    ELSE
        -- Ya existe: UPDATE
        UPDATE clientes SET
            tipo_documento = (p_cliente->>'tipo_documento')::tipo_documento_cliente,
            numero_documento = p_cliente->>'numero_documento',
            tipo_cliente = (p_cliente->>'tipo_cliente')::tipo_cliente_enum,
            nombres = p_cliente->>'nombres',
            apellidos = p_cliente->>'apellidos',
            razon_social = p_cliente->>'razon_social',
            nombre_comercial = p_cliente->>'nombre_comercial',
            digito_verificador = p_cliente->>'digito_verificador',
            direccion_fiscal = p_cliente->>'direccion_fiscal',
            correo = p_cliente->>'correo',
            telefono_fijo = p_cliente->>'telefono_fijo',
            updated_by = v_empleado
        WHERE id_cliente = v_id_cliente;
    END IF;

    -- 4. Billeteras
    IF p_billeteras IS NOT NULL THEN
        DELETE FROM billeteras_digitales
        WHERE id_cliente = v_id_cliente
        AND id_billetera_digital NOT IN (
            SELECT (el->>'id_billetera_digital')::bigint
            FROM json_array_elements(p_billeteras) el
            WHERE el->>'id_billetera_digital' IS NOT NULL
        );

        IF json_array_length(p_billeteras) > 0 THEN
            FOR b IN SELECT * FROM json_array_elements(p_billeteras)
            LOOP
                IF (b->>'id_billetera_digital') IS NULL THEN
                    INSERT INTO billeteras_digitales (
                        id_cliente, id_billetera, numero_telefono, created_by, updated_by
                    ) VALUES (
                        v_id_cliente,
                        (b->>'id_billetera')::bigint,
                        b->>'numero_telefono',
                        v_empleado, v_empleado
                    );
                ELSE
                    UPDATE billeteras_digitales SET
                        id_billetera = (b->>'id_billetera')::bigint,
                        numero_telefono = b->>'numero_telefono',
                        updated_by = v_empleado
                    WHERE id_billetera_digital = (b->>'id_billetera_digital')::bigint;
                END IF;
            END LOOP;
        END IF;
    END IF;

    -- 5. Cuentas Cliente
    IF p_cuentas IS NOT NULL THEN
        DELETE FROM cuentas_cliente
        WHERE id_cliente = v_id_cliente
        AND id_cuenta_cliente NOT IN (
            SELECT (el->>'id_cuenta_cliente')::bigint
            FROM json_array_elements(p_cuentas) el
            WHERE el->>'id_cuenta_cliente' IS NOT NULL
        );

        IF json_array_length(p_cuentas) > 0 THEN
            FOR c IN SELECT * FROM json_array_elements(p_cuentas)
            LOOP
                IF (c->>'id_cuenta_cliente') IS NULL THEN
                    INSERT INTO cuentas_cliente (
                        id_cliente, id_banco, numero_cuenta, created_by, updated_by
                    ) VALUES (
                        v_id_cliente,
                        (c->>'id_banco')::bigint,
                        c->>'numero_cuenta',
                        v_empleado, v_empleado
                    );
                ELSE
                    UPDATE cuentas_cliente SET
                        id_banco = (c->>'id_banco')::bigint,
                        numero_cuenta = c->>'numero_cuenta',
                        updated_by = v_empleado
                    WHERE id_cuenta_cliente = (c->>'id_cuenta_cliente')::bigint;
                END IF;
            END LOOP;
        END IF;
    END IF;

    -- 6. Si todo sale bien, devolver éxito con el ID (ahora en BIGINT)
    RETURN json_build_object('exito', true, 'id_cliente', v_id_cliente);

EXCEPTION WHEN OTHERS THEN
    -- Devolver un error amigable en caso de fallo
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- sp_listar_bancos
-- Lista los bancos saltando RLS mediante validación de token
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_bancos(p_token UUID)
RETURNS TABLE (
    id_banco bigint,
    nombre VARCHAR,
    abreviatura VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_banco, b.nombre, b.abreviatura, b.activo, b.logo_url
    FROM bancos b
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_bancos_activos
-- Lista los bancos activos saltando RLS mediante validación de token
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_bancos_activos(p_token UUID)
RETURNS TABLE (
    id_banco bigint,
    nombre VARCHAR,
    abreviatura VARCHAR,
    activo BOOLEAN,
    logo_url TEXT
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_banco, b.nombre, b.abreviatura, b.activo, b.logo_url
    FROM bancos b where b.activo = 'TRUE'
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- ============================================================================
-- sp_listar_billeteras
-- Lista las billeteras saltando RLS mediante validación de token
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
-- Lista las billeteras activas saltando RLS mediante validación de token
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
    FROM billeteras b where b.activo = 'TRUE'
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- ============================================================================
-- sp_guardar_banco
-- Crea o actualiza un banco (CRUD)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_banco(
    p_token UUID,
    p_id_banco bigint,
    p_nombre VARCHAR,
    p_abreviatura VARCHAR,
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

    IF p_id_banco IS NULL THEN
        -- Es un registro nuevo
        INSERT INTO bancos (nombre, abreviatura, activo, logo_url, created_by, updated_by)
        VALUES (p_nombre, p_abreviatura, p_activo, p_logo_url, v_empleado, v_empleado)
        RETURNING id_banco INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Banco creado correctamente', 'id_banco', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE bancos
        SET nombre = p_nombre,
            abreviatura = p_abreviatura,
            activo = p_activo,
            logo_url = p_logo_url,
            updated_by = v_empleado
        WHERE id_banco = p_id_banco;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Banco actualizado correctamente', 'id_banco', p_id_banco);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_billetera
-- Crea o actualiza una billetera (CRUD)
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
-- sp_listar_agentes_bancarios
-- Lista los agentes bancarios saltando RLS mediante validación de token
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_agentes_bancarios(p_token UUID)
RETURNS TABLE (
    id_agente bigint,
    nombre_agente VARCHAR,
    id_empresa bigint,
    empresa_razon_social VARCHAR,
    id_sucursal bigint,
    sucursal_nombre VARCHAR,
    id_banco bigint,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    banco_logo_url TEXT,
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
        a.id_agente, 
        a.nombre_agente,
        a.id_empresa, 
        e.razon_social AS empresa_razon_social,
        aas.id_sucursal, 
        s.nombre AS sucursal_nombre,
        a.id_banco, 
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        b.logo_url AS banco_logo_url,
        a.numero_cuenta, 
        a.activo
    FROM agentes_bancarios a
    JOIN empresas e ON a.id_empresa = e.id_empresa
    LEFT JOIN asignacion_agentes_sucursales aas ON a.id_agente = aas.id_agente AND aas.estado = 'ACTIVO'
    LEFT JOIN sucursales s ON aas.id_sucursal = s.id_sucursal
    JOIN bancos b ON a.id_banco = b.id_banco
    ORDER BY a.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_agente_bancario
-- Crea o actualiza un agente bancario (CRUD)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_agente_bancario(
    p_token UUID,
    p_id_agente bigint,
    p_nombre_agente VARCHAR,
    p_id_empresa bigint,
    p_id_banco bigint,
    p_numero_cuenta VARCHAR,
    p_activo BOOLEAN,
    v_sucursal bigint DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- 2. Insertar o actualizar agente
    IF p_id_agente IS NULL THEN
        INSERT INTO agentes_bancarios (
            nombre_agente, id_empresa, id_banco, numero_cuenta, activo, created_by, updated_by
        ) VALUES (
            p_nombre_agente, p_id_empresa, p_id_banco, p_numero_cuenta, p_activo, v_empleado, v_empleado
        ) RETURNING id_agente INTO p_id_agente;
    ELSE
        UPDATE agentes_bancarios
        SET nombre_agente = p_nombre_agente,
            id_empresa = p_id_empresa,
            id_banco = p_id_banco,
            numero_cuenta = p_numero_cuenta,
            activo = p_activo,
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_agente = p_id_agente;
    END IF;

    -- 3. Asignar sucursal (relación 1 a 1 para el agente)
    -- Desactivar cualquier sucursal que el agente tuviera asignada previamente
    UPDATE asignacion_agentes_sucursales
    SET estado = 'INACTIVO', updated_by = v_empleado
    WHERE id_agente = p_id_agente AND estado = 'ACTIVO';

    IF v_sucursal IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM asignacion_agentes_sucursales WHERE id_agente = p_id_agente AND id_sucursal = v_sucursal) THEN
            UPDATE asignacion_agentes_sucursales
            SET estado = 'ACTIVO', updated_by = v_empleado
            WHERE id_agente = p_id_agente AND id_sucursal = v_sucursal;
        ELSE
            INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by, updated_by)
            VALUES (p_id_agente, v_sucursal, 'ACTIVO', v_empleado, v_empleado);
        END IF;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Agente guardado correctamente', 'id_agente', p_id_agente);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_tipos_transaccion
-- Lista los tipos de transacción saltando RLS mediante validación de token
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_tipos_transaccion(p_token UUID)
RETURNS TABLE (
    id_tipo_transaccion bigint,
    nombre VARCHAR,
    modulo_aplica VARCHAR,
    naturaleza VARCHAR,
    impacto_saldo VARCHAR,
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
        t.activo
    FROM tipos_transaccion t
    ORDER BY t.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- ===================================================================
-- SP_LISTAR_TIPOS_TRANSACCION_POR_MODO_CUENTA
-- ==================================================================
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
-- sp_guardar_tipo_transaccion
-- Crea o actualiza un tipo de transacción (CRUD)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_tipo_transaccion(
    p_token UUID,
    p_id_tipo_transaccion bigint,
    p_nombre VARCHAR,
    p_modulo_aplica VARCHAR,
    p_naturaleza VARCHAR,
    p_impacto_saldo VARCHAR,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_id_nuevo bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    IF p_id_tipo_transaccion IS NULL THEN
        -- Es un registro nuevo
        INSERT INTO tipos_transaccion (
            nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by, updated_by
        ) VALUES (
            p_nombre, 
            p_modulo_aplica::modulo_transaccion, 
            p_naturaleza::naturaleza_movimiento, 
            p_impacto_saldo::tipo_impacto_saldo, 
            p_activo, 
            v_empleado, 
            v_empleado
        )
        RETURNING id_tipo_transaccion INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Tipo de transacción creado correctamente', 'id_tipo_transaccion', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE tipos_transaccion
        SET nombre = p_nombre,
            modulo_aplica = p_modulo_aplica::modulo_transaccion,
            naturaleza = p_naturaleza::naturaleza_movimiento,
            impacto_saldo = p_impacto_saldo::tipo_impacto_saldo,
            activo = p_activo,
            updated_by = v_empleado
        WHERE id_tipo_transaccion = p_id_tipo_transaccion;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Tipo de transacción actualizado correctamente', 'id_tipo_transaccion', p_id_tipo_transaccion);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- sp_listar_conceptos
-- Lista los conceptos de caja (activos e inactivos) saltando RLS
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_conceptos(p_token UUID)
RETURNS TABLE (
    id_concepto bigint,
    nombre VARCHAR,
    naturaleza VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        c.id_concepto, 
        c.nombre, 
        c.naturaleza::VARCHAR, 
        c.activo
    FROM conceptos c
    ORDER BY c.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_concepto
-- Crea o actualiza un concepto de caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_concepto(
    p_token UUID,
    p_id_concepto bigint,
    p_nombre VARCHAR,
    p_naturaleza VARCHAR,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_id_nuevo bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    IF p_id_concepto IS NULL THEN
        -- Es un registro nuevo
        INSERT INTO conceptos (
            nombre, naturaleza, activo
        ) VALUES (
            p_nombre, 
            p_naturaleza::naturaleza_movimiento, 
            p_activo
        )
        RETURNING id_concepto INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Concepto creado correctamente', 'id_concepto', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE conceptos
        SET nombre = p_nombre,
            naturaleza = p_naturaleza::naturaleza_movimiento,
            activo = p_activo,
            updated_at = now()
        WHERE id_concepto = p_id_concepto;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Concepto actualizado correctamente', 'id_concepto', p_id_concepto);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- 5) MÓDULO DE ASIGNACIONES (Agentes y Cuentas)
-- ============================================================================

-- ============================================================================
-- sp_listar_asignaciones_agentes_sucursal
-- Lista los agentes asignados a una sucursal específica
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_asignaciones_agentes_sucursal(
    p_token UUID,
    v_sucursal bigint
)
RETURNS TABLE (
    id_asignacion_agente bigint,
    id_agente bigint,
    nombre_agente VARCHAR,
    id_banco bigint,
    banco_nombre VARCHAR,
    numero_cuenta VARCHAR,
    estado VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        aas.id_asignacion_agente,
        a.id_agente,
        a.nombre_agente,
        b.id_banco,
        b.nombre AS banco_nombre,
        a.numero_cuenta,
        aas.estado::VARCHAR
    FROM asignacion_agentes_sucursales aas
    JOIN agentes_bancarios a ON aas.id_agente = a.id_agente
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE aas.id_sucursal = v_sucursal
      AND aas.estado = 'ACTIVO';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_asignaciones_agentes_sucursal
-- Asigna múltiples agentes a una sucursal (sincronización completa)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_asignaciones_agentes_sucursal(
    p_token UUID,
    v_sucursal bigint,
    p_agentes JSON -- Arreglo de objetos con al menos "id_agente"
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_agente JSON;
    v_id_agente bigint;
    v_ids_enviados bigint[] := '{}';
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- 2. Recorrer el JSON y guardar o actualizar
    IF p_agentes IS NOT NULL AND json_array_length(p_agentes) > 0 THEN
        FOR v_agente IN SELECT * FROM json_array_elements(p_agentes)
        LOOP
            v_id_agente := (v_agente->>'id_agente')::bigint;
            v_ids_enviados := array_append(v_ids_enviados, v_id_agente);
            
            -- Desactivar de cualquier otra sucursal para mantener exclusividad
            UPDATE asignacion_agentes_sucursales
            SET estado = 'INACTIVO', updated_by = v_empleado
            WHERE id_agente = v_id_agente AND id_sucursal != v_sucursal AND estado = 'ACTIVO';
            
            IF EXISTS (SELECT 1 FROM asignacion_agentes_sucursales WHERE id_agente = v_id_agente AND id_sucursal = v_sucursal) THEN
                UPDATE asignacion_agentes_sucursales
                SET estado = 'ACTIVO', updated_by = v_empleado
                WHERE id_agente = v_id_agente AND id_sucursal = v_sucursal;
            ELSE
                INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by, updated_by)
                VALUES (v_id_agente, v_sucursal, 'ACTIVO', v_empleado, v_empleado);
            END IF;
        END LOOP;
    END IF;

    -- 3. Desactivar los que no vinieron en la lista
    IF array_length(v_ids_enviados, 1) > 0 THEN
        UPDATE asignacion_agentes_sucursales
        SET estado = 'INACTIVO', updated_by = v_empleado
        WHERE id_sucursal = v_sucursal
          AND id_agente != ALL(v_ids_enviados);
    ELSE
        -- Si el arreglo viene vacío, se desactivan todos los de esa sucursal
        UPDATE asignacion_agentes_sucursales
        SET estado = 'INACTIVO', updated_by = v_empleado
        WHERE id_sucursal = v_sucursal;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Asignaciones guardadas correctamente');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
-- sp_verificar_telefono_billetera
-- Verifica unicidad del número de teléfono, excluyendo el ID del cliente actual
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_verificar_telefono_billetera(
    p_numero_telefono VARCHAR,
    p_id_cliente bigint DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_existe BOOLEAN;
BEGIN
    SELECT EXISTS(
        SELECT 1 
        FROM billeteras_digitales 
        WHERE numero_telefono = p_numero_telefono 
        AND (p_id_cliente IS NULL OR id_cliente != p_id_cliente)
    ) INTO v_existe;
    
    IF v_existe THEN
        RETURN json_build_object('existe', true, 'mensaje', 'El número de teléfono ya está registrado.');
    ELSE
        RETURN json_build_object('existe', false, 'mensaje', 'Número disponible.');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_verificar_cuenta_cliente
-- Verifica unicidad del número de cuenta, excluyendo el ID del cliente actual
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_verificar_cuenta_cliente(
    p_numero_cuenta VARCHAR,
    p_id_cliente bigint DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_existe BOOLEAN;
BEGIN
    SELECT EXISTS(
        SELECT 1 
        FROM cuentas_cliente 
        WHERE numero_cuenta = p_numero_cuenta 
        AND (p_id_cliente IS NULL OR id_cliente != p_id_cliente)
    ) INTO v_existe;
    
    IF v_existe THEN
        RETURN json_build_object('existe', true, 'mensaje', 'El número de cuenta ya está registrado.');
    ELSE
        RETURN json_build_object('existe', false, 'mensaje', 'Número disponible.');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
-- fn_listar_sucursales_crud
-- Lista todas las sucursales de la empresa
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_sucursales_crud(
    p_token UUID
)
RETURNS TABLE (
    id_sucursal bigint,
    codigo VARCHAR,
    nombre VARCHAR,
    direccion VARCHAR,
    telefono VARCHAR,
    activo BOOLEAN,
    creado_por VARCHAR,
    actualizado_por VARCHAR,
    theme_slug VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos rol de administrador/supervisor
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para ver el listado de sucursales';
    END IF;

    RETURN QUERY
    SELECT su.id_sucursal, su.codigo, su.nombre, su.direccion, su.telefono, su.activo,
           (c.codigo_empleado)::VARCHAR AS creado_por,
           (u.codigo_empleado)::VARCHAR AS actualizado_por,
           st.theme_slug::VARCHAR AS theme_slug
    FROM sucursales su
    LEFT JOIN empleados c on su.created_by = c.id_empleado
    LEFT JOIN empleados u on su.updated_by = u.id_empleado
    LEFT JOIN sucursal_thema st on st.sucursal_id = su.id_sucursal
    WHERE su.id_empresa = v_empresa
    ORDER BY su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_listar_sucursales_activas
-- Retorna las sucursales activas de la empresa para operaciones (ej. giros/remesas),
-- excluyendo opcionalmente la sucursal indicada o la de la sesión activa.
-- Accesible para todos los roles autenticados de la empresa (ADMIN, SUPERVISOR, CAJERO, OPERADOR).
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_sucursales_activas(
    p_token UUID,
    p_id_sucursal_excluir BIGINT DEFAULT NULL
)
RETURNS TABLE (
    id_sucursal BIGINT,
    nombre VARCHAR,
    direccion VARCHAR
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_sesion BIGINT;
    v_empresa BIGINT;
    v_excluir BIGINT;
BEGIN
    -- Validamos sesión del llamante obteniendo empleado y sucursal de sesión
    SELECT f.id_empleado, f.id_sucursal 
    INTO v_empleado, v_sucursal_sesion 
    FROM fn_validar_token(p_token) f;

    -- Obtenemos la empresa del empleado
    SELECT e.id_empresa 
    INTO v_empresa 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RAISE EXCEPTION 'Empleado no encontrado o inactivo.';
    END IF;

    -- Si no se envió p_id_sucursal_excluir, tomamos la sucursal de la sesión actual
    v_excluir := COALESCE(p_id_sucursal_excluir, v_sucursal_sesion);

    RETURN QUERY
    SELECT su.id_sucursal, su.nombre, su.direccion
    FROM sucursales su
    WHERE su.id_empresa = v_empresa
      AND su.activo = true
      AND (v_excluir IS NULL OR su.id_sucursal <> v_excluir)
    ORDER BY su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_sucursales_activas(UUID, BIGINT) TO anon;
GRANT EXECUTE ON FUNCTION fn_listar_sucursales_activas(UUID, BIGINT) TO authenticated;

-- ============================================================================
-- TR_ASIGNAR_SUCURSALES_POR_ROL
-- Asigna o remueve sucursales autom�ticamente al cambiar el rol
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_asignar_sucursales_por_rol()
RETURNS TRIGGER AS $$
BEGIN
    -- Si el rol cambia a ADMIN (o se crea como ADMIN)
    IF NEW.rol = 'ADMIN' THEN
        -- Asignar todas las sucursales activas al empleado (ignorando si ya las tiene)
        INSERT INTO empleado_sucursal (id_empleado, id_sucursal, activo)
        SELECT NEW.id_empleado, id_sucursal, true
        FROM sucursales
        WHERE activo = true
        ON CONFLICT (id_empleado, id_sucursal) DO NOTHING;
    
    -- Si el rol cambia a OPERADOR (y antes no lo era o es nuevo)
    ELSIF NEW.rol = 'OPERADOR' AND (TG_OP = 'INSERT' OR OLD.rol IS DISTINCT FROM 'OPERADOR') THEN
        -- Quitar todas las sucursales asignadas
        DELETE FROM empleado_sucursal 
        WHERE id_empleado = NEW.id_empleado;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_asignar_sucursales_por_rol ON empleados;
CREATE TRIGGER trg_asignar_sucursales_por_rol
    AFTER INSERT OR UPDATE OF rol
    ON empleados
    FOR EACH ROW
    EXECUTE FUNCTION fn_asignar_sucursales_por_rol();


-- ============================================================================
-- sp_obtener_ticket_config.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_ticket_config(
    p_token UUID,
    v_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_global JSON;
    v_branch JSON;
    v_merged JSON;
BEGIN
    -- Validar sesión y obtener empleado (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    -- Obtener la configuración global (id_sucursal IS NULL)
    SELECT row_to_json(t) INTO v_global
    FROM (
        SELECT * FROM configuracion_ticket WHERE id_sucursal IS NULL
    ) t;

    -- Obtener la configuración específica de la sucursal (si aplica)
    IF v_sucursal IS NOT NULL THEN
        SELECT row_to_json(t) INTO v_branch
        FROM (
            SELECT * FROM configuracion_ticket WHERE id_sucursal = v_sucursal
        ) t;
    END IF;

    -- Hacer el Merge en Base de Datos
    -- Prioridad: Sucursal -> Global
    SELECT json_build_object(
        'logo_1_url', COALESCE(v_global->>'logo_1_url', ''),
        'logo_2_url', COALESCE(v_global->>'logo_2_url', ''),
        'empresa_nombre', COALESCE(v_branch->>'empresa_nombre', v_global->>'empresa_nombre', ''),
        'empresa_mensaje', COALESCE(v_branch->>'empresa_mensaje', v_global->>'empresa_mensaje', ''),
        'agencia_info', COALESCE(v_branch->>'agencia_info', v_global->>'agencia_info', ''),
        'msj_sec_7', COALESCE(v_branch->>'msj_sec_7', v_global->>'msj_sec_7', ''),
        'msj_sec_8', COALESCE(v_branch->>'msj_sec_8', v_global->>'msj_sec_8', '')
    ) INTO v_merged;

    -- Retornamos los 3 objetos para que React dibuje el formulario y el PDF
    RETURN json_build_object(
        'globalData', v_global,
        'branchData', v_branch,
        'result', v_merged
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- sp_guardar_ticket_config.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_ticket_config(
    p_token UUID,
    v_sucursal BIGINT,
    p_logo_1_url VARCHAR,
    p_logo_2_url VARCHAR,
    p_empresa_nombre VARCHAR,
    p_empresa_mensaje VARCHAR,
    p_agencia_info TEXT,
    p_msj_sec_7 VARCHAR,
    p_msj_sec_8 VARCHAR
) RETURNS VOID AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_id bigint;
BEGIN
    -- Validar sesión (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    -- Buscar si ya existe la configuración (Upsert logic)
    IF v_sucursal IS NULL THEN
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_sucursal IS NULL;
    ELSE
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_sucursal = v_sucursal;
    END IF;

    IF v_id IS NOT NULL THEN
        UPDATE configuracion_ticket SET
            logo_1_url = COALESCE(p_logo_1_url, logo_1_url),
            logo_2_url = COALESCE(p_logo_2_url, logo_2_url),
            empresa_nombre = p_empresa_nombre,
            empresa_mensaje = p_empresa_mensaje,
            agencia_info = p_agencia_info,
            msj_sec_7 = p_msj_sec_7,
            msj_sec_8 = p_msj_sec_8,
            updated_at = NOW()
        WHERE id = v_id;
    ELSE
        INSERT INTO configuracion_ticket (
            id_sucursal, logo_1_url, logo_2_url, 
            empresa_nombre, empresa_mensaje, agencia_info, 
            msj_sec_7, msj_sec_8
        ) VALUES (
            v_sucursal, p_logo_1_url, p_logo_2_url, 
            p_empresa_nombre, p_empresa_mensaje, p_agencia_info, 
            p_msj_sec_7, p_msj_sec_8
        );
    END IF;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- MÓDULO: Cuentas Empresa
-- ============================================================================

-- 1. Listar Cuentas Empresa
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
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1.1 Listar Cuentas Empresa por Banco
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

-- 1.1.1 Listar Cuentas Empresa por Banco con Saldo Actual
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

-- 1.2 Listar Cuentas Empresa por Empleado (Filtra por asignación para operadores o todas para administradores)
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

-- Función para obtener el último saldo del Agente Bancario
CREATE OR REPLACE FUNCTION fn_obtener_ultimo_saldo_agente(p_token UUID, p_id_agente BIGINT)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_sucursal_auth BIGINT;
    v_saldo NUMERIC(12,2);
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado_auth, v_sucursal_auth FROM fn_validar_token(p_token) f;

    -- Buscamos el saldo final del turno más reciente de este agente
    SELECT saldo_final INTO v_saldo
    FROM turnos_agente
    WHERE id_agente = p_id_agente
    ORDER BY fecha_apertura DESC
    LIMIT 1;

    -- Si es la primera vez que se abre (no hay turno previo), COALESCE retorna 0.00
    RETURN COALESCE(v_saldo, 0.00);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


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
-- Stored Procedure: Aperturar Turno de Agente Bancario
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_aperturar_turno_agente(
    p_token UUID,
    p_id_agente BIGINT,
    p_saldo_inicial NUMERIC(12,2)
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_estado_turno VARCHAR;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Validar que no tenga turno abierto para este agente
    SELECT estado INTO v_estado_turno 
    FROM turnos_agente 
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA' 
    LIMIT 1;

    IF FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este Agente Bancario ya tiene un turno abierto.');
    END IF;

    -- Aperturar turno
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by)
    VALUES (p_id_agente, v_empleado, p_saldo_inicial, 'ABIERTA', v_empleado);

    RETURN json_build_object('exito', true, 'mensaje', 'Turno de agente aperturado.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;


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

-- Script autoejecutable para asegurar la columna "estado" si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name='movimientos_caja' AND column_name='estado') THEN
        ALTER TABLE movimientos_caja ADD COLUMN estado estado_transaccion NOT NULL DEFAULT 'ACTIVO';
    END IF;
END $$;

-- ============================================================================
-- MÓDULO DE FACTURACIÓN Y TICKETS: CRUD TIPO COMPROBANTE
-- ============================================================================

-- Listar Tipos de Comprobante (opcionalmente filtrado por empresa)
CREATE OR REPLACE FUNCTION sp_obtener_tipos_comprobante(
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_resultado JSON;
BEGIN
    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT id_tipo_comprobante, id_empresa, nombre, es_fiscal, genera_correlativo, activo 
        FROM tipo_comprobante 
        WHERE activo = true
          AND (p_id_empresa IS NULL OR id_empresa = p_id_empresa)
        ORDER BY id_tipo_comprobante
    ) t;
    
    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_tipos_comprobante(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_tipos_comprobante(BIGINT) TO anon;

-- Asegurar tipos de comprobante base (Recepción, Entrega y Control Interno Entrega) para todas las empresas
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id_empresa FROM empresas LOOP
        INSERT INTO tipo_comprobante (id_empresa, nombre, es_fiscal, genera_correlativo, activo)
        VALUES (r.id_empresa, 'Ticket Recepcion', false, true, true)
        ON CONFLICT (id_empresa, nombre) DO NOTHING;

        INSERT INTO tipo_comprobante (id_empresa, nombre, es_fiscal, genera_correlativo, activo)
        VALUES (r.id_empresa, 'Ticket Entrega', false, true, true)
        ON CONFLICT (id_empresa, nombre) DO NOTHING;

        INSERT INTO tipo_comprobante (id_empresa, nombre, es_fiscal, genera_correlativo, activo)
        VALUES (r.id_empresa, 'Ticket Control Interno Entrega', false, true, true)
        ON CONFLICT (id_empresa, nombre) DO NOTHING;
    END LOOP;
END $$;

-- ============================================================================
-- MÓDULO DE FACTURACIÓN Y TICKETS: CRUD CONFIGURACION TICKET
-- ============================================================================

-- Asegurar columna visibilidad_secciones si no existe
ALTER TABLE configuracion_ticket ADD COLUMN IF NOT EXISTS visibilidad_secciones JSONB NULL DEFAULT '{"mostrar_logo": true, "mostrar_empresa_nombre": true, "mostrar_mensaje_empresa": true, "mostrar_agencia_info": true, "mostrar_msj_sec_7": true, "mostrar_msj_sec_8": true, "mostrar_firma_huella": true, "mostrar_auditoria": true}'::jsonb;

-- Guardar/Actualizar Configuración de Ticket (UPSERT)
CREATE OR REPLACE FUNCTION sp_guardar_configuracion_ticket(
    p_token UUID,
    p_id_empresa BIGINT,
    p_id_sucursal BIGINT, -- NULL si es global
    p_id_tipo_comprobante BIGINT,
    p_logo_1_url TEXT,
    p_empresa_nombre TEXT,
    p_empresa_mensaje TEXT,
    p_agencia_info TEXT,
    p_msj_sec_7 TEXT,
    p_msj_sec_8 TEXT,
    p_visibilidad_secciones JSONB DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_id_config BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Upsert lógico manejando el null en sucursal con COALESCE
    INSERT INTO configuracion_ticket (
        id_empresa, id_sucursal, id_tipo_comprobante, 
        logo_1_url, empresa_nombre, empresa_mensaje, 
        agencia_info, msj_sec_7, msj_sec_8, visibilidad_secciones
    ) 
    VALUES (
        p_id_empresa, p_id_sucursal, p_id_tipo_comprobante,
        p_logo_1_url, p_empresa_nombre, p_empresa_mensaje,
        p_agencia_info, p_msj_sec_7, p_msj_sec_8, p_visibilidad_secciones
    )
    ON CONFLICT (id_empresa, COALESCE(id_sucursal, 0), id_tipo_comprobante)
    DO UPDATE SET 
        logo_1_url = EXCLUDED.logo_1_url,
        empresa_nombre = EXCLUDED.empresa_nombre,
        empresa_mensaje = EXCLUDED.empresa_mensaje,
        agencia_info = EXCLUDED.agencia_info,
        msj_sec_7 = EXCLUDED.msj_sec_7,
        msj_sec_8 = EXCLUDED.msj_sec_8,
        visibilidad_secciones = COALESCE(EXCLUDED.visibilidad_secciones, configuracion_ticket.visibilidad_secciones),
        updated_at = NOW()
    RETURNING id INTO v_id_config;

    RETURN json_build_object('exito', true, 'mensaje', 'Configuración de ticket guardada con éxito.', 'id_config', v_id_config);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon;

-- Obtener la Configuración del Ticket (Global y Sucursal para edición)
CREATE OR REPLACE FUNCTION sp_obtener_configuracion_ticket(
    p_token UUID DEFAULT NULL,
    p_id_empresa BIGINT DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL, -- NULL o 0 si se consulta solo la global
    p_id_tipo_comprobante BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_empresa_nombre TEXT;
    v_empresa_direccion TEXT;
    v_empresa_telefono TEXT;
    v_sucursal_efectiva BIGINT;
    v_global JSON;
    v_branch JSON;
BEGIN
    -- 1. Validar autenticación si se envía token
    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_token 
            FROM fn_validar_token(p_token) f;

            -- Obtener empresa del empleado autenticado como fallback principal
            SELECT e.id_empresa INTO v_empresa 
            FROM empleados e 
            WHERE e.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            -- Si el token expiró o falló pero se envió p_id_empresa explícito, no frenar la lectura del template
            IF p_id_empresa IS NULL THEN
                RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
            END IF;
        END;
    END IF;

    -- Resolver empresa efectiva si se envió explícitamente p_id_empresa
    IF p_id_empresa IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM empresas WHERE id_empresa = p_id_empresa) THEN
            v_empresa := p_id_empresa;
        ELSIF EXISTS (SELECT 1 FROM sucursales WHERE id_sucursal = p_id_empresa) THEN
            SELECT s.id_empresa INTO v_empresa FROM sucursales s WHERE s.id_sucursal = p_id_empresa;
            IF p_id_sucursal IS NULL THEN
                v_sucursal_efectiva := p_id_empresa;
            END IF;
        END IF;
    END IF;

    -- Si no se pudo determinar la empresa
    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empresa no identificada.');
    END IF;

    -- Resolver sucursal efectiva (descartando 0 o nulos)
    IF v_sucursal_efectiva IS NULL AND p_id_sucursal IS NOT NULL AND p_id_sucursal != 0 THEN
        v_sucursal_efectiva := p_id_sucursal;
    END IF;

    -- Obtener datos base de la empresa para fallback de nombre
    SELECT razon_social, direccion, telefono 
    INTO v_empresa_nombre, v_empresa_direccion, v_empresa_telefono
    FROM empresas 
    WHERE id_empresa = v_empresa;

    -- 2. Obtener la configuración Global (id_sucursal IS NULL o id_sucursal = 0)
    -- Si p_id_tipo_comprobante viene definido, se filtra ESTRICTAMENTE por ese tipo de comprobante.
    -- Si p_id_tipo_comprobante es NULL, se toma la configuración global disponible más reciente.
    IF p_id_tipo_comprobante IS NOT NULL THEN
        SELECT row_to_json(c) INTO v_global
        FROM configuracion_ticket c
        WHERE c.id_empresa = v_empresa 
          AND (c.id_sucursal IS NULL OR c.id_sucursal = 0)
          AND c.id_tipo_comprobante = p_id_tipo_comprobante
        ORDER BY c.id DESC
        LIMIT 1;
    ELSE
        SELECT row_to_json(c) INTO v_global
        FROM configuracion_ticket c
        WHERE c.id_empresa = v_empresa 
          AND (c.id_sucursal IS NULL OR c.id_sucursal = 0)
        ORDER BY c.id DESC
        LIMIT 1;

        -- Fallback solo si p_id_tipo_comprobante era NULL y no había global
        IF v_global IS NULL THEN
            SELECT row_to_json(c) INTO v_global
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa
            ORDER BY c.id DESC
            LIMIT 1;
        END IF;
    END IF;

    -- 3. Si se solicitó una sucursal específica, obtener la configuración de dicha sucursal
    IF v_sucursal_efectiva IS NOT NULL AND v_sucursal_efectiva != 0 THEN
        IF p_id_tipo_comprobante IS NOT NULL THEN
            SELECT row_to_json(c) INTO v_branch
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa 
              AND c.id_sucursal = v_sucursal_efectiva 
              AND c.id_tipo_comprobante = p_id_tipo_comprobante
            ORDER BY c.id DESC
            LIMIT 1;
        ELSE
            SELECT row_to_json(c) INTO v_branch
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa 
              AND c.id_sucursal = v_sucursal_efectiva 
            ORDER BY c.id DESC
            LIMIT 1;
        END IF;
    END IF;

    -- 4. Si v_global no existe aún para este comprobante específico, proporcionar un template base de empresa
    IF v_global IS NULL AND p_id_tipo_comprobante IS NOT NULL THEN
        -- Si existe logo en alguna otra plantilla global de la misma empresa, reutilizarlo para comodidad
        v_global := json_build_object(
            'id', NULL,
            'id_empresa', v_empresa,
            'id_sucursal', NULL,
            'id_tipo_comprobante', p_id_tipo_comprobante,
            'logo_1_url', (SELECT logo_1_url FROM configuracion_ticket WHERE id_empresa = v_empresa AND logo_1_url IS NOT NULL ORDER BY id DESC LIMIT 1),
            'empresa_nombre', COALESCE(v_empresa_nombre, ''),
            'empresa_mensaje', '',
            'agencia_info', COALESCE('Dir: ' || NULLIF(v_empresa_direccion, '') || E'\n' || 'Telf: ' || NULLIF(v_empresa_telefono, ''), ''),
            'msj_sec_7', '',
            'msj_sec_8', '',
            'visibilidad_secciones', '{"mostrar_logo": true, "mostrar_empresa_nombre": true, "mostrar_mensaje_empresa": true, "mostrar_agencia_info": true, "mostrar_msj_sec_7": true, "mostrar_msj_sec_8": true, "mostrar_firma_huella": true, "mostrar_auditoria": true}'::jsonb
        );
    END IF;

    RETURN json_build_object(
        'exito', true,
        'globalData', COALESCE(v_global, '{}'::json),
        'branchData', COALESCE(v_branch, '{}'::json)
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- MÓDULO DE FACTURACIÓN: ADMINISTRACIÓN DE TIPOS DE COMPROBANTE Y NUMERACIÓN
-- ============================================================================

-- 1. Listar Tipos de Comprobante (Filtrado por Empresa)
CREATE OR REPLACE FUNCTION sp_listar_tipos_comprobante(
    p_token UUID,
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_id_empresa BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa_sesion FROM empleados e WHERE e.id_empleado = v_empleado;

    v_id_empresa := COALESCE(p_id_empresa, v_empresa_sesion);

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT 
            tc.id_tipo_comprobante,
            tc.id_empresa,
            tc.nombre,
            tc.es_fiscal,
            tc.genera_correlativo,
            tc.activo,
            tc.created_at,
            tc.updated_at,
            (
                SELECT COUNT(*)::INT 
                FROM numeracion_comprobantes nc 
                WHERE nc.id_tipo_comprobante = tc.id_tipo_comprobante
            ) AS total_series
        FROM tipo_comprobante tc
        WHERE (v_id_empresa IS NULL OR tc.id_empresa = v_id_empresa)
        ORDER BY tc.id_tipo_comprobante ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Guardar o Actualizar Tipo de Comprobante
CREATE OR REPLACE FUNCTION sp_guardar_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_empresa BIGINT,
    p_nombre VARCHAR,
    p_es_fiscal BOOLEAN,
    p_genera_correlativo BOOLEAN,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_id_empresa BIGINT;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa_sesion FROM empleados e WHERE e.id_empleado = v_empleado;

    v_id_empresa := COALESCE(p_id_empresa, v_empresa_sesion);
    IF v_id_empresa IS NULL THEN
        RAISE EXCEPTION 'Debe especificar una empresa válida.';
    END IF;

    IF TRIM(COALESCE(p_nombre, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del tipo de comprobante no puede estar vacío.';
    END IF;

    IF p_id_tipo_comprobante IS NULL OR p_id_tipo_comprobante = 0 THEN
        INSERT INTO tipo_comprobante (
            id_empresa,
            nombre,
            es_fiscal,
            genera_correlativo,
            activo
        ) VALUES (
            v_id_empresa,
            TRIM(p_nombre),
            COALESCE(p_es_fiscal, false),
            COALESCE(p_genera_correlativo, false),
            COALESCE(p_activo, true)
        )
        RETURNING id_tipo_comprobante INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Tipo de comprobante registrado con éxito.',
            'id_tipo_comprobante', v_id_nuevo
        );
    ELSE
        UPDATE tipo_comprobante
        SET nombre = TRIM(p_nombre),
            es_fiscal = COALESCE(p_es_fiscal, false),
            genera_correlativo = COALESCE(p_genera_correlativo, false),
            activo = COALESCE(p_activo, true),
            updated_at = NOW()
        WHERE id_tipo_comprobante = p_id_tipo_comprobante;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Tipo de comprobante actualizado con éxito.',
            'id_tipo_comprobante', p_id_tipo_comprobante
        );
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Cambiar Estado (Activar/Desactivar) de Tipo de Comprobante
CREATE OR REPLACE FUNCTION sp_cambiar_estado_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    UPDATE tipo_comprobante
    SET activo = p_activo,
        updated_at = NOW()
    WHERE id_tipo_comprobante = p_id_tipo_comprobante;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', CASE WHEN p_activo THEN 'Tipo de comprobante activado correctamente.' ELSE 'Tipo de comprobante desactivado correctamente.' END
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Listar Numeraciones y Series de Comprobantes
CREATE OR REPLACE FUNCTION sp_listar_numeracion_comprobantes(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT 
            nc.id_numeracion,
            nc.id_empresa,
            nc.id_sucursal,
            s.nombre AS sucursal_nombre,
            s.codigo AS sucursal_codigo,
            nc.id_tipo_comprobante,
            nc.serie,
            nc.correlativo_actual,
            nc.created_at,
            nc.updated_at
        FROM numeracion_comprobantes nc
        JOIN sucursales s ON nc.id_sucursal = s.id_sucursal
        WHERE nc.id_tipo_comprobante = p_id_tipo_comprobante
          AND (p_id_sucursal IS NULL OR nc.id_sucursal = p_id_sucursal)
        ORDER BY s.nombre ASC, nc.serie ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Guardar o Actualizar Numeración/Serie
CREATE OR REPLACE FUNCTION sp_guardar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT,
    p_id_empresa BIGINT,
    p_id_sucursal BIGINT,
    p_id_tipo_comprobante BIGINT,
    p_serie VARCHAR,
    p_correlativo_actual INT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_serie_clean VARCHAR;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    v_serie_clean := UPPER(TRIM(p_serie));

    IF LENGTH(v_serie_clean) = 0 THEN
        RAISE EXCEPTION 'La serie no puede estar vacía.';
    END IF;

    IF p_id_numeracion IS NULL OR p_id_numeracion = 0 THEN
        INSERT INTO numeracion_comprobantes (
            id_empresa,
            id_sucursal,
            id_tipo_comprobante,
            serie,
            correlativo_actual,
            created_by
        ) VALUES (
            p_id_empresa,
            p_id_sucursal,
            p_id_tipo_comprobante,
            v_serie_clean,
            COALESCE(p_correlativo_actual, 0),
            v_empleado
        )
        RETURNING id_numeracion INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Serie registrada con éxito.',
            'id_numeracion', v_id_nuevo
        );
    ELSE
        UPDATE numeracion_comprobantes
        SET id_sucursal = p_id_sucursal,
            serie = v_serie_clean,
            correlativo_actual = COALESCE(p_correlativo_actual, 0),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = p_id_numeracion;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Serie actualizada con éxito.',
            'id_numeracion', p_id_numeracion
        );
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Eliminar Serie si no tiene comprobantes emitidos
CREATE OR REPLACE FUNCTION sp_eliminar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_tipo BIGINT;
    v_serie VARCHAR;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT id_tipo_comprobante, serie INTO v_tipo, v_serie
    FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion;

    IF v_serie IS NULL THEN
        RAISE EXCEPTION 'La serie indicada no existe.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM comprobantes c 
        WHERE c.id_tipo_comprobante = v_tipo AND c.serie = v_serie
    ) THEN
        RAISE EXCEPTION 'No se puede eliminar la serie % porque ya cuenta con comprobantes emitidos en el sistema.', v_serie;
    END IF;

    DELETE FROM numeracion_comprobantes WHERE id_numeracion = p_id_numeracion;

    RETURN json_build_object('exito', true, 'mensaje', 'Serie eliminada con éxito.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

