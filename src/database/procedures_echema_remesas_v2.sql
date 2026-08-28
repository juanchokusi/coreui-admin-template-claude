-- ============================================================================
-- sp_echema_remesas_v2.sql
-- Procedimientos almacenados para el sistema de remesas
-- ============================================================================

-- Función para buscar clientes por DNI/Documento, Teléfono (Billetera) o Número de Cuenta
CREATE OR REPLACE FUNCTION sp_buscar_cliente(p_termino VARCHAR, p_tipo_busqueda VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente UUID,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON
) AS $$
DECLARE
    v_id_cliente UUID;
BEGIN
    -- 1. Identificar el cliente según el criterio de búsqueda para aprovechar índices
    IF p_tipo_busqueda = 'DNI' THEN
        SELECT c.id_cliente INTO v_id_cliente
        FROM clientes c
        WHERE c.numero_documento = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'TELEFONO' THEN
        SELECT bd.id_cliente INTO v_id_cliente
        FROM billeteras_digitales bd
        WHERE bd.numero_telefono = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'CUENTA' THEN
        SELECT cc.id_cliente INTO v_id_cliente
        FROM cuentas_cliente cc
        WHERE cc.numero_cuenta = p_termino
        LIMIT 1;
    END IF;

    -- 2. Si encontramos el cliente, retornamos su información estructurada
    IF v_id_cliente IS NOT NULL THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, 
            c.tipo_documento, 
            c.numero_documento, 
            c.nombres, 
            c.apellidos, 
            (
                SELECT COALESCE(json_agg(
                    json_build_object('id_cuenta', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)
                ), '[]'::json)
                FROM cuentas_cliente cc 
                JOIN bancos b ON cc.id_banco = b.id_banco
                WHERE cc.id_cliente = c.id_cliente
            ) AS cuentas,
            (
                SELECT COALESCE(json_agg(
                    json_build_object('id_billetera', bd.id_billetera, 'numero_telefono', bd.numero_telefono, 'id_banco', bd.id_banco, 'abreviatura_banco', b.abreviatura)
                ), '[]'::json)
                FROM billeteras_digitales bd 
                JOIN bancos b ON bd.id_banco = b.id_banco
                WHERE bd.id_cliente = c.id_cliente
            ) AS billeteras
        FROM clientes c
        WHERE c.id_cliente = v_id_cliente;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Función para registrar una remesa (INSERT)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_remesa(
    p_token UUID,
    p_id_remitente UUID,
    p_id_beneficiario UUID,
    p_id_sucursal_origen UUID,
    p_id_sucursal_destino UUID,
    p_monto NUMERIC,
    p_comision NUMERIC,
    p_modo_entrega VARCHAR,
    p_id_cuenta_cliente UUID DEFAULT NULL,
    p_id_billetera_digital UUID DEFAULT NULL,
    p_observacion VARCHAR DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_empleado UUID;
    v_empresa  UUID;
    v_id_remesa UUID;
BEGIN
    -- Validamos sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Insertamos el registro
    INSERT INTO remesas (
        id_empresa, id_remitente, id_beneficiario, 
        id_sucursal_origen, id_sucursal_destino, 
        monto, comision, modo_entrega, 
        id_cuenta_cliente, id_billetera_digital, 
        observacion, created_by
    ) VALUES (
        v_empresa, p_id_remitente, p_id_beneficiario, 
        p_id_sucursal_origen, p_id_sucursal_destino, 
        p_monto, p_comision, p_modo_entrega::modo_entrega_remesa, 
        p_id_cuenta_cliente, p_id_billetera_digital, 
        p_observacion, v_empleado
    )
    RETURNING id_remesa INTO v_id_remesa;

    RETURN v_id_remesa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_remesas_dia.sql
-- Función para listar remesas del día por sucursal de origen o destino
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_remesas_dia(
    p_token UUID
) RETURNS TABLE (
    id_remesa UUID,
    hora VARCHAR,
    remitente_nombre VARCHAR,
    beneficiario_nombre VARCHAR,
    origen VARCHAR,
    destino VARCHAR,
    monto NUMERIC(12,2),
    comision NUMERIC(12,2),
    usuario VARCHAR,
    estado VARCHAR,
    modo_entrega VARCHAR,
    numero_cuenta VARCHAR,
    numero_billetera VARCHAR,
    observacion VARCHAR
) AS $$
DECLARE
    v_empleado UUID;
    v_sucursal UUID;
BEGIN
    -- Validar sesión y obtener empleado y sucursal
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;
    
    RETURN QUERY
    SELECT 
        r.id_remesa,
        to_char(r.created_at, 'HH24:MI')::VARCHAR AS hora,
        (c_rem.nombres || ' ' || c_rem.apellidos)::VARCHAR AS remitente_nombre,
        (c_ben.nombres || ' ' || c_ben.apellidos)::VARCHAR AS beneficiario_nombre,
        s_ori.nombre::VARCHAR AS origen,
        s_des.nombre::VARCHAR AS destino,
        r.monto,
        r.comision,
        (emp.nombres || ' ' || emp.apellidos)::VARCHAR AS usuario,
        r.estado::VARCHAR AS estado,
        r.modo_entrega::VARCHAR AS modo_entrega,
        COALESCE(cc.numero_cuenta, '-')::VARCHAR AS numero_cuenta,
        COALESCE(bd.numero_telefono, '-')::VARCHAR AS numero_billetera,
        COALESCE(r.observacion, 'Ninguna')::VARCHAR AS observacion
    FROM remesas r
    JOIN clientes c_rem ON r.id_remitente = c_rem.id_cliente
    JOIN clientes c_ben ON r.id_beneficiario = c_ben.id_cliente
    JOIN sucursales s_ori ON r.id_sucursal_origen = s_ori.id_sucursal
    JOIN sucursales s_des ON r.id_sucursal_destino = s_des.id_sucursal
    JOIN empleados emp ON r.created_by = emp.id_empleado
    LEFT JOIN cuentas_cliente cc ON r.id_cuenta_cliente = cc.id_cuenta_cliente
    LEFT JOIN billeteras_digitales bd ON r.id_billetera_digital = bd.id_billetera
    WHERE DATE(r.created_at) = CURRENT_DATE
      AND (r.id_sucursal_origen = v_sucursal OR r.id_sucursal_destino = v_sucursal)
    ORDER BY r.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ----------------------------------------------------------------------------
-- 4) PROCEDIMIENTOS Y FUNCIONES
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_crear_cliente_rapido(
    p_tipo_documento tipo_documento_cliente,
    p_numero_documento VARCHAR,
    p_nombres VARCHAR,
    p_apellidos VARCHAR,
    p_telefono VARCHAR DEFAULT NULL,
    p_id_banco_billetera UUID DEFAULT NULL,
    p_nro_cuenta VARCHAR DEFAULT NULL,
    p_id_banco_cuenta UUID DEFAULT NULL,
    p_created_by UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_id_cliente UUID;
BEGIN
    -- 1. Insertar el cliente
    INSERT INTO clientes(tipo_documento, numero_documento, nombres, apellidos, created_by, updated_by)
    VALUES (p_tipo_documento, p_numero_documento, p_nombres, p_apellidos, p_created_by, p_created_by)
    RETURNING id_cliente INTO v_id_cliente;

    -- 2. Insertar billetera si hay teléfono y banco
    IF p_telefono IS NOT NULL AND p_telefono <> '' AND p_id_banco_billetera IS NOT NULL THEN
        INSERT INTO billeteras_digitales(id_cliente, id_banco, numero_telefono, created_by, updated_by)
        VALUES (v_id_cliente, p_id_banco_billetera, p_telefono, p_created_by, p_created_by);
    END IF;

    -- 3. Insertar cuenta si hay número de cuenta y banco
    IF p_nro_cuenta IS NOT NULL AND p_nro_cuenta <> '' AND p_id_banco_cuenta IS NOT NULL THEN
        INSERT INTO cuentas_cliente(id_cliente, id_banco, numero_cuenta, created_by, updated_by)
        VALUES (v_id_cliente, p_id_banco_cuenta, p_nro_cuenta, p_created_by, p_created_by);
    END IF;

    RETURN v_id_cliente;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
