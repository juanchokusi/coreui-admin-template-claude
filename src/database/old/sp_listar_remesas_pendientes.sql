CREATE OR REPLACE FUNCTION sp_listar_remesas_pendientes(
    p_token UUID,
    p_id_sucursal bigint DEFAULT NULL,
    p_id_empresa bigint DEFAULT NULL
) RETURNS TABLE (
    id_remesa bigint,
    id_remitente bigint,
    id_beneficiario bigint,
    id_sucursal_origen bigint,
    id_sucursal_destino bigint,
    id_cuenta_cliente bigint,
    id_billetera_digital bigint,
    codigo_remesa VARCHAR,
    hora VARCHAR,
    remitente_nombre VARCHAR,
    remitente_dni VARCHAR,
    beneficiario_nombre VARCHAR,
    beneficiario_dni VARCHAR,
    origen VARCHAR,
    destino VARCHAR,
    monto NUMERIC(12,2),
    comision NUMERIC(12,2),
    registrado_por VARCHAR,
    estado VARCHAR,
    modo_entrega VARCHAR,
    numero_cuenta VARCHAR,
    abreviatura_banco VARCHAR,
    numero_billetera VARCHAR,
    nombre_billetera VARCHAR,
    observacion VARCHAR,
    moneda VARCHAR,
    fecha_creacion TIMESTAMP,
    fecha_entrega TIMESTAMP,
    nro_operacion VARCHAR,
    entregado_por VARCHAR,
    sucursal_entrega VARCHAR,
    datos_pago_edicion VARCHAR,
    voucher_url VARCHAR,
    voucher_created_by VARCHAR,
    voucher_created_at TIMESTAMP,
    fracciones JSON
) AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
BEGIN
    -- Validar sesión y obtener empleado y sucursal
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;
    
    RETURN QUERY
    SELECT 
        r.id_remesa,
        r.id_remitente,
        r.id_beneficiario,
        r.id_sucursal_origen,
        r.id_sucursal_destino,
        r.id_cuenta_cliente,
        r.id_billetera_digital,
        r.codigo_remesa::VARCHAR,
        to_char(r.fecha_creacion, 'HH24:MI')::VARCHAR AS hora,
        (c_rem.nombres || ' ' || c_rem.apellidos)::VARCHAR AS remitente_nombre,
        c_rem.numero_documento::VARCHAR AS remitente_dni,
        (c_ben.nombres || ' ' || c_ben.apellidos)::VARCHAR AS beneficiario_nombre,
        c_ben.numero_documento::VARCHAR AS beneficiario_dni,
        s_ori.nombre::VARCHAR AS origen,
        s_des.nombre::VARCHAR AS destino,
        r.monto,
        r.comision,
        (emp_reg.nombres || ' ' || emp_reg.apellidos)::VARCHAR AS registrado_por,
        r.estado::VARCHAR AS estado,
        r.modo_entrega::VARCHAR AS modo_entrega,
        COALESCE(cc.numero_cuenta, '-')::VARCHAR AS numero_cuenta,
        COALESCE(b.abreviatura, '-')::VARCHAR AS abreviatura_banco,
        COALESCE(bd.numero_telefono, '-')::VARCHAR AS numero_billetera,
        COALESCE(bi.nombre, '-')::VARCHAR AS nombre_billetera,
        COALESCE(r.observacion, 'Ninguna')::VARCHAR AS observacion,
        r.moneda::VARCHAR AS moneda,
        r.fecha_creacion AS fecha_creacion,
        r.fecha_entrega AS fecha_entrega,
        r.nro_operacion::VARCHAR AS nro_operacion,
        (emp_ent.nombres || ' ' || emp_ent.apellidos)::VARCHAR AS entregado_por,
        s_ent.nombre::VARCHAR AS sucursal_entrega,
        r.datos_pago_edicion::VARCHAR AS datos_pago_edicion,
        (SELECT v.imagen_url FROM vouchers v WHERE v.id_remesa = r.id_remesa AND v.estado = 'ACTIVO' ORDER BY v.created_at DESC LIMIT 1)::VARCHAR AS voucher_url,
        (SELECT (emp.nombres || ' ' || emp.apellidos) FROM vouchers v LEFT JOIN empleados emp ON v.created_by = emp.id_empleado WHERE v.id_remesa = r.id_remesa AND v.estado = 'ACTIVO' ORDER BY v.created_at DESC LIMIT 1)::VARCHAR AS voucher_created_by,
        (SELECT v.created_at FROM vouchers v WHERE v.id_remesa = r.id_remesa AND v.estado = 'ACTIVO' ORDER BY v.created_at DESC LIMIT 1)::TIMESTAMP AS voucher_created_at,
        (SELECT COALESCE(json_agg(json_build_object('id_fraccion', rf.id_fraccion, 'numero_parte', rf.numero_parte, 'monto', rf.monto, 'estado', rf.estado)), '[]'::json) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa) AS fracciones
    FROM remesas r
    JOIN clientes c_rem ON r.id_remitente = c_rem.id_cliente
    JOIN clientes c_ben ON r.id_beneficiario = c_ben.id_cliente
    JOIN sucursales s_ori ON r.id_sucursal_origen = s_ori.id_sucursal
    JOIN sucursales s_des ON r.id_sucursal_destino = s_des.id_sucursal
    JOIN empleados emp_reg ON r.creado_por = emp_reg.id_empleado
    LEFT JOIN empleados emp_ent ON r.entregado_por = emp_ent.id_empleado
    LEFT JOIN sucursales s_ent ON r.id_sucursal_entrega = s_ent.id_sucursal
    LEFT JOIN cuentas_cliente cc ON r.id_cuenta_cliente = cc.id_cuenta_cliente
    LEFT JOIN bancos b ON cc.id_banco = b.id_banco
    LEFT JOIN billeteras_digitales bd ON r.id_billetera_digital = bd.id_billetera_digital
    LEFT JOIN billeteras bi ON bd.id_billetera = bi.id_billetera
    WHERE (
        r.estado IN ('REGISTRADA', 'COBRADA_PARCIALMENTE')
        OR (
            r.estado = 'COBRADA'
            AND (r.fecha_entrega AT TIME ZONE 'America/Lima')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date
        )
    )
      AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_destino = p_id_sucursal OR r.id_sucursal_entrega = p_id_sucursal OR r.id_sucursal_destino = 0)
      AND (p_id_empresa IS NULL OR r.id_empresa = p_id_empresa)
    ORDER BY COALESCE(r.fecha_entrega, r.fecha_creacion) DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;
