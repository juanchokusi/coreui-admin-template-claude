-- ============================================================================
-- sp_obtener_datos_ticket_remesa.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_datos_ticket_remesa(
    p_token UUID,
    p_id_remesa BIGINT
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_result JSON;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT row_to_json(t) INTO v_result
    FROM (
        SELECT 
            r.id_remesa,
            r.codigo_remesa,
            r.fecha_creacion AS created_at,
            r.monto,
            r.comision,
            r.moneda,
            r.id_sucursal_origen,
            cc.numero_cuenta,
            bd.numero_telefono AS numero_billetera,
            json_build_object(
                'nombres', rem.nombres,
                'apellidos', rem.apellidos,
                'numero_documento', rem.numero_documento
            ) AS remitente,
            json_build_object(
                'nombres', ben.nombres,
                'apellidos', ben.apellidos,
                'numero_documento', ben.numero_documento
            ) AS beneficiario,
            json_build_object(
                'nombre', sd.nombre
            ) AS sucursal_destino,
            json_build_object(
                'nombres', COALESCE(e.nombres, ''),
                'apellidos', COALESCE(e.apellidos, '')
            ) AS usuario
        FROM remesas r
        JOIN clientes rem ON r.id_remitente = rem.id_cliente
        JOIN clientes ben ON r.id_beneficiario = ben.id_cliente
        JOIN sucursales sd ON r.id_sucursal_destino = sd.id_sucursal
        LEFT JOIN empleados e ON r.creado_por = e.id_empleado
        LEFT JOIN cuentas_cliente cc ON r.id_cuenta_cliente = cc.id_cuenta_cliente
        LEFT JOIN billeteras_digitales bd ON r.id_billetera_digital = bd.id_billetera_digital
        WHERE r.id_remesa = p_id_remesa
    ) t;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Remesa no encontrada.';
    END IF;

    RETURN v_result;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;
