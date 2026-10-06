-- ============================================================================
-- Función para registrar una remesa (INSERT)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_remesa(
    p_token UUID,
    p_id_remitente bigint,
    p_id_beneficiario bigint,
    p_id_sucursal_origen bigint,
    p_id_sucursal_destino bigint,
    p_monto NUMERIC,
    p_comision NUMERIC,
    p_modo_entrega VARCHAR,
    p_id_cuenta_cliente bigint DEFAULT NULL,
    p_id_billetera_digital bigint DEFAULT NULL,
    p_observacion VARCHAR DEFAULT NULL,
    p_moneda VARCHAR DEFAULT 'PEN'
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_empresa  bigint;
    v_id_remesa bigint;
    v_codigo_remesa VARCHAR;
BEGIN
    -- Validamos sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Insertamos el registro
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, moneda, modo_entrega, 
        id_cuenta_cliente, id_billetera_digital, 
        observacion, creado_por
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, p_moneda, p_modo_entrega::modo_entrega_remesa, 
        p_id_cuenta_cliente, p_id_billetera_digital, 
        p_observacion, v_empleado
    )
    RETURNING id_remesa, codigo_remesa INTO v_id_remesa, v_codigo_remesa;

    RETURN json_build_object('id_remesa', v_id_remesa, 'codigo_remesa', v_codigo_remesa);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para anular una remesa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_anular_remesa(
    p_token UUID,
    p_id_remesa bigint,
    p_motivo VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_estado_actual estado_remesa;
BEGIN
    -- Validamos sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Obtenemos el estado actual
    SELECT estado INTO v_estado_actual FROM remesas WHERE id_remesa = p_id_remesa;

    IF v_estado_actual = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra anulada.');
    END IF;

    IF v_estado_actual = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se puede anular una remesa que ya fue cobrada.');
    END IF;

    -- Actualizamos la remesa
    UPDATE remesas 
    SET estado = 'ANULADA',
        observacion = CASE 
            WHEN observacion IS NULL OR observacion = '' OR observacion = 'Ninguna' THEN 'Motivo de anulación: ' || p_motivo
            ELSE observacion || ' | Motivo de anulación: ' || p_motivo
        END
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object('exito', true, 'mensaje', 'Remesa anulada correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_remesas_dia.sql
-- Función para listar remesas del día por sucursal de origen o destino
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_remesas_dia(
    p_token UUID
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
    WHERE DATE(r.fecha_creacion) = CURRENT_DATE
      AND (r.id_sucursal_origen = v_sucursal OR r.id_sucursal_destino = v_sucursal)
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_generar_codigo_remesa
-- Genera un código único tipo LLL-NNNNNN (ej. ABX-123456) sin usar I, O, 0
-- ============================================================================
create or replace function fn_generar_codigo_remesa()
returns varchar(10) as $$
declare
    letras text := 'ABCDEFGHJKMNPQRSTVWXYZ';
    numeros text := '23456789';
    codigo_letras text := '';
    codigo_numeros text := '';
    i integer;
begin
    -- 3 letras aleatorias
    for i in 1..3 loop
        codigo_letras := codigo_letras || substr(letras, trunc(random() * length(letras))::integer + 1, 1);
    end loop;
    
    -- 6 números aleatorios
    for i in 1..6 loop
        codigo_numeros := codigo_numeros || substr(numeros, trunc(random() * length(numeros))::integer + 1, 1);
    end loop;
    
    return codigo_letras || '-' || codigo_numeros;
end;
$$ language plpgsql;

CREATE OR REPLACE FUNCTION fn_set_codigo_remesa()
RETURNS trigger AS $$
DECLARE
    nuevo_codigo varchar(10);
    codigo_existe boolean;
BEGIN
    IF NEW.codigo_remesa IS NULL THEN
        LOOP
            -- 1. Generamos un código
            nuevo_codigo := fn_generar_codigo_remesa();
            
            -- 2. Verificamos si ese código ya existe en la tabla remesas
            SELECT EXISTS (
                SELECT 1 FROM remesas WHERE codigo_remesa = nuevo_codigo
            ) INTO codigo_existe;
            
            -- 3. Si no existe, lo asignamos y salimos del bucle
            IF NOT codigo_existe THEN
                NEW.codigo_remesa := nuevo_codigo;
                EXIT;
            END IF;
            
            -- Si existe, el bucle vuelve a empezar y genera uno nuevo automáticamente
        END LOOP;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- sp_registrar_voucher_remesa.sql
-- Registra un nuevo voucher para una remesa, desactivando los anteriores.
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_registrar_voucher_remesa(
    p_token UUID,
    p_id_remesa bigint,
    p_imagen_url VARCHAR
) RETURNS json AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar token y obtener ID del empleado
    SELECT id_empleado INTO v_empleado
    FROM fn_validar_token(p_token);

    -- Marcar vouchers anteriores de la misma remesa como inactivos
    UPDATE vouchers
    SET estado = 'ANULADO',
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_remesa = p_id_remesa
      AND estado = 'ACTIVO';

    -- Insertar el nuevo voucher
    INSERT INTO vouchers (
        id_remesa,
        imagen_url,
        created_by,
        updated_by
    ) VALUES (
        p_id_remesa,
        p_imagen_url,
        v_empleado,
        v_empleado
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Voucher registrado exitosamente'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_actualizar_remesa
-- Actualiza los datos de una remesa si se encuentra en estado REGISTRADA
-- y guarda un registro de los cambios en formato JSON.
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_actualizar_remesa(
    p_token UUID,
    p_id_remesa bigint,
    p_id_remitente bigint,
    p_id_beneficiario bigint,
    v_sucursal_destino bigint,
    p_monto numeric(12,2),
    p_comision numeric(12,2),
    p_modo_entrega modo_entrega_remesa,
    p_id_cuenta_cliente bigint,
    p_id_billetera_digital bigint,
    p_observacion varchar,
    p_datos_pago_edicion text
) RETURNS json AS $$
DECLARE
    v_empleado bigint;
    v_estado estado_remesa;
BEGIN
    -- Validar token y obtener ID del empleado
    SELECT id_empleado INTO v_empleado
    FROM fn_validar_token(p_token);

    -- Verificar que la remesa existe y su estado
    SELECT estado INTO v_estado
    FROM remesas
    WHERE id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;

    IF v_estado != 'REGISTRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sólo se pueden editar remesas en estado REGISTRADA.');
    END IF;

    -- Actualizar la remesa
    UPDATE remesas
    SET
        id_remitente = p_id_remitente,
        id_beneficiario = p_id_beneficiario,
        id_sucursal_destino = v_sucursal_destino,
        monto = p_monto,
        comision = p_comision,
        modo_entrega = p_modo_entrega,
        id_cuenta_cliente = p_id_cuenta_cliente,
        id_billetera_digital = p_id_billetera_digital,
        observacion = p_observacion,
        datos_pago_edicion = p_datos_pago_edicion,
        updated_at = NOW()
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Remesa actualizada correctamente.'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
            ) AS usuario,
            (SELECT COALESCE(json_agg(json_build_object('id_fraccion', rf.id_fraccion, 'numero_parte', rf.numero_parte, 'monto', rf.monto, 'estado', rf.estado)), '[]'::json) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa) AS fracciones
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

-- ============================================================================
-- Funciones para Fraccionamiento de Remesas
-- ============================================================================

-- Registrar remesa con fracciones
CREATE OR REPLACE FUNCTION sp_registrar_remesa_fraccionada(
    p_token UUID,
    p_id_remitente BIGINT,
    p_id_beneficiario BIGINT,
    p_id_sucursal_origen BIGINT,
    p_id_sucursal_destino BIGINT,
    p_monto NUMERIC,
    p_comision NUMERIC,
    p_moneda VARCHAR,
    p_modo_entrega VARCHAR,
    p_observacion VARCHAR,
    p_id_cuenta_cliente BIGINT,
    p_id_billetera_digital BIGINT,

    p_fracciones JSONB -- Array de objetos: [{"numero_parte": 1, "monto": 2000}]

) RETURNS JSON AS $$
DECLARE
    v_id_remesa BIGINT;
    v_codigo_remesa VARCHAR(10);
    v_fraccion JSONB;
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
BEGIN
    -- Validar sesión
    IF p_token IS NOT NULL THEN
        SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
        FROM fn_validar_token(p_token) f;
        SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    END IF;

    -- 1. Crear la remesa
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, moneda, modo_entrega, observacion, 
        id_cuenta_cliente, id_billetera_digital, creado_por
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, p_moneda, p_modo_entrega::modo_entrega_remesa, p_observacion, 
        p_id_cuenta_cliente, p_id_billetera_digital, v_empleado
    ) RETURNING id_remesa, codigo_remesa INTO v_id_remesa, v_codigo_remesa;

    -- 2. Insertar fracciones
    IF jsonb_array_length(p_fracciones) > 0 THEN
        FOR v_fraccion IN SELECT * FROM jsonb_array_elements(p_fracciones)
        LOOP
            IF (v_fraccion->>'monto')::NUMERIC > 2000 THEN
                RAISE EXCEPTION 'El monto de una fracción no puede superar S/ 2000.00';
            END IF;

            INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado)
            VALUES (
                v_id_remesa, 
                (v_fraccion->>'numero_parte')::INTEGER, 
                (v_fraccion->>'monto')::NUMERIC, 
                'PENDIENTE'
            );
        END LOOP;
    ELSE
        -- Si no envían fracciones pero el monto es <= 2000, crear una sola
        INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado)
        VALUES (v_id_remesa, 1, p_monto, 'PENDIENTE');
    END IF;

    RETURN json_build_object('id_remesa', v_id_remesa, 'codigo_remesa', v_codigo_remesa);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Pagar una fracción específica
