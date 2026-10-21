-- ============================================================================
-- SCRIPT DE MIGRACIÓN: Soporte de logotipos para Bancos
-- Catálogo Maestro de Bancos con Logotipos e inicialización de Presets
-- ============================================================================

-- 1. Agregar columna logo_url a la tabla bancos si no existe
ALTER TABLE bancos ADD COLUMN IF NOT EXISTS logo_url text;

-- 2. Eliminar funciones anteriores para permitir cambio en la firma de retorno
DROP FUNCTION IF EXISTS sp_listar_bancos(UUID);
DROP FUNCTION IF EXISTS sp_listar_bancos_activos(UUID);
DROP FUNCTION IF EXISTS sp_guardar_banco(UUID, BIGINT, VARCHAR, VARCHAR, BOOLEAN);
DROP FUNCTION IF EXISTS sp_guardar_banco(UUID, BIGINT, VARCHAR, VARCHAR, BOOLEAN, TEXT);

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
