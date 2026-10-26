-- ============================================================================
-- crud_clientes.sql
-- Módulo: Gestión de Clientes, Cuentas y Billeteras Digitales
-- Códigos de Módulo: MOD-02
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_buscar_cliente (Fuente: migracion_billeteras_logo.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_buscar_clientes_por_nombre (Fuente: migracion_billeteras_logo.sql)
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
-- sp_buscar_cliente_completo (Fuente: migracion_billeteras_logo.sql)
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

-- ============================================================================
-- fn_crear_cliente_rapido (Fuente: funciones_remesas.sql)
-- ============================================================================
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
-- sp_guardar_cliente_completo (Fuente: funciones_remesas.sql)
-- ============================================================================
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
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_cliente = v_id_cliente;
    END IF;

    -- 4. Billeteras: Registrar las billeteras nuevas sin eliminar las preexistentes (NO DELETE)
    IF p_billeteras IS NOT NULL AND json_array_length(p_billeteras) > 0 THEN
        FOR b IN SELECT * FROM json_array_elements(p_billeteras)
        LOOP
            IF (b->>'id_billetera_digital') IS NULL THEN
                -- Solo insertar si no existe ya para este cliente y este número
                IF NOT EXISTS (
                    SELECT 1 FROM billeteras_digitales
                    WHERE id_cliente = v_id_cliente
                      AND numero_telefono = b->>'numero_telefono'
                ) THEN
                    INSERT INTO billeteras_digitales (
                        id_cliente, id_billetera, numero_telefono, created_by, updated_by
                    ) VALUES (
                        v_id_cliente,
                        (b->>'id_billetera')::bigint,
                        b->>'numero_telefono',
                        v_empleado, v_empleado
                    );
                END IF;
            ELSE
                UPDATE billeteras_digitales SET
                    id_billetera = (b->>'id_billetera')::bigint,
                    numero_telefono = b->>'numero_telefono',
                    updated_by = v_empleado,
                    updated_at = now()
                WHERE id_billetera_digital = (b->>'id_billetera_digital')::bigint;
            END IF;
        END LOOP;
    END IF;

    -- 5. Cuentas Cliente: Registrar las cuentas nuevas sin eliminar las preexistentes (NO DELETE)
    IF p_cuentas IS NOT NULL AND json_array_length(p_cuentas) > 0 THEN
        FOR c IN SELECT * FROM json_array_elements(p_cuentas)
        LOOP
            IF (c->>'id_cuenta_cliente') IS NULL THEN
                -- Solo insertar si no existe ya para este cliente y este número de cuenta
                IF NOT EXISTS (
                    SELECT 1 FROM cuentas_cliente
                    WHERE id_cliente = v_id_cliente
                      AND numero_cuenta = c->>'numero_cuenta'
                ) THEN
                    INSERT INTO cuentas_cliente (
                        id_cliente, id_banco, numero_cuenta, created_by, updated_by
                    ) VALUES (
                        v_id_cliente,
                        (c->>'id_banco')::bigint,
                        c->>'numero_cuenta',
                        v_empleado, v_empleado
                    );
                END IF;
            ELSE
                UPDATE cuentas_cliente SET
                    id_banco = (c->>'id_banco')::bigint,
                    numero_cuenta = c->>'numero_cuenta',
                    updated_by = v_empleado,
                    updated_at = now()
                WHERE id_cuenta_cliente = (c->>'id_cuenta_cliente')::bigint;
            END IF;
        END LOOP;
    END IF;

    -- 6. Si todo sale bien, devolver éxito con el ID (ahora en BIGINT)
    RETURN json_build_object('exito', true, 'id_cliente', v_id_cliente);

EXCEPTION WHEN OTHERS THEN
    -- Devolver un error amigable en caso de fallo
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_cambiar_estado_cliente_empresa (Fuente: fase2_clientes_maestros_admision.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 2. Procedimiento para cambiar estado / admisión de un cliente en la empresa activa
-- ----------------------------------------------------------------------------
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
-- sp_listar_clientes (Fuente: migracion_billeteras_logo.sql)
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

-- ============================================================================
-- sp_verificar_cuenta_cliente (Fuente: funciones_remesas.sql)
-- ============================================================================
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
-- sp_verificar_telefono_billetera (Fuente: funciones_remesas.sql)
-- ============================================================================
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
-- sp_editar_datos_basicos_cliente
-- Actualiza únicamente los datos básicos (dígito, nombres, apellidos o razón social)
-- de un cliente existente con auditoría de empleado vía token.
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_editar_datos_basicos_cliente(
    p_token UUID,
    p_id_cliente BIGINT,
    p_digito_verificador VARCHAR(1) DEFAULT NULL,
    p_nombres VARCHAR(100) DEFAULT NULL,
    p_apellidos VARCHAR(100) DEFAULT NULL,
    p_razon_social VARCHAR(200) DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_tipo_cliente tipo_cliente_enum;
    v_tipo_documento tipo_documento_cliente;
BEGIN
    SET search_path = public, extensions;

    -- 1. Validar sesión
    IF p_token IS NOT NULL THEN
        SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    END IF;

    -- 2. Verificar existencia del cliente
    SELECT tipo_cliente, tipo_documento INTO v_tipo_cliente, v_tipo_documento
    FROM clientes
    WHERE id_cliente = p_id_cliente;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Cliente no encontrado.');
    END IF;

    -- 3. Actualizar datos básicos según tipo de cliente
    IF v_tipo_cliente = 'JURIDICA' OR v_tipo_documento = 'RUC' THEN
        UPDATE clientes SET
            digito_verificador = p_digito_verificador,
            razon_social = COALESCE(NULLIF(TRIM(p_razon_social), ''), NULLIF(TRIM(p_nombres), ''), razon_social),
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_cliente = p_id_cliente;
    ELSE
        -- Persona Natural
        IF p_nombres IS NULL OR TRIM(p_nombres) = '' THEN
            RETURN json_build_object('exito', false, 'mensaje', 'El nombre es obligatorio.');
        END IF;

        UPDATE clientes SET
            digito_verificador = p_digito_verificador,
            nombres = TRIM(p_nombres),
            apellidos = TRIM(p_apellidos),
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_cliente = p_id_cliente;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Datos básicos del cliente actualizados exitosamente.',
        'id_cliente', p_id_cliente
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

