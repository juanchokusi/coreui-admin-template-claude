-- ============================================================================
-- crud_remesas.sql
-- Módulo: Remesas (Recepción, Entrega, Fracciones, Liquidación y Vouchers)
-- Códigos de Módulo: MOD-03, MOD-04, MOD-05
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_guardar_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para registrar una remesa (INSERT)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_remesa(
    p_token UUID,
    p_id_remitente bigint,
    p_id_beneficiario bigint,
    p_id_sucursal_origen bigint,
    p_id_sucursal_destino bigint,
    p_monto NUMERIC(12,2),
    p_comision NUMERIC(12,2),
    p_modo_entrega VARCHAR,
    p_otros_gastos NUMERIC(12,2) DEFAULT 0,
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
    -- Validamos sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos que la caja de la sucursal origen se encuentre ABIERTA hoy (RN-CAJA-13)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = p_id_sucursal_origen
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = p_id_sucursal_origen
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RAISE EXCEPTION 'Operación rechazada: La caja de esta sucursal ya fue cerrada el día de hoy. No se permite registrar remesas.';
        ELSE
            RAISE EXCEPTION 'Operación rechazada: No existe una caja abierta hoy en esta sucursal. Debe aperturar turno antes de registrar remesas.';
        END IF;
    END IF;

    -- Validamos bloqueo local de clientes en esta empresa (RN-NAT-02)
    IF EXISTS (
        SELECT 1 FROM empresa_cliente ec
        WHERE ec.id_empresa = v_empresa
          AND ec.id_cliente IN (p_id_remitente, p_id_beneficiario)
          AND ec.estado = 'BLOQUEADO'
    ) THEN
        RAISE EXCEPTION 'Operación rechazada: Uno de los clientes se encuentra BLOQUEADO para operar en esta empresa.';
    END IF;

    -- Insertamos el registro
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
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_registrar_remesa_fraccionada (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_remesa_fraccionada (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_remesa_fraccionada (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- Registrar remesa con fracciones
DROP FUNCTION IF EXISTS sp_registrar_remesa_fraccionada(UUID, BIGINT, BIGINT, BIGINT, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, BIGINT, BIGINT, JSONB);
DROP FUNCTION IF EXISTS sp_registrar_remesa_fraccionada(UUID, BIGINT, BIGINT, BIGINT, BIGINT, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, BIGINT, BIGINT, NUMERIC, VARCHAR, NUMERIC, JSONB);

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
    p_otros_gastos NUMERIC DEFAULT 0,
    p_moneda_pago VARCHAR DEFAULT 'PEN',
    p_tipo_cambio NUMERIC DEFAULT 0.00,
    p_fracciones JSONB DEFAULT '[]'::jsonb -- Array de objetos: [{"numero_parte": 1, "monto": 2000}]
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

    -- Validar que la caja de la sucursal origen se encuentre ABIERTA hoy (RN-CAJA-13)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = p_id_sucursal_origen
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = p_id_sucursal_origen
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RAISE EXCEPTION 'Operación rechazada: La caja de esta sucursal ya fue cerrada el día de hoy. No se permite registrar remesas.';
        ELSE
            RAISE EXCEPTION 'Operación rechazada: No existe una caja abierta hoy en esta sucursal. Debe aperturar turno antes de registrar remesas.';
        END IF;
    END IF;

    -- Validamos bloqueo local de clientes en esta empresa (RN-NAT-02)
    IF EXISTS (
        SELECT 1 FROM empresa_cliente ec
        WHERE ec.id_empresa = v_empresa
          AND ec.id_cliente IN (p_id_remitente, p_id_beneficiario)
          AND ec.estado = 'BLOQUEADO'
    ) THEN
        RAISE EXCEPTION 'Operación rechazada: Uno de los clientes se encuentra BLOQUEADO para operar en esta empresa.';
    END IF;

    -- Validamos moneda nacional para fraccionamiento (RN-REM-10)
    IF p_moneda <> 'PEN' THEN
        RAISE EXCEPTION 'Operación rechazada: El fraccionamiento de remesas está reservado exclusivamente para moneda nacional (PEN).';
    END IF;

    -- 1. Crear la remesa
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, modo_entrega, observacion, 
        id_cuenta_cliente, id_billetera_digital, creado_por
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, COALESCE(p_otros_gastos, 0), p_moneda, COALESCE(p_moneda_pago, 'PEN'), COALESCE(p_tipo_cambio, 0), p_modo_entrega::modo_entrega_remesa, p_observacion, 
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

-- ============================================================================
-- sp_anular_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_anular_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_anular_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para anular una remesa (Actualizada Fase F5: RN-FAC-22)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_anular_remesa(UUID, bigint, VARCHAR);
CREATE OR REPLACE FUNCTION sp_anular_remesa(
    p_token UUID,
    p_id_remesa bigint,
    p_motivo VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_empresa_sesion bigint;
    v_estado_actual estado_remesa;
    v_id_sucursal_origen bigint;
    v_id_empresa bigint;
    v_comp RECORD;
BEGIN
    -- Validamos sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa_sesion FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Obtenemos el estado actual y sucursal de origen
    SELECT estado, id_sucursal_origen, id_empresa
    INTO v_estado_actual, v_id_sucursal_origen, v_id_empresa
    FROM remesas
    WHERE id_remesa = p_id_remesa;

    IF NOT FOUND OR v_id_empresa != v_empresa_sesion THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;

    -- Validar que la caja de la sucursal origen se encuentre ABIERTA hoy (RN-CAJA-13)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_id_empresa
          AND c.id_sucursal = v_id_sucursal_origen
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se puede anular la remesa porque la caja de la sucursal ya fue cerrada o no se encuentra abierta hoy.');
    END IF;

    IF v_estado_actual = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra anulada.');
    END IF;

    IF v_estado_actual = 'COBRADA' OR v_estado_actual = 'COBRADA_PARCIALMENTE' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se puede anular una remesa que ya fue cobrada.');
    END IF;

    -- RN-FAC-22: Verificar si la remesa cuenta con un comprobante base vigente
    SELECT
        cp.id_comprobante,
        cp.serie,
        cp.correlativo,
        cp.fecha_emision,
        tc.nombre AS tipo_nombre,
        COALESCE(tc.codigo_sunat, '00') AS codigo_sunat
    INTO v_comp
    FROM comprobantes cp
    JOIN tipo_comprobante tc ON cp.id_tipo_comprobante = tc.id_tipo_comprobante
    WHERE cp.id_remesa = p_id_remesa
      AND cp.id_comprobante_referencia IS NULL
      AND cp.estado = 'EMITIDO'
    ORDER BY cp.id_comprobante DESC
    LIMIT 1;

    IF v_comp.id_comprobante IS NOT NULL THEN
        IF v_comp.codigo_sunat != '00' THEN
            RETURN json_build_object(
                'exito', false,
                'mensaje', 'No se puede anular la remesa porque tiene el comprobante fiscal vigente ' || v_comp.serie || '-' || v_comp.correlativo || ' (' || v_comp.tipo_nombre || '). Primero debe emitir una Nota de Crédito para anular el comprobante.'
            );
        END IF;

        -- Es Ticket / Nota de venta interna no fiscal ('00'): solo puede anularse automáticamente el mismo día (RN-FAC-20 / RN-FAC-22)
        IF v_comp.fecha_emision != CURRENT_DATE THEN
            RETURN json_build_object(
                'exito', false,
                'mensaje', 'No se puede anular automáticamente el Ticket Interno ' || v_comp.serie || '-' || v_comp.correlativo || ' porque fue emitido en una fecha anterior (' || v_comp.fecha_emision || ').'
            );
        END IF;

        UPDATE comprobantes
        SET estado = 'ANULADO',
            motivo_anulacion = 'Anulación automática por anulación de remesa: ' || COALESCE(NULLIF(TRIM(p_motivo), ''), 'Sin motivo'),
            anulado_por = v_empleado,
            fecha_anulacion = NOW(),
            updated_at = NOW(),
            updated_by = v_empleado
        WHERE id_comprobante = v_comp.id_comprobante;
    END IF;

    -- Actualizamos la remesa
    UPDATE remesas 
    SET estado = 'ANULADA',
        observacion = CASE 
            WHEN observacion IS NULL OR observacion = '' OR observacion = 'Ninguna' THEN 'Motivo de anulación: ' || p_motivo
            ELSE observacion || ' | Motivo de anulación: ' || p_motivo
        END
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object(
        'exito', true,
        'mensaje', CASE
            WHEN v_comp.id_comprobante IS NOT NULL THEN 'Remesa y Ticket Interno (' || v_comp.serie || '-' || v_comp.correlativo || ') anulados correctamente.'
            ELSE 'Remesa anulada correctamente.'
        END
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_remesas_dia (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_dia (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_dia (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_dia.sql
-- Función para listar remesas del día por sucursal de origen o destino
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_remesas_dia(UUID);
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
    otros_gastos NUMERIC(12,2),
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
    fracciones JSON,
    id_comprobante bigint,
    comprobante_numero VARCHAR,
    comprobante_tipo_nombre VARCHAR,
    comprobante_codigo_sunat VARCHAR
) AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_empresa bigint;
BEGIN
    -- Validar sesión y obtener empleado, sucursal y empresa
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    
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
        (SELECT COALESCE(json_agg(json_build_object('id_fraccion', rf.id_fraccion, 'numero_parte', rf.numero_parte, 'monto', rf.monto, 'estado', rf.estado)), '[]'::json) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa) AS fracciones,
        comp_vig.id_comprobante,
        comp_vig.comprobante_numero,
        comp_vig.comprobante_tipo_nombre,
        comp_vig.comprobante_codigo_sunat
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
    LEFT JOIN LATERAL (
        SELECT
            c.id_comprobante,
            (c.serie || '-' || c.correlativo)::VARCHAR AS comprobante_numero,
            tc.nombre::VARCHAR AS comprobante_tipo_nombre,
            COALESCE(tc.codigo_sunat, '00')::VARCHAR AS comprobante_codigo_sunat
        FROM comprobantes c
        JOIN tipo_comprobante tc ON c.id_tipo_comprobante = tc.id_tipo_comprobante
        WHERE c.id_remesa = r.id_remesa
          AND c.id_comprobante_referencia IS NULL
          AND c.estado = 'EMITIDO'
        ORDER BY c.id_comprobante DESC
        LIMIT 1
    ) comp_vig ON true
    WHERE DATE(r.fecha_creacion) = CURRENT_DATE
      AND r.id_empresa = v_empresa
      AND (
          (v_sucursal != 0 AND r.id_sucursal_origen = v_sucursal)
          OR 
          (v_sucursal = 0)
      )
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_remesas_pendientes (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_pendientes (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_pendientes (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para listar remesas pendientes por sucursal destino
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
    otros_gastos NUMERIC(12,2),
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
    -- Validar sesión y obtener empleado y sucursal
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal
    FROM fn_validar_token(p_token) f;

    -- Obtener la empresa del empleado
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    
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
      AND (r.id_empresa = COALESCE(p_id_empresa, v_empresa))
      AND (
          (v_sucursal != 0 AND (r.id_sucursal_destino = v_sucursal OR r.id_sucursal_entrega = v_sucursal OR r.id_sucursal_destino = 0))
          OR 
          (v_sucursal = 0 AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_destino = p_id_sucursal OR r.id_sucursal_entrega = p_id_sucursal OR r.id_sucursal_destino = 0))
      )
    ORDER BY COALESCE(r.fecha_entrega, r.fecha_creacion) DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_remesas_filtros (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_filtros (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_remesas_filtros (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para listar remesas por filtros (fechas, sucursal, empresa)
-- Para Operadores Comunes (v_sucursal != 0): El sistema ignorará cualquier filtro e impondrá a nivel de base de datos que solo se listen las remesas donde el id_sucursal_origen sea idéntico al de su sesión. Es imposible que vean giros de otras sucursales.
-- Para Administradores (v_sucursal = 0):
-- Si envía una sucursal específica (p_id_sucursal = 5), solo verá las remesas que se emitieron en esa sucursal.
-- Si no envía nada, o envía 0 (selecciona "Todas"), podrá ver las remesas emitidas desde todas las sucursales.
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_remesas_filtros(UUID, DATE, DATE, bigint, bigint);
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
    otros_gastos NUMERIC(12,2),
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
    fracciones JSON,
    id_comprobante bigint,
    comprobante_numero VARCHAR,
    comprobante_tipo_nombre VARCHAR,
    comprobante_codigo_sunat VARCHAR
) AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_empresa bigint;
BEGIN
    -- Validar sesión y obtener empleado y sucursal
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;
    
    -- Obtener la empresa del empleado (RN-LOG-02)
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    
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
        (SELECT COALESCE(json_agg(json_build_object('id_fraccion', rf.id_fraccion, 'numero_parte', rf.numero_parte, 'monto', rf.monto, 'estado', rf.estado)), '[]'::json) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa) AS fracciones,
        comp_vig.id_comprobante,
        comp_vig.comprobante_numero,
        comp_vig.comprobante_tipo_nombre,
        comp_vig.comprobante_codigo_sunat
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
    LEFT JOIN LATERAL (
        SELECT
            c.id_comprobante,
            (c.serie || '-' || c.correlativo)::VARCHAR AS comprobante_numero,
            tc.nombre::VARCHAR AS comprobante_tipo_nombre,
            COALESCE(tc.codigo_sunat, '00')::VARCHAR AS comprobante_codigo_sunat
        FROM comprobantes c
        JOIN tipo_comprobante tc ON c.id_tipo_comprobante = tc.id_tipo_comprobante
        WHERE c.id_remesa = r.id_remesa
          AND c.id_comprobante_referencia IS NULL
          AND c.estado = 'EMITIDO'
        ORDER BY c.id_comprobante DESC
        LIMIT 1
    ) comp_vig ON true
    WHERE (p_fecha_inicio IS NULL OR DATE(r.fecha_creacion) >= p_fecha_inicio)
      AND (p_fecha_fin IS NULL OR DATE(r.fecha_creacion) <= p_fecha_fin)
      AND (r.id_empresa = v_empresa)
      AND (
          (v_sucursal != 0 AND r.id_sucursal_origen = v_sucursal)
          OR 
          (v_sucursal = 0 AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal))
      )
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_pagar_remesa_efectivo (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_efectivo (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_efectivo (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para liquidar/pagar una remesa en EFECTIVO (Caja)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_pagar_remesa_efectivo(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_caja BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_remesa RECORD;
    v_monto_salida NUMERIC(12,2);
    v_id_caja_activa BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar remesa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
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

    -- 4. Registrar en caja (validar caja ABIERTA hoy en la sucursal activa - RN-CAJA-13)
    SELECT id_caja INTO v_id_caja_activa
    FROM cajas
    WHERE id_sucursal = v_sucursal
      AND estado = 'ABIERTA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC
    LIMIT 1;

    IF v_id_caja_activa IS NULL THEN
        IF EXISTS (
            SELECT 1 FROM cajas
            WHERE id_sucursal = v_sucursal
              AND estado = 'CERRADA'
              AND fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    INSERT INTO movimientos_caja (
        id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa
    ) VALUES (
        v_id_caja_activa, 17, 'EFECTIVO', NULL, v_monto_salida, 
        'Pago de remesa ' || v_remesa.codigo_remesa,
        'SISTEMA',
        v_empleado, p_id_remesa
    );

    -- 5. Actualizar la remesa a COBRADA
    UPDATE remesas 
    SET estado = 'COBRADA', 
        id_sucursal_entrega = v_sucursal, 
        entregado_por = v_empleado, 
        fecha_entrega = NOW(), 
        updated_at = NOW(),
        origen_pago = 'EFECTIVO'
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object('exito', true, 'mensaje', 'Giro pagado en efectivo correctamente.', 'monto_pagado', v_monto_salida);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_pagar_fraccion_remesa_efectivo (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_fraccion_remesa_efectivo (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_fraccion_remesa_efectivo (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- -- Pagar una fracción específica
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_pagar_fraccion_remesa_efectivo(
    p_id_remesa BIGINT,
    p_id_fraccion BIGINT,
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_forma_pago VARCHAR DEFAULT NULL,
    p_id_cuenta_empresa BIGINT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_monto_fraccion NUMERIC(12,2);
    v_estado_fraccion VARCHAR;
    v_pendientes INTEGER;
    v_id_movimiento_caja BIGINT;
    v_remesa RECORD;
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_id_caja_activa BIGINT;
BEGIN
    -- Validar sesión
    IF p_token IS NOT NULL THEN
        SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
        FROM fn_validar_token(p_token) f;
    END IF;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    -- Validar que exista caja ABIERTA hoy en la sucursal activa para cualquier forma de pago (RN-CAJA-13)
    SELECT id_caja INTO v_id_caja_activa
    FROM cajas
    WHERE id_sucursal = v_sucursal
      AND estado = 'ABIERTA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC
    LIMIT 1;

    IF v_id_caja_activa IS NULL THEN
        IF EXISTS (
            SELECT 1 FROM cajas
            WHERE id_sucursal = v_sucursal
              AND estado = 'CERRADA'
              AND fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    -- 1. Validar fracción
    SELECT monto, estado::VARCHAR INTO v_monto_fraccion, v_estado_fraccion
    FROM remesas_fracciones 
    WHERE id_fraccion = p_id_fraccion AND id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Fracción no encontrada.');
    END IF;

    IF v_estado_fraccion = 'PAGADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta fracción ya ha sido pagada.');
    END IF;

    -- Datos de la remesa principal
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ha sido anulada, no se puede cobrar.');
    END IF;

    -- 2. Registrar el movimiento de caja (Salida) solo si es en Efectivo
    IF p_forma_pago = 'Efectivo' OR p_forma_pago = 'Efectivo-Sucursal' OR p_forma_pago = 'Desde Agente' THEN
        INSERT INTO movimientos_caja (
            id_caja, id_concepto, medio, monto_ingreso, monto_salida, 
            descripcion, responsable, created_by, id_remesa
        ) VALUES (
            v_id_caja_activa, 17, 'EFECTIVO', NULL, v_monto_fraccion, 
            'Pago de fracción ' || p_id_fraccion || ' de la remesa ' || v_remesa.codigo_remesa,
            'SISTEMA',
            v_empleado, p_id_remesa
        ) RETURNING id_movimiento_caja INTO v_id_movimiento_caja;
    END IF;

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
    
    RETURN json_build_object('exito', true, 'mensaje', 'Fracción pagada correctamente.');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_pagar_remesa_asociado (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_asociado (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_asociado (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para liquidar/pagar una remesa vía ASOCIADO (Cuenta Empresa)
-- ============================================================================
-- Función para liquidar/pagar una remesa vía ASOCIADO (Cuenta Empresa)
-- ============================================================================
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
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar que exista caja ABIERTA hoy en la sucursal activa (RN-CAJA-13: aplica a todas las formas de pago)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = v_sucursal
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Asociado.');
    END IF;

    -- 2. Validar remesa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Validar cuenta empresa
    IF p_id_cuenta_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar una cuenta de empresa.');
    END IF;

    SELECT * INTO v_cuenta_empresa FROM cuentas_empresa WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Cuenta de empresa no encontrada.');
    END IF;

    -- Regla 4: Validar pertenencia a la empresa (Se permite operar a OPERADOR, SUPERVISOR y ADMIN)
    IF v_cuenta_empresa.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La cuenta corporativa no pertenece a su empresa.');
    END IF;

    -- Regla 6: Control anti-duplicados de Nro Operación
    IF EXISTS (
        SELECT 1 FROM transacciones_cuenta_empresa
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado = 'ACTIVO'
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación bancario ya fue registrado previamente en esta cuenta.');
    END IF;

    -- Regla 5: Calcular monto de entrega y monto a debitar de la cuenta (Multi-divisa)
    IF v_remesa.moneda = v_remesa.moneda_pago THEN
        v_monto_entrega := v_remesa.monto;
    ELSE
        v_monto_entrega := ROUND(v_remesa.monto * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    END IF;

    IF v_cuenta_empresa.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_entrega;
    ELSIF v_cuenta_empresa.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_cuenta_empresa.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_entrega;
    END IF;

    -- Obtener o crear tipo de transacción con ENUMs correctos
    SELECT id_tipo_transaccion INTO v_tipo_transaccion 
    FROM tipos_transaccion 
    WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1;

    IF v_tipo_transaccion IS NULL THEN
        INSERT INTO tipos_transaccion (
            nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by
        ) VALUES (
            'PAGO_GIRO_ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_empleado
        )
        RETURNING id_tipo_transaccion INTO v_tipo_transaccion;
    END IF;

    -- Regla 3: Autodetección del primer registro del día en saldos_cuenta_empresa
    IF NOT EXISTS (
        SELECT 1 FROM saldos_cuenta_empresa 
        WHERE id_cuenta_empresa = p_id_cuenta_empresa 
          AND DATE(fecha_saldo) = CURRENT_DATE
    ) THEN
        INSERT INTO saldos_cuenta_empresa (
            id_cuenta_empresa, fecha_saldo, saldo_inicial, saldo_final
        ) VALUES (
            p_id_cuenta_empresa, CURRENT_TIMESTAMP, v_cuenta_empresa.saldo_actual, v_cuenta_empresa.saldo_actual - v_monto_debito_cuenta
        );
    ELSE
        UPDATE saldos_cuenta_empresa
        SET saldo_final = v_cuenta_empresa.saldo_actual - v_monto_debito_cuenta,
            updated_at = NOW()
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND DATE(fecha_saldo) = CURRENT_DATE;
    END IF;

    -- Regla 7: Registrar transacción bancaria (nro_cuenta y nro_cuenta_dest en NULL)
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo_transaccion, id_remesa,
        fecha_tran, nro_cuenta, nro_cuenta_dest, nro_operacion, naturaleza, monto_sal,
        observacion, created_by, id_empresa, estado
    ) VALUES (
        p_id_cuenta_empresa, v_tipo_transaccion, p_id_remesa,
        NOW(), NULL, NULL, TRIM(p_nro_operacion), 'EGRESO', v_monto_debito_cuenta,
        'Pago de remesa ' || v_remesa.codigo_remesa, v_empleado, v_empresa, 'ACTIVO'
    );

    -- Regla 2: Descontar de cuenta empresa (permite sobregiro)
    UPDATE cuentas_empresa
    SET saldo_actual = saldo_actual - v_monto_debito_cuenta,
        updated_at = NOW(),
        updated_by = v_empleado
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    -- Actualizar remesa a COBRADA
    UPDATE remesas 
    SET estado = 'COBRADA', 
        id_sucursal_entrega = v_sucursal, 
        entregado_por = v_empleado, 
        fecha_entrega = NOW(), 
        updated_at = NOW(),
        origen_pago = 'ASOCIADO',
        nro_operacion = TRIM(p_nro_operacion)
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Giro pagado desde asociado correctamente.', 
        'monto_pagado', v_monto_entrega,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_pagar_remesa_asociado_fraccion (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_asociado_fraccion (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_pagar_remesa_asociado_fraccion (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para pagar una FRACCIÓN de remesa vía ASOCIADO (Cuenta Empresa)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_pagar_remesa_asociado_fraccion(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_fraccion BIGINT,
    p_id_cuenta_empresa BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_fraccion RECORD;
    v_tipo_transaccion BIGINT;
    v_id_transaccion_cuenta BIGINT;
    v_cuenta_empresa RECORD;
    v_pendientes INTEGER;
    v_monto_fraccion NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar que exista caja ABIERTA hoy en la sucursal activa (RN-CAJA-13: aplica a todas las formas de pago)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = v_sucursal
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Asociado.');
    END IF;

    -- 2. Validar remesa principal
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra completamente cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Validar fracción
    SELECT * INTO v_fraccion 
    FROM remesas_fracciones 
    WHERE id_fraccion = p_id_fraccion AND id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Fracción no encontrada.');
    END IF;
    IF v_fraccion.estado = 'PAGADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta fracción ya ha sido pagada.');
    END IF;

    -- 4. Validar cuenta empresa
    IF p_id_cuenta_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar una cuenta de empresa.');
    END IF;

    SELECT * INTO v_cuenta_empresa FROM cuentas_empresa WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Cuenta de empresa no encontrada.');
    END IF;

    -- Regla 4: Validar pertenencia a la empresa (Se permite operar a OPERADOR, SUPERVISOR y ADMIN)
    IF v_cuenta_empresa.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La cuenta corporativa no pertenece a su empresa.');
    END IF;

    -- Regla 6: Control anti-duplicados de Nro Operación
    IF EXISTS (
        SELECT 1 FROM transacciones_cuenta_empresa
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado = 'ACTIVO'
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación bancario ya fue registrado previamente en esta cuenta.');
    END IF;

    -- Regla 5: Calcular monto de fracción y monto a debitar (Multi-divisa)
    v_monto_fraccion := v_fraccion.monto;

    IF v_cuenta_empresa.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_fraccion;
    ELSIF v_cuenta_empresa.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_cuenta_empresa.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_fraccion;
    END IF;

    -- Obtener o crear tipo de transacción
    SELECT id_tipo_transaccion INTO v_tipo_transaccion 
    FROM tipos_transaccion 
    WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1;

    IF v_tipo_transaccion IS NULL THEN
        INSERT INTO tipos_transaccion (
            nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by
        ) VALUES (
            'PAGO_GIRO_ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_empleado
        )
        RETURNING id_tipo_transaccion INTO v_tipo_transaccion;
    END IF;

    -- Regla 3: Autodetección del primer registro del día en saldos_cuenta_empresa
    IF NOT EXISTS (
        SELECT 1 FROM saldos_cuenta_empresa 
        WHERE id_cuenta_empresa = p_id_cuenta_empresa 
          AND DATE(fecha_saldo) = CURRENT_DATE
    ) THEN
        INSERT INTO saldos_cuenta_empresa (
            id_cuenta_empresa, fecha_saldo, saldo_inicial, saldo_final
        ) VALUES (
            p_id_cuenta_empresa, CURRENT_TIMESTAMP, v_cuenta_empresa.saldo_actual, v_cuenta_empresa.saldo_actual - v_monto_debito_cuenta
        );
    ELSE
        UPDATE saldos_cuenta_empresa
        SET saldo_final = v_cuenta_empresa.saldo_actual - v_monto_debito_cuenta,
            updated_at = NOW()
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND DATE(fecha_saldo) = CURRENT_DATE;
    END IF;

    -- Regla 7: Registrar transacción bancaria (nro_cuenta y nro_cuenta_dest en NULL)
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo_transaccion, id_remesa,
        fecha_tran, nro_cuenta, nro_cuenta_dest, nro_operacion, naturaleza, monto_sal,
        observacion, created_by, id_empresa, estado
    ) VALUES (
        p_id_cuenta_empresa, v_tipo_transaccion, p_id_remesa,
        NOW(), NULL, NULL, TRIM(p_nro_operacion), 'EGRESO', v_monto_debito_cuenta,
        'Pago fracción ' || v_fraccion.numero_parte || ' de remesa ' || v_remesa.codigo_remesa, v_empleado, v_empresa, 'ACTIVO'
    ) RETURNING id_transaccion_cuenta INTO v_id_transaccion_cuenta;

    -- Regla 2: Descontar de cuenta empresa (permite sobregiro)
    UPDATE cuentas_empresa
    SET saldo_actual = saldo_actual - v_monto_debito_cuenta,
        updated_at = NOW(),
        updated_by = v_empleado
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    -- Actualizar la fracción
    UPDATE remesas_fracciones
    SET estado = 'PAGADA',
        id_transaccion_cuenta = v_id_transaccion_cuenta,
        fecha_pago = NOW(),
        updated_at = NOW()
    WHERE id_fraccion = p_id_fraccion;

    -- Evaluar remesa madre
    SELECT COUNT(*) INTO v_pendientes 
    FROM remesas_fracciones 
    WHERE id_remesa = p_id_remesa AND estado = 'PENDIENTE';

    IF v_pendientes > 0 THEN
        UPDATE remesas 
        SET estado = 'COBRADA_PARCIALMENTE',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            updated_at = NOW()
        WHERE id_remesa = p_id_remesa;
    ELSE
        UPDATE remesas 
        SET estado = 'COBRADA',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            fecha_entrega = NOW(),
            updated_at = NOW(),
            origen_pago = 'ASOCIADO',
            nro_operacion = TRIM(p_nro_operacion)
        WHERE id_remesa = p_id_remesa;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Fracción pagada vía asociado correctamente.', 
        'monto_pagado', v_monto_fraccion,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_pagar_remesa_agente (Fuente: sp_pagar_remesa_agente.sql)
-- ============================================================================
-- 1. SP_PAGAR_REMESA_AGENTE (Remesa Completa)
CREATE OR REPLACE FUNCTION sp_pagar_remesa_agente(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_agente BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_agente RECORD;
    v_turno RECORD;
    v_monto_entrega NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
    v_id_transaccion_agente BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar que exista caja ABIERTA hoy en la sucursal activa (RN-CAJA-13: aplica a todas las formas de pago)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = v_sucursal
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Agente.');
    END IF;

    -- 2. Validar remesa
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- Control anti-duplicados a nivel de remesas no anuladas
    IF EXISTS (
        SELECT 1 FROM remesas
        WHERE TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado != 'ANULADA'
          AND id_remesa != p_id_remesa
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación ya fue registrado previamente en otra remesa.');
    END IF;

    -- 3. Validar agente bancario
    IF p_id_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar un agente bancario.');
    END IF;

    SELECT * INTO v_agente FROM agentes_bancarios WHERE id_agente = p_id_agente AND activo = true;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Agente bancario no encontrado o inactivo.');
    END IF;

    IF v_agente.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente bancario no pertenece a su empresa.');
    END IF;

    -- 4. Validar turno abierto del agente
    SELECT * INTO v_turno
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    ORDER BY fecha_apertura DESC LIMIT 1;

    IF NOT FOUND OR v_turno.id_turno_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no tiene un turno abierto. Debe aperturar turno antes de operar.');
    END IF;

    -- 5. Calcular monto de entrega y monto a debitar de la cuenta (Multi-divisa)
    IF v_remesa.moneda = v_remesa.moneda_pago THEN
        v_monto_entrega := v_remesa.monto;
    ELSE
        v_monto_entrega := ROUND(v_remesa.monto * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    END IF;

    IF v_agente.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_entrega;
    ELSIF v_agente.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_agente.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_entrega / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_entrega;
    END IF;

    -- 6. Insertar en transacciones_agente con id_tipo_transaccion = 42
    INSERT INTO transacciones_agente (
        id_turno_agente,
        id_agente,
        id_tipo_transaccion,
        id_remesa,
        fecha_tran,
        nro_cuenta,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        monto_cuenta_ing,
        monto_cuenta_sal,
        monto_efectivo_ing,
        monto_efectivo_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_turno.id_turno_agente,
        p_id_agente,
        42,
        p_id_remesa,
        NOW(),
        v_agente.numero_cuenta,
        TRIM(p_nro_operacion),
        'EGRESO',
        0.00,
        v_monto_debito_cuenta,
        0.00,
        v_monto_debito_cuenta,
        0.00,
        0.00,
        'Pago de remesa ' || v_remesa.codigo_remesa,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 7. Descontar saldo de la cuenta del agente (en turnos_agente y agentes_bancarios)
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_turno_agente = v_turno.id_turno_agente;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_agente = p_id_agente;

    -- 8. Actualizar remesa a COBRADA
    UPDATE remesas 
    SET estado = 'COBRADA', 
        id_sucursal_entrega = v_sucursal, 
        entregado_por = v_empleado, 
        fecha_entrega = NOW(), 
        updated_at = NOW(),
        origen_pago = 'AGENTE',
        nro_operacion = TRIM(p_nro_operacion)
    WHERE id_remesa = p_id_remesa;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Giro pagado desde agente correctamente.', 
        'id_transaccion_agente', v_id_transaccion_agente,
        'monto_pagado', v_monto_entrega,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente(UUID, BIGINT, BIGINT, VARCHAR) TO anon;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente(UUID, BIGINT, BIGINT, VARCHAR) TO authenticated;

-- ============================================================================
-- sp_pagar_remesa_agente_fraccion (Fuente: sp_pagar_remesa_agente.sql)
-- ============================================================================
-- 2. SP_PAGAR_REMESA_AGENTE_FRACCION (Fracción de Remesa)
CREATE OR REPLACE FUNCTION sp_pagar_remesa_agente_fraccion(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_fraccion BIGINT,
    p_id_agente BIGINT,
    p_nro_operacion VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa RECORD;
    v_fraccion RECORD;
    v_agente RECORD;
    v_turno RECORD;
    v_pendientes INTEGER;
    v_monto_fraccion NUMERIC(12,2);
    v_monto_debito_cuenta NUMERIC(12,2);
    v_id_transaccion_agente BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empleado no encontrado o empresa no válida.');
    END IF;

    -- Validar que exista caja ABIERTA hoy en la sucursal activa (RN-CAJA-13: aplica a todas las formas de pago)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        IF EXISTS (
            SELECT 1 FROM cajas c
            WHERE c.id_empresa = v_empresa
              AND c.id_sucursal = v_sucursal
              AND c.estado = 'CERRADA'
              AND c.fecha_apertura::date = CURRENT_DATE
        ) THEN
            RETURN json_build_object('exito', false, 'mensaje', 'La caja de esta sucursal ya fue cerrada hoy. No se permite pagar remesas.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Debe existir una caja abierta hoy en esta sucursal para pagar remesas.');
        END IF;
    END IF;

    -- Validar obligatoriedad del número de operación
    IF p_nro_operacion IS NULL OR TRIM(p_nro_operacion) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación es obligatorio para pagos vía Agente.');
    END IF;

    -- 2. Validar remesa principal
    SELECT * INTO v_remesa FROM remesas WHERE id_remesa = p_id_remesa;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;
    IF v_remesa.estado = 'COBRADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa ya se encuentra completamente cobrada.');
    END IF;
    IF v_remesa.estado = 'ANULADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa está anulada.');
    END IF;

    -- 3. Validar fracción
    SELECT * INTO v_fraccion 
    FROM remesas_fracciones 
    WHERE id_fraccion = p_id_fraccion AND id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Fracción no encontrada.');
    END IF;
    IF v_fraccion.estado = 'PAGADA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta fracción ya ha sido pagada.');
    END IF;

    -- Control anti-duplicados a nivel de remesas no anuladas
    IF EXISTS (
        SELECT 1 FROM remesas
        WHERE TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado != 'ANULADA'
          AND id_remesa != p_id_remesa
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El número de operación ya fue registrado previamente en otra remesa.');
    END IF;

    -- 4. Validar agente bancario
    IF p_id_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar un agente bancario.');
    END IF;

    SELECT * INTO v_agente FROM agentes_bancarios WHERE id_agente = p_id_agente AND activo = true;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Agente bancario no encontrado o inactivo.');
    END IF;

    IF v_agente.id_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente bancario no pertenece a su empresa.');
    END IF;

    -- 5. Validar turno abierto del agente
    SELECT * INTO v_turno
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    ORDER BY fecha_apertura DESC LIMIT 1;

    IF NOT FOUND OR v_turno.id_turno_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no tiene un turno abierto. Debe aperturar turno antes de operar.');
    END IF;

    -- 6. Calcular monto de fracción y monto a debitar (Multi-divisa)
    v_monto_fraccion := v_fraccion.monto;

    IF v_agente.moneda::VARCHAR = v_remesa.moneda_pago::VARCHAR THEN
        v_monto_debito_cuenta := v_monto_fraccion;
    ELSIF v_agente.moneda::VARCHAR = 'PEN' AND v_remesa.moneda_pago::VARCHAR = 'USD' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion * COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSIF v_agente.moneda::VARCHAR = 'USD' AND v_remesa.moneda_pago::VARCHAR = 'PEN' THEN
        v_monto_debito_cuenta := ROUND(v_monto_fraccion / COALESCE(NULLIF(v_remesa.tipo_cambio, 0), 1), 2);
    ELSE
        v_monto_debito_cuenta := v_monto_fraccion;
    END IF;

    -- 7. Insertar en transacciones_agente con id_tipo_transaccion = 42
    INSERT INTO transacciones_agente (
        id_turno_agente,
        id_agente,
        id_tipo_transaccion,
        id_remesa,
        fecha_tran,
        nro_cuenta,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        monto_cuenta_ing,
        monto_cuenta_sal,
        monto_efectivo_ing,
        monto_efectivo_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_turno.id_turno_agente,
        p_id_agente,
        42,
        p_id_remesa,
        NOW(),
        v_agente.numero_cuenta,
        TRIM(p_nro_operacion),
        'EGRESO',
        0.00,
        v_monto_debito_cuenta,
        0.00,
        v_monto_debito_cuenta,
        0.00,
        0.00,
        'Pago fracción ' || v_fraccion.numero_parte || ' de remesa ' || v_remesa.codigo_remesa,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 8. Descontar saldo de la cuenta del agente
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_turno_agente = v_turno.id_turno_agente;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_debito_cuenta,
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_agente = p_id_agente;

    -- 9. Actualizar la fracción y enlazar id_transaccion_agente
    UPDATE remesas_fracciones
    SET estado = 'PAGADA',
        id_transaccion_agente = v_id_transaccion_agente,
        fecha_pago = NOW(),
        updated_at = NOW()
    WHERE id_fraccion = p_id_fraccion;

    -- 10. Evaluar estado de remesa madre
    SELECT COUNT(*) INTO v_pendientes 
    FROM remesas_fracciones 
    WHERE id_remesa = p_id_remesa AND estado = 'PENDIENTE';

    IF v_pendientes > 0 THEN
        UPDATE remesas 
        SET estado = 'COBRADA_PARCIALMENTE',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            updated_at = NOW()
        WHERE id_remesa = p_id_remesa;
    ELSE
        UPDATE remesas 
        SET estado = 'COBRADA',
            id_sucursal_entrega = v_sucursal,
            entregado_por = v_empleado,
            fecha_entrega = NOW(),
            updated_at = NOW(),
            origen_pago = 'AGENTE',
            nro_operacion = TRIM(p_nro_operacion)
        WHERE id_remesa = p_id_remesa;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Fracción pagada vía agente correctamente.', 
        'id_transaccion_agente', v_id_transaccion_agente,
        'monto_pagado', v_monto_fraccion,
        'monto_debitado', v_monto_debito_cuenta
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente_fraccion(UUID, BIGINT, BIGINT, BIGINT, VARCHAR) TO anon;
GRANT EXECUTE ON FUNCTION sp_pagar_remesa_agente_fraccion(UUID, BIGINT, BIGINT, BIGINT, VARCHAR) TO authenticated;

-- ============================================================================
-- fn_generar_codigo_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_generar_codigo_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_generar_codigo_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_set_codigo_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_set_codigo_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_set_codigo_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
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
-- sp_registrar_voucher_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_voucher_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_voucher_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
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
-- sp_actualizar_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_actualizar_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_actualizar_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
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
    p_otros_gastos numeric(12,2),
    p_modo_entrega modo_entrega_remesa,
    p_id_cuenta_cliente bigint,
    p_id_billetera_digital bigint,
    p_observacion text,
    p_moneda_pago varchar,
    p_tipo_cambio numeric(10,4),
    p_datos_pago_edicion text
) RETURNS json AS $$
DECLARE
    v_empleado bigint;
    v_estado estado_remesa;
    v_id_sucursal_origen bigint;
    v_id_empresa bigint;
BEGIN
    -- Validar token y obtener ID del empleado
    SELECT id_empleado INTO v_empleado
    FROM fn_validar_token(p_token);

    -- Verificar que la remesa existe y su estado
    SELECT estado, id_sucursal_origen, id_empresa
    INTO v_estado, v_id_sucursal_origen, v_id_empresa
    FROM remesas
    WHERE id_remesa = p_id_remesa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Remesa no encontrada.');
    END IF;

    -- Validar que la caja de la sucursal origen se encuentre ABIERTA hoy (RN-CAJA-13)
    IF NOT EXISTS (
        SELECT 1 FROM cajas c
        WHERE c.id_empresa = v_id_empresa
          AND c.id_sucursal = v_id_sucursal_origen
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
    ) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se puede editar la remesa porque la caja de la sucursal ya fue cerrada o no se encuentra abierta hoy.');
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
        otros_gastos = p_otros_gastos,
        modo_entrega = p_modo_entrega,
        id_cuenta_cliente = p_id_cuenta_cliente,
        id_billetera_digital = p_id_billetera_digital,
        observacion = p_observacion,
        moneda_pago = p_moneda_pago,
        tipo_cambio = p_tipo_cambio,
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
-- sp_obtener_datos_ticket_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_datos_ticket_remesa (Fuente: crud_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_datos_ticket_remesa (Fuente más reciente: src\database\crud_remesas.sql)
-- ============================================================================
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
            r.id_empresa,
            r.id_sucursal_origen,
            r.id_sucursal_destino,
            r.id_sucursal_entrega,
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
-- END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- MÓDULO 4: CONSOLA MAESTRA DE REMESAS, LIQUIDEZ Y BÚSQUEDA HISTÓRICA (MOD-05)
-- Reglas de Negocio: RN-REM-06, RN-REM-07, RN-REM-08, RN-REM-09
-- ============================================================================

-- 1. Asegurar estado 'VENCIDA' en el ENUM estado_remesa (RN-REM-07)
DO $$
BEGIN
    ALTER TYPE estado_remesa ADD VALUE IF NOT EXISTS 'VENCIDA';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ----------------------------------------------------------------------------
-- 2. sp_marcar_remesas_vencidas_30dias (RN-REM-07)
-- Marca automáticamente como VENCIDA toda remesa con más de 30 días sin cobrar
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_marcar_remesas_vencidas_30dias(
    p_id_empresa BIGINT
) RETURNS INT AS $function$
DECLARE
    v_afectadas INT := 0;
BEGIN
    UPDATE remesas
    SET estado = 'VENCIDA',
        updated_at = now()
    WHERE id_empresa = p_id_empresa
      AND estado IN ('REGISTRADA', 'COBRADA_PARCIALMENTE')
      AND fecha_creacion < (now() - INTERVAL '30 days');

    GET DIAGNOSTICS v_afectadas = ROW_COUNT;
    RETURN v_afectadas;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_marcar_remesas_vencidas_30dias(BIGINT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. sp_reactivar_remesa_vencida (RN-REM-07)
-- Permite exclusivamente al Administrador o Supervisor reactivar una remesa vencida
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_reactivar_remesa_vencida(
    p_token UUID,
    p_id_remesa BIGINT,
    p_motivo TEXT
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_admin_nombre VARCHAR;
    v_remesa RECORD;
    v_nuevo_estado estado_remesa;
    v_tiene_fracciones_pagadas BOOLEAN := false;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol, TRIM(e.nombres || ' ' || COALESCE(e.apellidos, ''))
    INTO v_empresa, v_rol, v_admin_nombre
    FROM empleados e 
    WHERE e.id_empleado = v_empleado;

    -- 2. Validar rol de supervisor/admin
    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden reactivar remesas vencidas.');
    END IF;

    IF TRIM(COALESCE(p_motivo, '')) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El motivo de reactivación es obligatorio.');
    END IF;

    -- 3. Buscar remesa
    SELECT * INTO v_remesa
    FROM remesas
    WHERE id_remesa = p_id_remesa AND id_empresa = v_empresa;

    IF v_remesa.id_remesa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa no existe o no pertenece a tu empresa.');
    END IF;

    IF v_remesa.estado != 'VENCIDA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La remesa no se encuentra en estado VENCIDA (Estado actual: ' || v_remesa.estado || ').');
    END IF;

    -- 4. Determinar si vuelve a REGISTRADA o a COBRADA_PARCIALMENTE
    SELECT EXISTS (
        SELECT 1 FROM remesas_fracciones 
        WHERE id_remesa = p_id_remesa AND estado = 'PAGADO'
    ) INTO v_tiene_fracciones_pagadas;

    IF v_tiene_fracciones_pagadas THEN
        v_nuevo_estado := 'COBRADA_PARCIALMENTE';
    ELSE
        v_nuevo_estado := 'REGISTRADA';
    END IF;

    -- 5. Actualizar remesa
    UPDATE remesas
    SET estado = v_nuevo_estado,
        observacion = COALESCE(observacion, '') || E'\n[Reactivada el ' || to_char(now(), 'DD/MM/YYYY HH24:MI') || ' por ' || v_admin_nombre || '. Motivo: ' || p_motivo || ']',
        updated_at = now()
    WHERE id_remesa = p_id_remesa;

    -- 6. Auditoría inmutable
    INSERT INTO auditoria_sesiones (
        id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion
    ) VALUES (
        v_empleado, v_empresa, 'REACTIVACION_REMESA_VENCIDA', 'HISTORIAL_REMESAS', 'ADMIN_PANEL',
        'Reactivación de remesa #' || v_remesa.codigo_remesa || ' a estado ' || v_nuevo_estado || ' por ' || v_admin_nombre || '. Motivo: ' || p_motivo
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Remesa reactivada exitosamente.',
        'id_remesa', p_id_remesa,
        'codigo_remesa', v_remesa.codigo_remesa,
        'nuevo_estado', v_nuevo_estado
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_reactivar_remesa_vencida(UUID, BIGINT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. sp_obtener_remesas_hoy_por_sucursal (Pestaña 1: Captación de Hoy)
-- Desempeño de recaudación del día agrupado por sucursal de origen
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_obtener_remesas_hoy_por_sucursal(
    p_token UUID
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_sucursales JSON;
    v_totales RECORD;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Agrupado por cada sucursal activa
    SELECT json_agg(t_row) INTO v_sucursales
    FROM (
        SELECT 
            s.id_sucursal,
            s.nombre AS nombre_sucursal,
            s.direccion,
            s.telefono,
            COUNT(r.id_remesa)::INT AS cantidad_remesas,
            COALESCE(SUM(
                CASE 
                    WHEN r.moneda = 'USD' THEN ROUND(r.monto * COALESCE(r.tipo_cambio, 1.0000), 2)
                    ELSE r.monto 
                END
            ), 0.00)::NUMERIC(12,2) AS total_monto_pen,
            COALESCE(SUM(CASE WHEN r.moneda = 'USD' THEN r.monto ELSE 0.00 END), 0.00)::NUMERIC(12,2) AS total_monto_usd,
            COALESCE(SUM(r.comision), 0.00)::NUMERIC(12,2) AS total_comisiones_pen,
            COALESCE(SUM(r.otros_gastos), 0.00)::NUMERIC(12,2) AS total_otros_gastos_pen,
            -- Desglose por modo de entrega
            COUNT(r.id_remesa) FILTER (WHERE r.modo_entrega = 'EFECTIVO')::INT AS count_efectivo,
            COUNT(r.id_remesa) FILTER (WHERE r.modo_entrega = 'CUENTA_BANCARIA')::INT AS count_cuenta_bancaria,
            COUNT(r.id_remesa) FILTER (WHERE r.modo_entrega = 'BILLETERA_DIGITAL')::INT AS count_billetera,
            COALESCE(SUM(r.monto) FILTER (WHERE r.modo_entrega = 'EFECTIVO'), 0.00)::NUMERIC(12,2) AS monto_efectivo,
            COALESCE(SUM(r.monto) FILTER (WHERE r.modo_entrega IN ('CUENTA_BANCARIA', 'BILLETERA_DIGITAL')), 0.00)::NUMERIC(12,2) AS monto_bancos_billeteras
        FROM sucursales s
        LEFT JOIN remesas r ON r.id_sucursal_origen = s.id_sucursal 
                           AND r.id_empresa = v_empresa 
                           AND r.fecha_creacion::date = CURRENT_DATE
                           AND r.estado != 'ANULADA'
        WHERE s.id_empresa = v_empresa AND s.activo = true
        GROUP BY s.id_sucursal, s.nombre, s.direccion, s.telefono
        ORDER BY total_monto_pen DESC, s.nombre ASC
    ) t_row;

    -- Totales globales consolidados
    SELECT 
        COUNT(r.id_remesa)::INT AS total_remesas_dia,
        COALESCE(SUM(
            CASE 
                WHEN r.moneda = 'USD' THEN ROUND(r.monto * COALESCE(r.tipo_cambio, 1.0000), 2)
                ELSE r.monto 
            END
        ), 0.00)::NUMERIC(12,2) AS total_volumen_pen,
        COALESCE(SUM(CASE WHEN r.moneda = 'USD' THEN r.monto ELSE 0.00 END), 0.00)::NUMERIC(12,2) AS total_volumen_usd,
        COALESCE(SUM(r.comision), 0.00)::NUMERIC(12,2) AS total_comisiones,
        COALESCE(SUM(r.otros_gastos), 0.00)::NUMERIC(12,2) AS total_otros_gastos
    INTO v_totales
    FROM remesas r
    WHERE r.id_empresa = v_empresa 
      AND r.fecha_creacion::date = CURRENT_DATE
      AND r.estado != 'ANULADA';

    RETURN json_build_object(
        'exito', true,
        'fecha', CURRENT_DATE,
        'resumen_global', json_build_object(
            'total_remesas', COALESCE(v_totales.total_remesas_dia, 0),
            'total_volumen_pen', COALESCE(v_totales.total_volumen_pen, 0.00),
            'total_volumen_usd', COALESCE(v_totales.total_volumen_usd, 0.00),
            'total_comisiones', COALESCE(v_totales.total_comisiones, 0.00),
            'total_otros_gastos', COALESCE(v_totales.total_otros_gastos, 0.00)
        ),
        'sucursales', COALESCE(v_sucursales, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_remesas_hoy_por_sucursal(UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. sp_obtener_remesas_pendientes_cobertura (Pestaña 2: Liquidez y Cobertura)
-- Contrasta compromisos pendientes de pago vs efectivo de caja abierta hoy
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_obtener_remesas_pendientes_cobertura(
    p_token UUID
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_sucursales JSON;
    v_total_pasivo_red NUMERIC(12,2) := 0.00;
    v_total_efectivo_disponible NUMERIC(12,2) := 0.00;
    v_total_remesas_pendientes INT := 0;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Marcado preventivo de remesas con más de 30 días
    PERFORM sp_marcar_remesas_vencidas_30dias(v_empresa);

    -- Agrupado por cada sucursal de la empresa
    WITH pasivo_por_sucursal AS (
        SELECT 
            r.id_sucursal_destino AS id_sucursal,
            COUNT(r.id_remesa)::INT AS cantidad_pendientes,
            -- Pasivo residual real en Soles (monto - fracciones ya pagadas)
            COALESCE(SUM(
                CASE 
                    WHEN r.moneda = 'USD' THEN 
                        ROUND((r.monto - COALESCE((SELECT SUM(rf.monto) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa AND rf.estado = 'PAGADO'), 0.00)) * COALESCE(r.tipo_cambio, 1.0000), 2)
                    ELSE 
                        (r.monto - COALESCE((SELECT SUM(rf.monto) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa AND rf.estado = 'PAGADO'), 0.00))
                END
            ), 0.00)::NUMERIC(12,2) AS pasivo_pendiente_pen,
            -- Aging: antigüedad de compromisos
            COUNT(r.id_remesa) FILTER (WHERE r.fecha_creacion::date = CURRENT_DATE)::INT AS aging_hoy,
            COUNT(r.id_remesa) FILTER (WHERE r.fecha_creacion::date < CURRENT_DATE AND r.fecha_creacion >= (CURRENT_DATE - INTERVAL '3 days'))::INT AS aging_1a3dias,
            COUNT(r.id_remesa) FILTER (WHERE r.fecha_creacion < (CURRENT_DATE - INTERVAL '3 days'))::INT AS aging_mas3dias,
            COALESCE(SUM(
                CASE WHEN r.moneda = 'USD' THEN ROUND(r.monto * COALESCE(r.tipo_cambio, 1.0000), 2) ELSE r.monto END
            ) FILTER (WHERE r.fecha_creacion < (CURRENT_DATE - INTERVAL '3 days')), 0.00)::NUMERIC(12,2) AS monto_aging_mas3dias
        FROM remesas r
        WHERE r.id_empresa = v_empresa 
          AND r.estado IN ('REGISTRADA', 'COBRADA_PARCIALMENTE')
        GROUP BY r.id_sucursal_destino
    ),
    caja_abierta_sucursal AS (
        SELECT DISTINCT ON (c.id_sucursal)
            c.id_sucursal,
            c.id_caja,
            c.id_empleado,
            TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS cajero_nombre,
            c.estado::VARCHAR AS estado_caja,
            c.fecha_apertura,
            -- Saldo estimado de efectivo actual en mano
            ROUND(COALESCE(
                (c.saldo_inicial_efectivo + 
                 COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0.00) +
                 COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) 
                           FROM remesas r 
                           WHERE r.id_empresa = c.id_empresa 
                             AND r.id_sucursal_origen = c.id_sucursal 
                             AND r.fecha_creacion::date = c.fecha_apertura::date 
                             AND r.estado != 'ANULADA' 
                             AND r.moneda = 'PEN'), 0.00) -
                 COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0.00)
                ), c.saldo_inicial_efectivo
            ), 2)::NUMERIC(12,2) AS saldo_efectivo_caja
        FROM cajas c
        JOIN empleados e ON e.id_empleado = c.id_empleado
        WHERE c.id_empresa = v_empresa 
          AND c.estado = 'ABIERTA' 
          AND c.fecha_apertura::date = CURRENT_DATE
        ORDER BY c.id_sucursal, c.fecha_apertura DESC
    )
    SELECT json_agg(t_row) INTO v_sucursales
    FROM (
        SELECT 
            s.id_sucursal,
            s.nombre AS nombre_sucursal,
            s.direccion,
            s.telefono,
            COALESCE(p.cantidad_pendientes, 0) AS cantidad_pendientes,
            COALESCE(p.pasivo_pendiente_pen, 0.00) AS pasivo_pendiente_pen,
            COALESCE(p.aging_hoy, 0) AS aging_hoy,
            COALESCE(p.aging_1a3dias, 0) AS aging_1a3dias,
            COALESCE(p.aging_mas3dias, 0) AS aging_mas3dias,
            COALESCE(p.monto_aging_mas3dias, 0.00) AS monto_aging_mas3dias,
            -- Datos de la caja abierta
            cb.id_caja,
            cb.cajero_nombre,
            COALESCE(cb.saldo_efectivo_caja, 0.00) AS saldo_efectivo_caja,
            (cb.id_caja IS NOT NULL) AS tiene_caja_abierta,
            -- Cobertura de efectivo
            CASE 
                WHEN COALESCE(p.pasivo_pendiente_pen, 0.00) = 0 THEN 100.0
                WHEN cb.id_caja IS NULL THEN 0.0
                ELSE ROUND((cb.saldo_efectivo_caja / p.pasivo_pendiente_pen) * 100, 1)
            END AS porcentaje_cobertura,
            -- Semáforo (RN-REM-08)
            CASE 
                WHEN COALESCE(p.pasivo_pendiente_pen, 0.00) = 0 THEN 'CUBIERTO'
                WHEN cb.id_caja IS NULL THEN 'SIN_CAJA'
                WHEN cb.saldo_efectivo_caja >= (p.pasivo_pendiente_pen * 1.20) THEN 'CUBIERTO' -- Verde
                WHEN cb.saldo_efectivo_caja >= p.pasivo_pendiente_pen THEN 'AJUSTADO'         -- Amarillo
                ELSE 'DEFICIT'                                                                 -- Rojo
            END AS semaforo_cobertura
        FROM sucursales s
        LEFT JOIN pasivo_por_sucursal p ON p.id_sucursal = s.id_sucursal
        LEFT JOIN caja_abierta_sucursal cb ON cb.id_sucursal = s.id_sucursal
        WHERE s.id_empresa = v_empresa AND s.activo = true
        ORDER BY 
            (COALESCE(p.pasivo_pendiente_pen, 0) > 0 AND (cb.id_caja IS NULL OR cb.saldo_efectivo_caja < p.pasivo_pendiente_pen)) DESC,
            p.pasivo_pendiente_pen DESC,
            s.nombre ASC
    ) t_row;

    -- Consolidado general de la empresa
    SELECT 
        COALESCE(SUM(
            CASE 
                WHEN r.moneda = 'USD' THEN ROUND((r.monto - COALESCE((SELECT SUM(rf.monto) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa AND rf.estado = 'PAGADO'), 0.00)) * COALESCE(r.tipo_cambio, 1.0000), 2)
                ELSE (r.monto - COALESCE((SELECT SUM(rf.monto) FROM remesas_fracciones rf WHERE rf.id_remesa = r.id_remesa AND rf.estado = 'PAGADO'), 0.00))
            END
        ), 0.00)::NUMERIC(12,2),
        COUNT(r.id_remesa)::INT
    INTO v_total_pasivo_red, v_total_remesas_pendientes
    FROM remesas r
    WHERE r.id_empresa = v_empresa 
      AND r.estado IN ('REGISTRADA', 'COBRADA_PARCIALMENTE');

    RETURN json_build_object(
        'exito', true,
        'resumen_red', json_build_object(
            'total_pasivo_pendiente_pen', v_total_pasivo_red,
            'total_remesas_pendientes', v_total_remesas_pendientes
        ),
        'sucursales', COALESCE(v_sucursales, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_remesas_pendientes_cobertura(UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. sp_obtener_matriz_rutas_remesas (Pestaña 3: Matriz de Rutas)
-- Matriz de doble entrada (Origen vs Destino) para balanceo y flujos inter-sedes
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_obtener_matriz_rutas_remesas(
    p_token UUID,
    p_fecha_inicio DATE DEFAULT (CURRENT_DATE - INTERVAL '30 days')::DATE,
    p_fecha_fin DATE DEFAULT CURRENT_DATE
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_sucursales JSON;
    v_rutas JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- 1. Lista de sucursales activas de la empresa (cabeceras de filas y columnas)
    SELECT json_agg(json_build_object('id_sucursal', s.id_sucursal, 'nombre', s.nombre) ORDER BY s.nombre ASC)
    INTO v_sucursales
    FROM sucursales s
    WHERE s.id_empresa = v_empresa AND s.activo = true;

    -- 2. Conteo y volumen por cada par (Origen -> Destino)
    SELECT json_agg(t_row) INTO v_rutas
    FROM (
        SELECT 
            r.id_sucursal_origen,
            r.id_sucursal_destino,
            COUNT(r.id_remesa)::INT AS cantidad_remesas,
            COALESCE(SUM(
                CASE 
                    WHEN r.moneda = 'USD' THEN ROUND(r.monto * COALESCE(r.tipo_cambio, 1.0000), 2)
                    ELSE r.monto 
                END
            ), 0.00)::NUMERIC(12,2) AS total_monto_pen,
            COALESCE(SUM(r.comision), 0.00)::NUMERIC(12,2) AS total_comisiones_pen
        FROM remesas r
        WHERE r.id_empresa = v_empresa 
          AND r.fecha_creacion::date BETWEEN COALESCE(p_fecha_inicio, (CURRENT_DATE - INTERVAL '30 days')::DATE) AND COALESCE(p_fecha_fin, CURRENT_DATE)
          AND r.estado != 'ANULADA'
        GROUP BY r.id_sucursal_origen, r.id_sucursal_destino
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'fecha_inicio', COALESCE(p_fecha_inicio, (CURRENT_DATE - INTERVAL '30 days')::DATE),
        'fecha_fin', COALESCE(p_fecha_fin, CURRENT_DATE),
        'sucursales', COALESCE(v_sucursales, '[]'::json),
        'rutas', COALESCE(v_rutas, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_matriz_rutas_remesas(UUID, DATE, DATE) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. sp_buscar_remesas_avanzado (Pestaña 4: Buscador Histórico Avanzado, MOD-05)
-- Búsqueda multicriterio paginada con detalle expandible de fracciones y comprobantes
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_buscar_remesas_avanzado(
    p_token UUID,
    p_filtros JSONB DEFAULT '{}'::jsonb
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_codigo_remesa TEXT;
    v_busqueda_cliente TEXT;
    v_fecha_inicio DATE;
    v_fecha_fin DATE;
    v_estado TEXT;
    v_modo_entrega TEXT;
    v_id_sucursal_origen BIGINT;
    v_id_sucursal_destino BIGINT;
    v_monto_min NUMERIC;
    v_monto_max NUMERIC;
    v_limit INT;
    v_offset INT;
    v_total INT := 0;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Auto-marcado preventivo de remesas vencidas
    PERFORM sp_marcar_remesas_vencidas_30dias(v_empresa);

    -- Extraer parámetros del JSONB
    v_codigo_remesa := NULLIF(TRIM(p_filtros->>'codigo_remesa'), '');
    v_busqueda_cliente := NULLIF(TRIM(p_filtros->>'busqueda_cliente'), '');
    v_fecha_inicio := NULLIF(p_filtros->>'fecha_inicio', '')::DATE;
    v_fecha_fin := NULLIF(p_filtros->>'fecha_fin', '')::DATE;
    v_estado := NULLIF(TRIM(p_filtros->>'estado'), '');
    v_modo_entrega := NULLIF(TRIM(p_filtros->>'modo_entrega'), '');
    v_id_sucursal_origen := NULLIF(p_filtros->>'id_sucursal_origen', '')::BIGINT;
    v_id_sucursal_destino := NULLIF(p_filtros->>'id_sucursal_destino', '')::BIGINT;
    v_monto_min := NULLIF(p_filtros->>'monto_min', '')::NUMERIC;
    v_monto_max := NULLIF(p_filtros->>'monto_max', '')::NUMERIC;
    v_limit := COALESCE(NULLIF(p_filtros->>'limit', '')::INT, 50);
    v_offset := COALESCE(NULLIF(p_filtros->>'offset', '')::INT, 0);

    -- Contar total de registros coincidentes
    SELECT COUNT(*)::INT INTO v_total
    FROM remesas r
    JOIN clientes rem ON rem.id_cliente = r.id_remitente
    JOIN clientes ben ON ben.id_cliente = r.id_beneficiario
    WHERE r.id_empresa = v_empresa
      AND (v_codigo_remesa IS NULL OR r.codigo_remesa ILIKE '%' || v_codigo_remesa || '%')
      AND (v_busqueda_cliente IS NULL OR (
          rem.numero_documento ILIKE '%' || v_busqueda_cliente || '%' OR
          ben.numero_documento ILIKE '%' || v_busqueda_cliente || '%' OR
          (COALESCE(rem.nombres, '') || ' ' || COALESCE(rem.apellidos, '')) ILIKE '%' || v_busqueda_cliente || '%' OR
          (COALESCE(ben.nombres, '') || ' ' || COALESCE(ben.apellidos, '')) ILIKE '%' || v_busqueda_cliente || '%'
      ))
      AND (v_fecha_inicio IS NULL OR r.fecha_creacion::date >= v_fecha_inicio)
      AND (v_fecha_fin IS NULL OR r.fecha_creacion::date <= v_fecha_fin)
      AND (v_estado IS NULL OR v_estado = 'TODOS' OR r.estado::TEXT = v_estado)
      AND (v_modo_entrega IS NULL OR v_modo_entrega = 'TODOS' OR r.modo_entrega::TEXT = v_modo_entrega)
      AND (v_id_sucursal_origen IS NULL OR r.id_sucursal_origen = v_id_sucursal_origen)
      AND (v_id_sucursal_destino IS NULL OR r.id_sucursal_destino = v_id_sucursal_destino)
      AND (v_monto_min IS NULL OR r.monto >= v_monto_min)
      AND (v_monto_max IS NULL OR r.monto <= v_monto_max);

    -- Consultar página de registros con detalle completo
    SELECT json_agg(t_row) INTO v_resultado
    FROM (
        SELECT 
            r.id_remesa,
            r.codigo_remesa,
            r.fecha_creacion,
            r.fecha_entrega,
            r.monto,
            r.comision,
            r.otros_gastos,
            r.moneda,
            r.moneda_pago,
            r.tipo_cambio,
            r.estado::VARCHAR AS estado,
            r.modo_entrega::VARCHAR AS modo_entrega,
            r.origen_pago::VARCHAR AS origen_pago,
            r.observacion,
            -- Remitente
            json_build_object(
                'id_cliente', rem.id_cliente,
                'nombre_completo', TRIM(COALESCE(rem.nombres, '') || ' ' || COALESCE(rem.apellidos, '')),
                'numero_documento', rem.numero_documento,
                'telefono', COALESCE(rem.telefono_fijo, (SELECT bd.numero_telefono FROM billeteras_digitales bd WHERE bd.id_cliente = rem.id_cliente LIMIT 1), '')
            ) AS remitente,
            -- Beneficiario
            json_build_object(
                'id_cliente', ben.id_cliente,
                'nombre_completo', TRIM(COALESCE(ben.nombres, '') || ' ' || COALESCE(ben.apellidos, '')),
                'numero_documento', ben.numero_documento,
                'telefono', COALESCE(ben.telefono_fijo, (SELECT bd.numero_telefono FROM billeteras_digitales bd WHERE bd.id_cliente = ben.id_cliente LIMIT 1), '')
            ) AS beneficiario,
            -- Sucursales
            so.nombre AS sucursal_origen_nombre,
            sd.nombre AS sucursal_destino_nombre,
            se.nombre AS sucursal_entrega_nombre,
            -- Empleados
            TRIM(COALESCE(ec.nombres, '') || ' ' || COALESCE(ec.apellidos, '')) AS creado_por_nombre,
            TRIM(COALESCE(ee.nombres, '') || ' ' || COALESCE(ee.apellidos, '')) AS entregado_por_nombre,
            -- Fracciones pagadas o pendientes
            COALESCE((
                SELECT json_agg(
                    json_build_object(
                        'id_fraccion', rf.id_fraccion,
                        'numero_parte', rf.numero_parte,
                        'monto', rf.monto,
                        'estado', rf.estado::VARCHAR,
                        'fecha_pago', rf.fecha_pago
                    ) ORDER BY rf.numero_parte ASC
                )
                FROM remesas_fracciones rf 
                WHERE rf.id_remesa = r.id_remesa
            ), '[]'::json) AS fracciones,
            -- Vouchers adjuntos
            COALESCE((
                SELECT json_agg(
                    json_build_object(
                        'id_voucher', v.id_voucher,
                        'url', v.imagen_url,
                        'tipo', COALESCE(v.nro_cuenta, 'Operación'),
                        'created_at', v.created_at
                    ) ORDER BY v.created_at DESC
                )
                FROM vouchers v 
                WHERE v.id_remesa = r.id_remesa
            ), '[]'::json) AS vouchers,
            -- Comprobantes fiscales vinculados
            COALESCE((
                SELECT json_agg(
                    json_build_object(
                        'id_comprobante', comp.id_comprobante,
                        'serie_numero', comp.serie || '-' || comp.correlativo,
                        'tipo_comprobante', tc.nombre,
                        'total', comp.monto_total,
                        'estado', comp.estado::VARCHAR
                    ) ORDER BY comp.created_at DESC
                )
                FROM comprobantes comp
                LEFT JOIN tipo_comprobante tc ON tc.id_tipo_comprobante = comp.id_tipo_comprobante
                WHERE comp.id_remesa = r.id_remesa
            ), '[]'::json) AS comprobantes
        FROM remesas r
        JOIN clientes rem ON rem.id_cliente = r.id_remitente
        JOIN clientes ben ON ben.id_cliente = r.id_beneficiario
        JOIN sucursales so ON so.id_sucursal = r.id_sucursal_origen
        JOIN sucursales sd ON sd.id_sucursal = r.id_sucursal_destino
        LEFT JOIN sucursales se ON se.id_sucursal = r.id_sucursal_entrega
        LEFT JOIN empleados ec ON ec.id_empleado = r.creado_por
        LEFT JOIN empleados ee ON ee.id_empleado = r.entregado_por
        WHERE r.id_empresa = v_empresa
          AND (v_codigo_remesa IS NULL OR r.codigo_remesa ILIKE '%' || v_codigo_remesa || '%')
          AND (v_busqueda_cliente IS NULL OR (
              rem.numero_documento ILIKE '%' || v_busqueda_cliente || '%' OR
              ben.numero_documento ILIKE '%' || v_busqueda_cliente || '%' OR
              (COALESCE(rem.nombres, '') || ' ' || COALESCE(rem.apellidos, '')) ILIKE '%' || v_busqueda_cliente || '%' OR
              (COALESCE(ben.nombres, '') || ' ' || COALESCE(ben.apellidos, '')) ILIKE '%' || v_busqueda_cliente || '%'
          ))
          AND (v_fecha_inicio IS NULL OR r.fecha_creacion::date >= v_fecha_inicio)
          AND (v_fecha_fin IS NULL OR r.fecha_creacion::date <= v_fecha_fin)
          AND (v_estado IS NULL OR v_estado = 'TODOS' OR r.estado::TEXT = v_estado)
          AND (v_modo_entrega IS NULL OR v_modo_entrega = 'TODOS' OR r.modo_entrega::TEXT = v_modo_entrega)
          AND (v_id_sucursal_origen IS NULL OR r.id_sucursal_origen = v_id_sucursal_origen)
          AND (v_id_sucursal_destino IS NULL OR r.id_sucursal_destino = v_id_sucursal_destino)
          AND (v_monto_min IS NULL OR r.monto >= v_monto_min)
          AND (v_monto_max IS NULL OR r.monto <= v_monto_max)
        ORDER BY r.fecha_creacion DESC
        LIMIT v_limit OFFSET v_offset
    ) t_row;

    RETURN json_build_object(
        'exito', true,
        'total', v_total,
        'limit', v_limit,
        'offset', v_offset,
        'remesas', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_buscar_remesas_avanzado(UUID, JSONB) TO anon, authenticated;

