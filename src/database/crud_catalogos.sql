-- ============================================================================
-- crud_catalogos.sql
-- Módulo: Catálogos Maestros Financieros (Bancos, Billeteras, Tipos Transacción y Conceptos)
-- Códigos de Módulo: MOD-14
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_listar_bancos (Fuente: migracion_bancos_logo.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_bancos
-- Lista todos los bancos incluyendo su logotipo
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_bancos(p_token UUID)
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
    FROM bancos b
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_bancos_activos (Fuente: migracion_bancos_logo.sql)
-- ============================================================================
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
    FROM bancos b 
    WHERE b.activo = true
    ORDER BY b.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_banco (Fuente: migracion_bancos_logo.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_banco
-- Crea o actualiza un banco (CRUD) incluyendo su logotipo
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
-- sp_listar_billeteras (Fuente: migracion_billeteras_logo.sql)
-- ============================================================================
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
-- sp_listar_billeteras_activas (Fuente: migracion_billeteras_logo.sql)
-- ============================================================================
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
-- sp_guardar_billetera (Fuente: migracion_billeteras_logo.sql)
-- ============================================================================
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
-- sp_listar_tipos_transaccion (Fuente: funciones_remesas.sql)
-- ============================================================================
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
-- sp_guardar_tipo_transaccion (Fuente: funciones_remesas.sql)
-- ============================================================================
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
-- sp_listar_conceptos (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_conceptos
-- Lista los conceptos de caja para el panel de administración
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_conceptos(UUID);

CREATE OR REPLACE FUNCTION sp_listar_conceptos(p_token UUID)
RETURNS TABLE (
    id_concepto bigint,
    nombre VARCHAR,
    naturaleza VARCHAR,
    activo BOOLEAN,
    visible BOOLEAN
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
        c.activo,
        c.visible
    FROM conceptos c
    ORDER BY c.naturaleza, c.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_concepto (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_concepto
-- Crea o actualiza un concepto de caja
-- ============================================================================
DROP FUNCTION IF EXISTS sp_guardar_concepto(UUID, bigint, VARCHAR, VARCHAR, BOOLEAN);
DROP FUNCTION IF EXISTS sp_guardar_concepto(UUID, bigint, VARCHAR, VARCHAR, BOOLEAN, BOOLEAN);

CREATE OR REPLACE FUNCTION sp_guardar_concepto(
    p_token UUID,
    p_id_concepto bigint,
    p_nombre VARCHAR,
    p_naturaleza VARCHAR,
    p_activo BOOLEAN,
    p_visible BOOLEAN DEFAULT true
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
            nombre, naturaleza, activo, visible
        ) VALUES (
            p_nombre, 
            p_naturaleza::naturaleza_movimiento, 
            COALESCE(p_activo, true),
            COALESCE(p_visible, true)
        )
        RETURNING id_concepto INTO v_id_nuevo;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Concepto creado correctamente', 'id_concepto', v_id_nuevo);
    ELSE
        -- Es una actualización
        UPDATE conceptos
        SET nombre = p_nombre,
            naturaleza = p_naturaleza::naturaleza_movimiento,
            activo = COALESCE(p_activo, activo),
            visible = COALESCE(p_visible, visible),
            updated_at = now()
        WHERE id_concepto = p_id_concepto;
        
        RETURN json_build_object('exito', true, 'mensaje', 'Concepto actualizado correctamente', 'id_concepto', p_id_concepto);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_cambiar_visibilidad_concepto
-- Alterna de forma directa el estado de visibilidad en ventanilla de un concepto
-- ============================================================================
DROP FUNCTION IF EXISTS sp_cambiar_visibilidad_concepto(UUID, bigint, BOOLEAN);

CREATE OR REPLACE FUNCTION sp_cambiar_visibilidad_concepto(
    p_token UUID,
    p_id_concepto bigint,
    p_visible BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_existe boolean;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT EXISTS(SELECT 1 FROM conceptos WHERE id_concepto = p_id_concepto) INTO v_existe;
    IF NOT v_existe THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El concepto especificado no existe.');
    END IF;

    UPDATE conceptos
    SET visible = p_visible,
        updated_at = now()
    WHERE id_concepto = p_id_concepto;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', CASE WHEN p_visible THEN 'Concepto visible en ventanilla' ELSE 'Concepto ocultado en ventanilla' END,
        'id_concepto', p_id_concepto,
        'visible', p_visible
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
