-- ============================================================================
-- sp_echema_remesas_v2.sql
-- Procedimientos almacenados para el sistema de remesas
-- ============================================================================

-- Función para buscar clientes por DNI/Documento, Teléfono (Billetera) o Número de Cuenta
CREATE OR REPLACE FUNCTION sp_buscar_cliente(p_termino VARCHAR, p_tipo_busqueda VARCHAR)
RETURNS TABLE (
    id_cliente UUID,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    telefono VARCHAR,
    cuentas JSON,
    billeteras JSON
) AS $$
BEGIN
    RETURN QUERY
    WITH cliente_encontrado AS (
        -- Encontramos al cliente dependiendo del tipo de búsqueda elegido
        SELECT c.id_cliente
        FROM clientes c
        LEFT JOIN cuentas_cliente cc ON c.id_cliente = cc.id_cliente
        LEFT JOIN billeteras_digitales bd ON c.id_cliente = bd.id_cliente
        WHERE 
            (p_tipo_busqueda = 'DNI' AND c.numero_documento = p_termino)
            OR (p_tipo_busqueda = 'TELEFONO' AND bd.numero_telefono = p_termino)
            OR (p_tipo_busqueda = 'CUENTA' AND cc.numero_cuenta = p_termino)
        LIMIT 1
    )
    SELECT 
        c.id_cliente, 
        c.tipo_documento, 
        c.numero_documento, 
        c.nombres, 
        c.apellidos, 
        c.telefono,
        (
            SELECT COALESCE(json_agg(
                json_build_object('id_cuenta', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco)
            ), '[]'::json)
            FROM cuentas_cliente cc WHERE cc.id_cliente = c.id_cliente
        ) AS cuentas,
        (
            SELECT COALESCE(json_agg(
                json_build_object('id_billetera', bd.id_billetera, 'numero_telefono', bd.numero_telefono, 'id_banco', bd.id_banco)
            ), '[]'::json)
            FROM billeteras_digitales bd WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras
    FROM clientes c
    INNER JOIN cliente_encontrado ce ON c.id_cliente = ce.id_cliente;
END;
$$ LANGUAGE plpgsql;
