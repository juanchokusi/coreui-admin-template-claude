-- ============================================================================
-- FASE 4: Blindaje Transaccional Multi-Empresa (Remesas, Cuentas y Agentes)
-- Reglas de Negocio: RN-NAT-04 (Remesas Intra-Empresa), RN-NAT-05, RN-LOG-02
-- Garantiza que toda operación tome la empresa desde fn_validar_token y bloquee
-- cualquier cruce de datos entre diferentes razones sociales.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Limpieza previa y dinámica de sobrecargas ambiguas en PostgreSQL
-- Elimina cualquier sobrecarga anterior de las funciones de este módulo
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT p.proname, pg_get_function_identity_arguments(p.oid) as args
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' 
          AND p.proname IN (
              'sp_guardar_remesa',
              'sp_registrar_remesa_fraccionada',
              'sp_anular_remesa',
              'sp_pagar_remesa_efectivo',
              'sp_pagar_remesa_asociado',
              'sp_listar_remesas_pendientes',
              'sp_listar_remesas_filtros',
              'sp_registrar_movimiento_cuenta_empresa'
          )
    ) LOOP
        EXECUTE 'DROP FUNCTION public.' || quote_ident(r.proname) || '(' || r.args || ') CASCADE;';
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 1. SP_GUARDAR_REMESA (Validación Intra-Empresa RN-NAT-04 y Admisión Local)
-- Compatible con remesasService.js
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_guardar_remesa(
    p_token UUID,
    p_id_remitente bigint,
    p_id_beneficiario bigint,
    p_id_sucursal_origen bigint,
    p_id_sucursal_destino bigint,
    p_monto NUMERIC(12,2),
    p_comision NUMERIC(12,2) DEFAULT 0.00,
    p_modo_entrega VARCHAR DEFAULT 'EFECTIVO',
    p_otros_gastos NUMERIC(12,2) DEFAULT 0.00,
    p_id_cuenta_cliente bigint DEFAULT NULL,
    p_id_billetera_digital bigint DEFAULT NULL,
    p_observacion TEXT DEFAULT NULL,
    p_moneda VARCHAR DEFAULT 'PEN',
    p_moneda_pago VARCHAR DEFAULT 'PEN',
    p_tipo_cambio NUMERIC(10,4) DEFAULT 0.00
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_empresa  bigint;
    v_id_remesa bigint;
    v_codigo_remesa VARCHAR;
BEGIN
    -- 1. Obtener contexto directamente de la sesión activa
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar que sucursal de origen y destino pertenezcan a la empresa activa (RN-NAT-04)
    IF NOT EXISTS (
        SELECT 1 FROM sucursales s
        WHERE s.id_sucursal = p_id_sucursal_origen AND s.id_empresa = v_empresa AND s.activo = true
    ) THEN
        RAISE EXCEPTION 'La sucursal de origen no pertenece a la empresa de su sesión o se encuentra inactiva.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM sucursales s
        WHERE s.id_sucursal = p_id_sucursal_destino AND s.id_empresa = v_empresa AND s.activo = true
    ) THEN
        RAISE EXCEPTION 'La sucursal de destino no pertenece a la empresa de su sesión o se encuentra inactiva.';
    END IF;

    -- 3. Validar bloqueo local de clientes en esta empresa (RN-NAT-02)
    IF EXISTS (
        SELECT 1 FROM empresa_cliente ec
        WHERE ec.id_empresa = v_empresa
          AND ec.id_cliente IN (p_id_remitente, p_id_beneficiario)
          AND ec.estado = 'BLOQUEADO'
    ) THEN
        RAISE EXCEPTION 'Operación rechazada: Uno de los clientes se encuentra BLOQUEADO para operar en esta empresa.';
    END IF;

    -- 4. Insertar remesa asignada a la empresa de la sesión
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, modo_entrega, 
        id_cuenta_cliente, id_billetera_digital, 
        observacion, creado_por, fecha_entrega
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, p_otros_gastos, p_moneda, p_moneda_pago, p_tipo_cambio, p_modo_entrega::modo_entrega_remesa, 
        p_id_cuenta_cliente, p_id_billetera_digital, 
        p_observacion, v_empleado, NULL
    )
    RETURNING id_remesa, codigo_remesa INTO v_id_remesa, v_codigo_remesa;

    RETURN json_build_object('id_remesa', v_id_remesa, 'codigo_remesa', v_codigo_remesa);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 2. SP_REGISTRAR_REMESA_FRACCIONADA (Validación Intra-Empresa RN-NAT-04)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_registrar_remesa_fraccionada(
    p_token UUID,
    p_id_remitente BIGINT,
    p_id_beneficiario BIGINT,
    p_id_sucursal_origen BIGINT,
    p_id_sucursal_destino BIGINT,
    p_monto NUMERIC(12,2),
    p_comision NUMERIC(12,2),
    p_modo_entrega VARCHAR,
    p_id_cuenta_cliente BIGINT DEFAULT NULL,
    p_id_billetera_digital BIGINT DEFAULT NULL,
    p_observacion TEXT DEFAULT NULL,
    p_moneda VARCHAR DEFAULT 'PEN',
    p_otros_gastos NUMERIC(12,2) DEFAULT 0.00,
    p_moneda_pago VARCHAR DEFAULT 'PEN',
    p_tipo_cambio NUMERIC(10,4) DEFAULT 0.00,
    p_fracciones JSONB DEFAULT '[]'::JSONB
) RETURNS JSON AS $function$
DECLARE
    v_id_remesa BIGINT;
    v_codigo_remesa VARCHAR(10);
    v_fraccion JSONB;
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar sucursales intra-empresa (RN-NAT-04)
    IF NOT EXISTS (
        SELECT 1 FROM sucursales s
        WHERE s.id_sucursal = p_id_sucursal_origen AND s.id_empresa = v_empresa AND s.activo = true
    ) THEN
        RAISE EXCEPTION 'La sucursal de origen no pertenece a la empresa de su sesión o se encuentra inactiva.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM sucursales s
        WHERE s.id_sucursal = p_id_sucursal_destino AND s.id_empresa = v_empresa AND s.activo = true
    ) THEN
        RAISE EXCEPTION 'La sucursal de destino no pertenece a la empresa de su sesión o se encuentra inactiva.';
    END IF;

    -- 3. Validar bloqueo local de clientes en esta empresa (RN-NAT-02)
    IF EXISTS (
        SELECT 1 FROM empresa_cliente ec
        WHERE ec.id_empresa = v_empresa
          AND ec.id_cliente IN (p_id_remitente, p_id_beneficiario)
          AND ec.estado = 'BLOQUEADO'
    ) THEN
        RAISE EXCEPTION 'Operación rechazada: Uno de los clientes se encuentra BLOQUEADO para operar en esta empresa.';
    END IF;

    -- 4. Crear la remesa
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, modo_entrega, 
        observacion, id_cuenta_cliente, id_billetera_digital, creado_por
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, p_otros_gastos, p_moneda, p_moneda_pago, p_tipo_cambio, p_modo_entrega::modo_entrega_remesa, 
        p_observacion, p_id_cuenta_cliente, p_id_billetera_digital, v_empleado
    ) RETURNING id_remesa, codigo_remesa INTO v_id_remesa, v_codigo_remesa;

    -- 5. Insertar fracciones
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
    END IF;

    RETURN json_build_object(
        'exito', true,
        'id_remesa', v_id_remesa,
        'codigo_remesa', v_codigo_remesa,
        'mensaje', 'Remesa fraccionada registrada exitosamente'
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 3. SP_ANULAR_REMESA (Validación de Aislamiento de Empresa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_anular_remesa(
    p_token UUID,
    p_id_remesa bigint,
    p_motivo VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa  BIGINT;
    v_remesa   RECORD;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar que la remesa exista y pertenezca a la empresa activa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;

    IF v_remesa.id_remesa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;

    IF v_remesa.id_empresa <> v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: La remesa pertenece a otra empresa.');
    END IF;

    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra anulada.');
    END IF;

    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se puede anular una remesa que ya fue cobrada.');
    END IF;

    -- 3. Actualizar la remesa
    UPDATE remesas 
    SET estado = 'ANULADA',
        observacion = CASE 
            WHEN observacion IS NULL OR observacion = '' OR observacion = 'Ninguna' THEN 'Motivo de anulación: ' || p_motivo
            ELSE observacion || ' | Motivo de anulación: ' || p_motivo
        END
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object('exito', true, 'mensaje', 'Remesa anulada correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 4. SP_PAGAR_REMESA_EFECTIVO (Validación de Pertenencia a Empresa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_pagar_remesa_efectivo(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_caja BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_remesa RECORD;
    v_monto_salida NUMERIC(12,2);
    v_id_caja_activa BIGINT;
BEGIN
    -- 1. Validar sesión y contexto
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar remesa y pertenencia a empresa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;

    IF v_remesa.id_empresa <> v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: La remesa pertenece a otra empresa.');
    END IF;

    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Calcular monto final a pagar
    IF v_remesa.moneda = v_remesa.moneda_pago THEN
        v_monto_salida := v_remesa.monto;
    ELSE
        v_monto_salida := v_remesa.monto * v_remesa.tipo_cambio;
    END IF;

    -- 4. Registrar en caja activa de la empresa
    SELECT id_caja INTO v_id_caja_activa
    FROM cajas
    WHERE id_empleado = v_empleado 
      AND id_empresa = v_empresa
      AND (v_sucursal IS NULL OR id_sucursal = v_sucursal) 
      AND estado = 'ABIERTA'
    LIMIT 1;

    IF v_id_caja_activa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe tener una caja abierta en esta empresa para realizar el pago en efectivo.');
    END IF;

    INSERT INTO movimientos_caja (
        id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa
    ) VALUES (
        v_id_caja_activa, 17, 'EFECTIVO', NULL, v_monto_salida, 
        'Pago de remesa ' || v_remesa.codigo_remesa, 
        (SELECT nombres || ' ' || apellidos FROM empleados WHERE id_empleado = v_empleado), 
        v_empleado, 
        p_id_remesa
    );

    -- 5. Actualizar estado de la remesa
    UPDATE remesas
    SET estado = 'COBRADA',
        fecha_entrega = NOW(),
        entregado_por = v_empleado,
        id_sucursal_entrega = v_sucursal,
        origen_pago = 'EFECTIVO'
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object('exito', true, 'mensaje', 'Remesa cobrada en efectivo exitosamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 5. SP_PAGAR_REMESA_ASOCIADO (Validación de Cuenta Empresa y Remesa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_pagar_remesa_asociado(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_cuenta_empresa BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_tipo_transaccion BIGINT;
    v_monto_entrega NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
    v_cuenta_empresa RECORD;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado AND e.activo = true;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Asociado.');
    END IF;

    -- 2. Validar remesa y pertenencia a empresa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.id_empresa <> v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Acceso denegado: La remesa pertenece a otra empresa.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Validar cuenta corporativa y pertenencia a empresa
    IF p_id_cuenta_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar una cuenta de empresa.');
    END IF;

    SELECT * INTO v_cuenta_empresa FROM cuentas_empresa WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Cuenta de empresa no encontrada.');
    END IF;
    IF v_cuenta_empresa.id_empresa <> v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La cuenta bancaria corporativa no pertenece a la empresa de su sesión activa.');
    END IF;

    -- 4. Validar anti-duplicados del número de operación
    IF EXISTS (
        SELECT 1 FROM transacciones_cuenta_empresa 
        WHERE id_cuenta_empresa = p_id_cuenta_empresa 
          AND nro_operacion = TRIM(p_nro_operacion)
          AND estado = 'COMPLETADO'
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación ya fue utilizado en esta cuenta bancaria.');
    END IF;

    -- 5. Calcular montos
    IF v_remesa.moneda = v_remesa.moneda_pago THEN
        v_monto_entrega := v_remesa.monto;
    ELSE
        v_monto_entrega := v_remesa.monto * v_remesa.tipo_cambio;
    END IF;
    v_monto_debito_cuenta := v_monto_entrega;

    -- 6. Obtener tipo de transacción (Pago de Remesa)
    SELECT id_tipo INTO v_tipo_transaccion 
    FROM tipos_transaccion 
    WHERE nombre ILIKE '%Cobro de Remesa%' OR nombre ILIKE '%Pago de Remesa%'
    LIMIT 1;

    IF v_tipo_transaccion IS NULL THEN
        SELECT id_tipo INTO v_tipo_transaccion FROM tipos_transaccion WHERE naturaleza = 'EGRESO' LIMIT 1;
    END IF;

    -- 7. Registrar egreso en la cuenta corporativa
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo, id_empleado, id_sucursal,
        tipo_movimiento, monto, saldo_anterior, saldo_nuevo,
        nro_operacion, beneficiario, detalle, estado
    ) VALUES (
        p_id_cuenta_empresa, v_tipo_transaccion, v_empleado, v_sucursal,
        'SALIDA', v_monto_debito_cuenta, v_cuenta_empresa.saldo_actual, (v_cuenta_empresa.saldo_actual - v_monto_debito_cuenta),
        TRIM(p_nro_operacion),
        (SELECT c.nombres || ' ' || c.apellidos FROM clientes c WHERE c.id_cliente = v_remesa.id_beneficiario),
        'Liquidación Remesa ' || v_remesa.codigo_remesa || ' (Vía Asociado)',
        'COMPLETADO'
    );

    UPDATE cuentas_empresa
    SET saldo_actual = saldo_actual - v_monto_debito_cuenta,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    -- 8. Actualizar estado de remesa
    UPDATE remesas
    SET estado = 'COBRADA',
        fecha_entrega = NOW(),
        entregado_por = v_empleado,
        id_sucursal_entrega = v_sucursal,
        origen_pago = 'ASOCIADO',
        nro_operacion = TRIM(p_nro_operacion)
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object('exito', true, 'mensaje', 'Remesa pagada vía cuenta bancaria corporativa exitosamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 6. SP_LISTAR_REMESAS_PENDIENTES (Filtro por Empresa Activa de la Sesión)
-- Compatible con remesasService.js (p_token, p_id_sucursal, p_id_empresa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_remesas_pendientes(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_id_empresa BIGINT DEFAULT NULL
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
    monto NUMERIC,
    comision NUMERIC,
    otros_gastos NUMERIC,
    registrado_por VARCHAR,
    estado VARCHAR,
    modo_entrega VARCHAR,
    origen_pago VARCHAR,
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
    v_empresa bigint;
BEGIN
    -- Validar sesión y obtener empresa activa (ignora p_id_empresa si intenta falsificarlo)
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa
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
        r.otros_gastos,
        (emp_reg.nombres || ' ' || emp_reg.apellidos)::VARCHAR AS registrado_por,
        r.estado::VARCHAR AS estado,
        r.modo_entrega::VARCHAR AS modo_entrega,
        r.origen_pago::VARCHAR AS origen_pago,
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
      AND r.id_empresa = v_empresa
      AND (
          p_id_sucursal IS NULL 
          OR p_id_sucursal = 0 
          OR r.id_sucursal_destino = p_id_sucursal 
          OR r.id_sucursal_entrega = p_id_sucursal
      )
    ORDER BY COALESCE(r.fecha_entrega, r.fecha_creacion) DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 6b. SP_LISTAR_REMESAS_FILTROS (Filtro por Empresa Activa de la Sesión)
-- Compatible con remesasService.js (p_token, p_fecha_inicio, p_fecha_fin, p_id_sucursal, p_id_empresa)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_remesas_filtros(
    p_token UUID,
    p_fecha_inicio DATE DEFAULT NULL,
    p_fecha_fin DATE DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_id_empresa BIGINT DEFAULT NULL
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
    monto NUMERIC,
    comision NUMERIC,
    otros_gastos NUMERIC,
    registrado_por VARCHAR,
    estado VARCHAR,
    modo_entrega VARCHAR,
    origen_pago VARCHAR,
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
    v_empresa  bigint;
BEGIN
    -- Validar sesión y obtener empresa activa directamente de la sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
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
        r.otros_gastos,
        (emp_reg.nombres || ' ' || emp_reg.apellidos)::VARCHAR AS registrado_por,
        r.estado::VARCHAR AS estado,
        r.modo_entrega::VARCHAR AS modo_entrega,
        r.origen_pago::VARCHAR AS origen_pago,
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
      AND (r.id_empresa = v_empresa)
      AND (
          (v_sucursal IS NOT NULL AND v_sucursal != 0 AND r.id_sucursal_origen = v_sucursal)
          OR 
          ((v_sucursal IS NULL OR v_sucursal = 0) AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal))
      )
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 7. SP_REGISTRAR_MOVIMIENTO_CUENTA_EMPRESA (Aislamiento de Cuentas Corporativas)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_empresa BIGINT,
    p_id_tipo BIGINT,
    p_tipo_movimiento VARCHAR(10),
    p_monto NUMERIC(12,2),
    p_nro_operacion VARCHAR(50) DEFAULT NULL,
    p_beneficiario VARCHAR(150) DEFAULT NULL,
    p_detalle TEXT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_es_admin BOOLEAN := FALSE;
    v_cuenta RECORD;
    v_tipo RECORD;
    v_nuevo_saldo NUMERIC(12,2);
    v_monto_ing NUMERIC(12,2);
    v_monto_sal NUMERIC(12,2);
    v_id_transaccion BIGINT;
    v_fecha_tran TIMESTAMP;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') OR v_sucursal = 0 THEN
        v_es_admin := TRUE;
    END IF;

    -- 2. Validar monto
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RAISE EXCEPTION 'El monto debe ser un valor positivo mayor a 0.';
    END IF;

    -- 3. Validar existencia y pertenencia a la empresa activa
    SELECT * INTO v_cuenta 
    FROM cuentas_empresa 
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    IF v_cuenta.id_cuenta_empresa IS NULL THEN
        RAISE EXCEPTION 'La cuenta corporativa indicada no existe.';
    END IF;

    IF v_cuenta.id_empresa <> v_empresa THEN
        RAISE EXCEPTION 'La cuenta corporativa no pertenece a la empresa activa de su sesión.';
    END IF;

    IF v_cuenta.activo = FALSE OR v_cuenta.estado NOT IN ('ACTIVO', 'ENUSO') THEN
        RAISE EXCEPTION 'La cuenta corporativa no se encuentra activa para operar.';
    END IF;

    -- 4. Validar permisos del empleado si no es admin/supervisor
    IF v_es_admin = FALSE THEN
        IF NOT EXISTS (
            SELECT 1 
            FROM asignacion_cuenta_empleado 
            WHERE id_cuenta_empresa = p_id_cuenta_empresa 
              AND id_empleado = v_empleado 
              AND estado = 'ACTIVO'
        ) THEN
            RAISE EXCEPTION 'No cuenta con permisos asignados para operar esta cuenta corporativa.';
        END IF;
    END IF;

    -- 5. Calcular nuevo saldo
    IF p_tipo_movimiento = 'ENTRADA' THEN
        v_nuevo_saldo := v_cuenta.saldo_actual + p_monto;
        v_monto_ing := p_monto;
        v_monto_sal := NULL;
    ELSIF p_tipo_movimiento = 'SALIDA' THEN
        IF v_cuenta.permite_sobregiro = FALSE AND (v_cuenta.saldo_actual - p_monto) < 0 THEN
            RAISE EXCEPTION 'Saldo insuficiente. La cuenta no permite sobregiro.';
        END IF;
        v_nuevo_saldo := v_cuenta.saldo_actual - p_monto;
        v_monto_ing := NULL;
        v_monto_sal := p_monto;
    ELSE
        RAISE EXCEPTION 'Tipo de movimiento inválido. Debe ser ENTRADA o SALIDA.';
    END IF;

    -- 6. Insertar movimiento
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo, id_empleado, id_sucursal,
        tipo_movimiento, monto, saldo_anterior, saldo_nuevo,
        nro_operacion, beneficiario, detalle, estado
    ) VALUES (
        p_id_cuenta_empresa, p_id_tipo, v_empleado, v_sucursal,
        p_tipo_movimiento, p_monto, v_cuenta.saldo_actual, v_nuevo_saldo,
        TRIM(p_nro_operacion), p_beneficiario, p_detalle, 'COMPLETADO'
    ) RETURNING id_transaccion_cuenta, created_at INTO v_id_transaccion, v_fecha_tran;

    UPDATE cuentas_empresa
    SET saldo_actual = v_nuevo_saldo,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    RETURN json_build_object(
        'exito', true,
        'id_transaccion', v_id_transaccion,
        'nuevo_saldo', v_nuevo_saldo,
        'mensaje', 'Movimiento corporativo registrado exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 8. Permisos (GRANTs) y Recarga de Esquema PostgREST
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION sp_guardar_remesa(UUID, bigint, bigint, bigint, bigint, NUMERIC, NUMERIC, VARCHAR, NUMERIC, bigint, bigint, TEXT, VARCHAR, VARCHAR, NUMERIC) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_registrar_remesa_fraccionada(UUID, BIGINT, BIGINT, BIGINT, BIGINT, NUMERIC, NUMERIC, VARCHAR, BIGINT, BIGINT, TEXT, VARCHAR, NUMERIC, VARCHAR, NUMERIC, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_anular_remesa(UUID, bigint, VARCHAR) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_efectivo(UUID, BIGINT, BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_asociado(UUID, BIGINT, BIGINT, VARCHAR) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_remesas_pendientes(UUID, BIGINT, BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_remesas_filtros(UUID, DATE, DATE, BIGINT, BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_cuenta_empresa(UUID, BIGINT, BIGINT, VARCHAR, NUMERIC, VARCHAR, VARCHAR, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
