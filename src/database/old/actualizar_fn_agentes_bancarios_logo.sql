-- ============================================================================
-- SCRIPT DE MIGRACIÓN: Soporte de logotipo de banco en Agentes Bancarios
-- Actualiza sp_listar_agentes_bancarios para retornar banco_logo_url
-- ============================================================================

-- 1. Eliminar función previa para permitir el cambio en la firma de retorno (RETURNS TABLE)
DROP FUNCTION IF EXISTS sp_listar_agentes_bancarios(UUID);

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

GRANT EXECUTE ON FUNCTION sp_listar_agentes_bancarios(UUID) TO anon, authenticated;
