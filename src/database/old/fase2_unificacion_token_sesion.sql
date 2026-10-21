-- ============================================================================
-- FASE 2: Unificación del Contexto de Empresa en sesiones y fn_validar_token
-- Reglas de Negocio: RN-LOG-02, RN-NAT-05 (Single Source of Truth en sesiones.id_empresa)
-- ============================================================================

-- 1. Saneamiento de datos históricos: asegurar que toda sesión tenga id_empresa
UPDATE sesiones s
SET id_empresa = e.id_empresa
FROM empleados e
WHERE s.id_empleado = e.id_empleado AND s.id_empresa IS NULL;

-- 2. Asegurar que id_empresa sea NOT NULL en la tabla sesiones
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'sesiones' 
          AND column_name = 'id_empresa' 
          AND is_nullable = 'YES'
    ) THEN
        ALTER TABLE sesiones ALTER COLUMN id_empresa SET NOT NULL;
    END IF;
END $$;

-- 3. Actualización de fn_validar_token con id_empresa
-- Retorna el cuarteto de contexto: (id_empleado, id_sucursal, id_sesion, id_empresa)
-- Directamente extraído de la sesión activa autenticada.
DROP FUNCTION IF EXISTS fn_validar_token(uuid);

CREATE OR REPLACE FUNCTION fn_validar_token(p_token uuid)
RETURNS TABLE (
    id_empleado bigint,
    id_sucursal bigint,
    id_sesion   bigint,
    id_empresa  bigint
) AS $$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_sesion   bigint;
    v_empresa  bigint;
BEGIN
    SELECT s.id_empleado, s.id_sucursal, s.id_sesion, s.id_empresa
    INTO v_empleado, v_sucursal, v_sesion, v_empresa
    FROM sesiones s
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token invalido o sesion cerrada. Vuelva a iniciar sesion.';
    END IF;

    RETURN QUERY 
    SELECT v_empleado, v_sucursal, v_sesion, v_empresa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_validar_token IS 'Función guardia de sesión: valida el token activo y retorna el contexto completo (id_empleado, id_sucursal, id_sesion, id_empresa).';

-- 4. Función utilitaria ligera para obtener exclusivamente la empresa activa de la sesión
CREATE OR REPLACE FUNCTION fn_empresa_sesion(p_token uuid)
RETURNS bigint AS $$
DECLARE
    v_empresa bigint;
BEGIN
    SELECT s.id_empresa INTO v_empresa
    FROM sesiones s
    WHERE s.token = p_token AND s.activa = true;

    IF v_empresa IS NULL THEN
        RAISE EXCEPTION 'Token invalido o sesion cerrada. Vuelva a iniciar sesion.';
    END IF;

    RETURN v_empresa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_empresa_sesion IS 'Retorna de forma directa el id_empresa vinculado al token de sesión activo.';

-- 5. Otorgar permisos a anon y authenticated y recargar esquema PostgREST
GRANT EXECUTE ON FUNCTION fn_validar_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_empresa_sesion(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
