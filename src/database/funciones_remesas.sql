-- ============================================================================
-- sp_echema_remesas_v2.sql
-- Procedimientos almacenados para el sistema de remesas
-- ============================================================================

-- Función para buscar clientes por DNI/Documento, Teléfono (Billetera) o Número de Cuenta
CREATE OR REPLACE FUNCTION sp_buscar_cliente(p_termino VARCHAR, p_tipo_busqueda VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON
) AS $$
DECLARE
    v_id_cliente bigint;
BEGIN
    -- 1. Identificar el cliente según el criterio de búsqueda para aprovechar índices
    IF p_tipo_busqueda = 'DNI' THEN
        SELECT c.id_cliente INTO v_id_cliente
        FROM clientes c
        WHERE c.numero_documento = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'TELEFONO' THEN
        SELECT bd.id_cliente INTO v_id_cliente
        FROM billeteras_digitales bd
        WHERE bd.numero_telefono = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'CUENTA' THEN
        SELECT cc.id_cliente INTO v_id_cliente
        FROM cuentas_cliente cc
        WHERE cc.numero_cuenta = p_termino
        LIMIT 1;
    END IF;

    -- 2. Si encontramos el cliente, retornamos su información estructurada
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
                    json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)
                ), '[]'::json)
                FROM billeteras_digitales bd 
                JOIN billeteras b ON bd.id_billetera = b.id_billetera
                WHERE bd.id_cliente = c.id_cliente
            ) AS billeteras
        FROM clientes c
        WHERE c.id_cliente = v_id_cliente;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para buscar clientes por Nombres y Apellidos
-- Retorna múltiples resultados
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_buscar_clientes_por_nombre(p_nombres VARCHAR, p_apellidos VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON
) AS $$
BEGIN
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
                json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)
            ), '[]'::json)
            FROM billeteras_digitales bd 
            JOIN billeteras b ON bd.id_billetera = b.id_billetera
            WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras
    FROM clientes c
    WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
      AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para buscar clientes COMPLETA (Para el Admin de Clientes)
-- Retorna todos los campos y permite buscar por múltiples tipos de datos
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_buscar_cliente_completo(p_termino VARCHAR, p_tipo_busqueda VARCHAR, p_nombres VARCHAR DEFAULT '', p_apellidos VARCHAR DEFAULT '', p_token UUID DEFAULT NULL)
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
    billeteras JSON
) AS $$
BEGIN
    IF p_tipo_busqueda = 'NOMBRES_APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
        WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
          AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
    ELSIF p_tipo_busqueda IN ('DNI', 'RUC', 'DOCUMENTO') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
        WHERE c.numero_documento = p_termino;
    ELSIF p_tipo_busqueda IN ('TELEFONO', 'BILLETERA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
        JOIN billeteras_digitales bd_sub ON bd_sub.id_cliente = c.id_cliente
        WHERE bd_sub.numero_telefono = p_termino;
    ELSIF p_tipo_busqueda IN ('CUENTA', 'NRO_CUENTA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
        JOIN cuentas_cliente cc_sub ON cc_sub.id_cliente = c.id_cliente
        WHERE cc_sub.numero_cuenta = p_termino;
    ELSIF p_tipo_busqueda = 'NOMBRES' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
        WHERE c.nombres ILIKE '%' || REPLACE(p_termino, ' ', '%') || '%';
    ELSIF p_tipo_busqueda = 'APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras
        FROM clientes c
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
-- sp_listar_clientes
-- Lista todos los clientes con sus billeteras y cuentas en formato JSON (Ignora RLS temporalmente para lectura)
-- ============================================================================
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
    cuentas json
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión antes de permitir la consulta
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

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
                'nombre_billetera', b.nombre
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
        ) AS cuentas
    FROM clientes c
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
    SELECT b.id_banco, b.nombre, b.abreviatura, b.activo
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
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_banco, b.nombre, b.abreviatura, b.activo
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
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_billetera, b.nombre, b.activo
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
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT b.id_billetera, b.nombre, b.activo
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
    p_activo BOOLEAN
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
        INSERT INTO bancos (nombre, abreviatura, activo, created_by, updated_by)
        VALUES (p_nombre, p_abreviatura, p_activo, v_empleado, v_empleado)
        RETURNING id_banco INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Banco creado correctamente', 'id_banco', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE bancos
        SET nombre = p_nombre,
            abreviatura = p_abreviatura,
            activo = p_activo,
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
    p_activo BOOLEAN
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
        INSERT INTO billeteras (nombre, activo, created_by, updated_by)
        VALUES (p_nombre, p_activo, v_empleado, v_empleado)
        RETURNING id_billetera INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Billetera creada correctamente', 'id_billetera', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE billeteras
        SET nombre = p_nombre,
            activo = p_activo,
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