CREATE OR REPLACE FUNCTION sp_pagar_fraccion_remesa(
    p_id_remesa BIGINT,
    p_id_fraccion BIGINT,
    p_token UUID,
    p_id_caja BIGINT


) RETURNS VOID AS $$
DECLARE
    v_monto_fraccion NUMERIC;
    v_estado_fraccion VARCHAR;
    v_pendientes INTEGER;
    v_id_movimiento_caja BIGINT;
    v_tipo_transaccion BIGINT;
    v_remesa RECORD;
    v_empleado BIGINT;
    v_sucursal BIGINT;
BEGIN
    -- Validar sesión
    IF p_token IS NOT NULL THEN
        SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
        FROM fn_validar_token(p_token) f;
    END IF;

    -- 1. Validar fracción
    SELECT monto, estado::VARCHAR INTO v_monto_fraccion, v_estado_fraccion
    FROM remesas_fracciones 
    WHERE id_fraccion = p_id_fraccion AND id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Fracción no encontrada.';
    END IF;

    IF v_estado_fraccion = 'PAGADA' THEN
        RAISE EXCEPTION 'Esta fracción ya ha sido pagada.';
    END IF;

    -- Datos de la remesa principal
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    
    IF v_remesa.estado = 'ANULADA' THEN
        RAISE EXCEPTION 'La remesa ha sido anulada, no se puede cobrar.';
    END IF;

    -- 2. Registrar el movimiento de caja (Salida)
    -- Asumiendo que el ID del tipo_transaccion para PAGO_REMESA existe. 
    SELECT id_tipo_transaccion INTO v_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%PAGO REMESA%' LIMIT 1;
    
    IF v_tipo_transaccion IS NULL THEN
        RAISE EXCEPTION 'No se encontró el tipo de transacción para PAGO REMESA.';
    END IF;

    INSERT INTO movimientos_caja (
        id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by
    ) VALUES (
        p_id_caja, v_tipo_transaccion, 'EGRESO', 'EFECTIVO', v_monto_fraccion, 
        'PAGO_FRACCION_REMESA', 
        'Pago de fracción ' || p_id_fraccion || ' de la remesa ' || v_remesa.codigo_remesa,
        (SELECT CONCAT(nombres, ' ', apellidos) FROM empleados WHERE id_empleado = v_empleado),
        v_empleado
    ) RETURNING id_movimiento_caja INTO v_id_movimiento_caja;

    -- 3. Actualizar la fracción
    UPDATE remesas_fracciones
    SET estado = 'PAGADA', id_movimiento_caja_pago = v_id_movimiento_caja, fecha_pago = NOW(), updated_at = NOW()
    WHERE id_fraccion = p_id_fraccion;

    -- 4. Evaluar estado de la remesa madre
    SELECT COUNT(*) INTO v_pendientes 
    FROM remesas_fracciones 
    WHERE id_remesa = p_id_remesa AND estado = 'PENDIENTE';

    IF v_pendientes > 0 THEN
        UPDATE remesas 
        SET estado = 'COBRADA_PARCIALMENTE', id_sucursal_entrega = v_sucursal, entregado_por = v_empleado, updated_at = NOW()
        WHERE id_remesa = p_id_remesa;
    ELSE
        UPDATE remesas 
        SET estado = 'COBRADA', id_sucursal_entrega = v_sucursal, entregado_por = v_empleado, fecha_entrega = NOW(), updated_at = NOW()
        WHERE id_remesa = p_id_remesa;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para listar remesas por filtros (fechas, sucursal, empresa)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_remesas_filtros(
    p_token UUID,
    p_fecha_inicio DATE DEFAULT NULL,
    p_fecha_fin DATE DEFAULT NULL,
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
    WHERE (p_fecha_inicio IS NULL OR DATE(r.fecha_creacion) >= p_fecha_inicio)
      AND (p_fecha_fin IS NULL OR DATE(r.fecha_creacion) <= p_fecha_fin)
      AND (p_id_sucursal IS NULL OR r.id_sucursal_origen = p_id_sucursal OR r.id_sucursal_destino = p_id_sucursal)
      AND (p_id_empresa IS NULL OR r.id_empresa = p_id_empresa)
      AND (p_id_sucursal IS NOT NULL OR (r.id_sucursal_origen = v_sucursal OR r.id_sucursal_destino = v_sucursal))
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para listar remesas pendientes por sucursal de origen o destino
-- ============================================================================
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
    WHERE (r.estado = 'REGISTRADA' OR r.estado = 'COBRADA_PARCIALMENTE')
      AND (p_id_sucursal IS NULL OR r.id_sucursal_destino = p_id_sucursal OR r.id_sucursal_destino = 0)
      AND (p_id_empresa IS NULL OR r.id_empresa = p_id_empresa)
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;
