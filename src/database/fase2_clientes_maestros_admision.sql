-- ============================================================================
-- FASE 2: Padrón de Clientes Maestro y Control de Admisión/Bloqueo por Empresa
-- Regla de Negocio: RN-NAT-02 (Aislamiento por Naturaleza)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tabla de Admisión y Control de Clientes por Empresa
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empresa_cliente (
    id_empresa_cliente bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa         bigint NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    id_cliente         bigint NOT NULL REFERENCES clientes(id_cliente) ON DELETE CASCADE,
    estado             varchar(20) NOT NULL DEFAULT 'ACTIVO',
    observaciones      text,
    updated_by         bigint REFERENCES empleados(id_empleado),
    created_at         timestamp NOT NULL DEFAULT now(),
    updated_at         timestamp NOT NULL DEFAULT now(),
    CONSTRAINT uq_empresa_cliente UNIQUE (id_empresa, id_cliente),
    CONSTRAINT chk_empresa_cliente_estado CHECK (estado IN ('ACTIVO', 'BLOQUEADO', 'OBSERVADO'))
);

CREATE INDEX IF NOT EXISTS idx_empresa_cliente_empresa ON empresa_cliente(id_empresa);
CREATE INDEX IF NOT EXISTS idx_empresa_cliente_cliente ON empresa_cliente(id_cliente);

COMMENT ON TABLE empresa_cliente IS 'Control local de admisión, bloqueo y observaciones de clientes por empresa (RN-NAT-02).';

-- ----------------------------------------------------------------------------
-- 2. Procedimiento para cambiar estado / admisión de un cliente en la empresa activa
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_cambiar_estado_cliente_empresa(
    p_token UUID,
    p_id_cliente BIGINT,
    p_estado VARCHAR,
    p_observaciones TEXT DEFAULT NULL
) RETURNS JSON AS $$
#variable_conflict use_column
DECLARE
    v_empleado BIGINT;
    v_empresa  BIGINT;
    v_rol      VARCHAR;
    v_res_estado VARCHAR;
BEGIN
    SET search_path = public, extensions;

    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT emp.id_empresa, emp.rol INTO v_empresa, v_rol FROM empleados emp WHERE emp.id_empleado = v_empleado;

    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no vinculada a una empresa válida.');
    END IF;

    -- 2. Validar estado permitido
    p_estado := UPPER(TRIM(p_estado));
    IF p_estado NOT IN ('ACTIVO', 'BLOQUEADO', 'OBSERVADO') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Estado no válido. Valores permitidos: ACTIVO, BLOQUEADO, OBSERVADO.');
    END IF;

    -- 3. Validar existencia del cliente
    IF NOT EXISTS (SELECT 1 FROM clientes WHERE id_cliente = p_id_cliente) THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El cliente especificado no existe.');
    END IF;

    -- 4. Registrar o actualizar estado en empresa_cliente
    INSERT INTO empresa_cliente (
        id_empresa, id_cliente, estado, observaciones, updated_by, updated_at
    ) VALUES (
        v_empresa, p_id_cliente, p_estado, p_observaciones, v_empleado, now()
    )
    ON CONFLICT (id_empresa, id_cliente)
    DO UPDATE SET
        estado = EXCLUDED.estado,
        observaciones = EXCLUDED.observaciones,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
    RETURNING estado INTO v_res_estado;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Estado del cliente actualizado correctamente para esta empresa.',
        'id_cliente', p_id_cliente,
        'id_empresa', v_empresa,
        'estado', v_res_estado,
        'observaciones', p_observaciones
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 3. Recrear Funciones de Búsqueda y Listado con Resolución Local de Admisión
-- ----------------------------------------------------------------------------

-- Eliminamos versiones previas para permitir la actualización de la firma (columnas devueltas)
DROP FUNCTION IF EXISTS sp_buscar_cliente(VARCHAR, VARCHAR, UUID);
DROP FUNCTION IF EXISTS sp_buscar_cliente(VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS sp_buscar_clientes_por_nombre(VARCHAR, VARCHAR, UUID);
DROP FUNCTION IF EXISTS sp_buscar_clientes_por_nombre(VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS sp_buscar_cliente_completo(VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID);
DROP FUNCTION IF EXISTS sp_listar_clientes(UUID);

-- ============================================================================
-- 3.1 sp_buscar_cliente
-- Búsqueda directa por Documento, Teléfono o Cuenta con estado local por empresa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_buscar_cliente(p_termino VARCHAR, p_tipo_busqueda VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_id_cliente bigint;
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    -- Determinar la empresa según el token del empleado si está presente
    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    -- 1. Identificar el cliente según el criterio de búsqueda
    IF p_tipo_busqueda = 'DNI' OR p_tipo_busqueda = 'DOCUMENTO' THEN
        SELECT c.id_cliente INTO v_id_cliente
        FROM clientes c
        WHERE c.numero_documento = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'TELEFONO' OR p_tipo_busqueda = 'BILLETERA' THEN
        SELECT bd.id_cliente INTO v_id_cliente
        FROM billeteras_digitales bd
        WHERE bd.numero_telefono = p_termino
        LIMIT 1;
    ELSIF p_tipo_busqueda = 'CUENTA' OR p_tipo_busqueda = 'NRO_CUENTA' THEN
        SELECT cc.id_cliente INTO v_id_cliente
        FROM cuentas_cliente cc
        WHERE cc.numero_cuenta = p_termino
        LIMIT 1;
    END IF;

    -- 2. Si encontramos el cliente, retornamos su información estructurada y su estado local en la empresa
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
                    json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)
                ), '[]'::json)
                FROM billeteras_digitales bd 
                JOIN billeteras b ON bd.id_billetera = b.id_billetera
                WHERE bd.id_cliente = c.id_cliente
            ) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.id_cliente = v_id_cliente;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3.2 sp_buscar_clientes_por_nombre
-- Búsqueda por coincidencia de Nombres y Apellidos con estado local por empresa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_buscar_clientes_por_nombre(p_nombres VARCHAR, p_apellidos VARCHAR, p_token UUID DEFAULT NULL)
RETURNS TABLE (
    id_cliente bigint,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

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
                json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)
            ), '[]'::json)
            FROM billeteras_digitales bd 
            JOIN billeteras b ON bd.id_billetera = b.id_billetera
            WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras,
        COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
        ec.observaciones AS observaciones_empresa
    FROM clientes c
    LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
    WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
      AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3.3 sp_buscar_cliente_completo
-- Búsqueda avanzada completa (Para Admin Clientes) con estado local por empresa
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_buscar_cliente_completo(
    p_termino VARCHAR, 
    p_tipo_busqueda VARCHAR, 
    p_nombres VARCHAR DEFAULT '', 
    p_apellidos VARCHAR DEFAULT '', 
    p_token UUID DEFAULT NULL
)
RETURNS TABLE (
    id_cliente bigint,
    tipo_cliente tipo_cliente_enum,
    tipo_documento tipo_documento_cliente,
    numero_documento VARCHAR,
    nombres VARCHAR,
    apellidos VARCHAR,
    razon_social VARCHAR,
    nombre_comercial VARCHAR,
    direccion_fiscal VARCHAR,
    correo VARCHAR,
    telefono_fijo VARCHAR,
    digito_verificador VARCHAR,
    cuentas JSON,
    billeteras JSON,
    estado_empresa VARCHAR,
    observaciones_empresa TEXT
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
            SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            v_empresa := NULL;
        END;
    END IF;

    IF p_tipo_busqueda = 'NOMBRES_APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.nombres ILIKE '%' || REPLACE(p_nombres, ' ', '%') || '%' 
          AND c.apellidos ILIKE '%' || REPLACE(p_apellidos, ' ', '%') || '%';
    ELSIF p_tipo_busqueda IN ('DNI', 'RUC', 'DOCUMENTO') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.numero_documento = p_termino;
    ELSIF p_tipo_busqueda IN ('TELEFONO', 'BILLETERA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        JOIN billeteras_digitales bd_sub ON bd_sub.id_cliente = c.id_cliente
        WHERE bd_sub.numero_telefono = p_termino;
    ELSIF p_tipo_busqueda IN ('CUENTA', 'NRO_CUENTA') THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        JOIN cuentas_cliente cc_sub ON cc_sub.id_cliente = c.id_cliente
        WHERE cc_sub.numero_cuenta = p_termino;
    ELSIF p_tipo_busqueda = 'NOMBRES' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.nombres ILIKE '%' || REPLACE(p_termino, ' ', '%') || '%';
    ELSIF p_tipo_busqueda = 'APELLIDOS' THEN
        RETURN QUERY
        SELECT 
            c.id_cliente, c.tipo_cliente, c.tipo_documento, c.numero_documento, 
            c.nombres, c.apellidos, c.razon_social, c.nombre_comercial,
            c.direccion_fiscal, c.correo, c.telefono_fijo, c.digito_verificador,
            (SELECT COALESCE(json_agg(json_build_object('id_cuenta_cliente', cc.id_cuenta_cliente, 'numero_cuenta', cc.numero_cuenta, 'id_banco', cc.id_banco, 'abreviatura_banco', b.abreviatura)), '[]'::json) FROM cuentas_cliente cc JOIN bancos b ON cc.id_banco = b.id_banco WHERE cc.id_cliente = c.id_cliente) AS cuentas,
            (SELECT COALESCE(json_agg(json_build_object('id_billetera_digital', bd.id_billetera_digital, 'numero_telefono', bd.numero_telefono, 'id_billetera', bd.id_billetera, 'nombre_billetera', b.nombre)), '[]'::json) FROM billeteras_digitales bd JOIN billeteras b ON bd.id_billetera = b.id_billetera WHERE bd.id_cliente = c.id_cliente) AS billeteras,
            COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
            ec.observaciones AS observaciones_empresa
        FROM clientes c
        LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
        WHERE c.apellidos ILIKE '%' || REPLACE(p_termino, ' ', '%') || '%';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3.4 sp_listar_clientes
-- Lista clientes recientes con su estado local en la empresa que ejecuta la consulta
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_clientes(p_token UUID)
RETURNS TABLE (
    id_cliente bigint,
    tipo_cliente tipo_cliente_enum,
    tipo_documento tipo_documento_cliente,
    numero_documento varchar,
    nombres varchar,
    apellidos varchar,
    razon_social varchar,
    nombre_comercial varchar,
    direccion_fiscal varchar,
    correo varchar,
    digito_verificador varchar,
    telefono_fijo varchar,
    billeteras json,
    cuentas json,
    estado_empresa varchar,
    observaciones_empresa text
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    SET search_path = public, extensions;

    -- Validar sesión y obtener empresa activa
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;

    RETURN QUERY
    SELECT 
        c.id_cliente,
        c.tipo_cliente,
        c.tipo_documento,
        c.numero_documento,
        c.nombres,
        c.apellidos,
        c.razon_social,
        c.nombre_comercial,
        c.direccion_fiscal,
        c.correo,
        c.digito_verificador,
        c.telefono_fijo,
        (
            SELECT COALESCE(json_agg(json_build_object(
                'id_billetera_digital', bd.id_billetera_digital, 
                'numero_telefono', bd.numero_telefono,
                'id_billetera', bd.id_billetera,
                'nombre_billetera', b.nombre
            )), '[]'::json)
            FROM billeteras_digitales bd
            LEFT JOIN billeteras b ON b.id_billetera = bd.id_billetera
            WHERE bd.id_cliente = c.id_cliente
        ) AS billeteras,
        (
            SELECT COALESCE(json_agg(json_build_object(
                'id_cuenta_cliente', cc.id_cuenta_cliente, 
                'numero_cuenta', cc.numero_cuenta,
                'id_banco', cc.id_banco,
                'abreviatura_banco', b.abreviatura
            )), '[]'::json)
            FROM cuentas_cliente cc
            LEFT JOIN bancos b ON b.id_banco = cc.id_banco
            WHERE cc.id_cliente = c.id_cliente
        ) AS cuentas,
        COALESCE(ec.estado, 'ACTIVO')::VARCHAR AS estado_empresa,
        ec.observaciones AS observaciones_empresa
    FROM clientes c
    LEFT JOIN empresa_cliente ec ON ec.id_cliente = c.id_cliente AND ec.id_empresa = v_empresa
    ORDER BY c.created_at DESC
    LIMIT 100;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 4. Protección en sp_guardar_remesa contra Clientes Bloqueados Localmente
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
#variable_conflict use_column
DECLARE
    v_empleado bigint;
    v_empresa  bigint;
    v_id_remesa bigint;
    v_codigo_remesa VARCHAR;
    v_cliente_bloqueado VARCHAR;
BEGIN
    SET search_path = public, extensions;

    -- Validamos sesión y contexto empresarial
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT emp.id_empresa INTO v_empresa FROM empleados emp WHERE emp.id_empleado = v_empleado;

    -- RN-NAT-02: Validar bloqueo local de cliente en la empresa activa
    SELECT c.numero_documento INTO v_cliente_bloqueado
    FROM empresa_cliente ec
    JOIN clientes c ON c.id_cliente = ec.id_cliente
    WHERE ec.id_empresa = v_empresa
      AND ec.id_cliente IN (p_id_remitente, p_id_beneficiario)
      AND ec.estado = 'BLOQUEADO'
    LIMIT 1;

    IF v_cliente_bloqueado IS NOT NULL THEN
        RAISE EXCEPTION 'Operación rechazada: El cliente con documento % se encuentra BLOQUEADO para operar en esta empresa.', v_cliente_bloqueado;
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
        p_monto, p_comision, p_otros_gastos, p_moneda, p_moneda_pago, p_tipo_cambio, p_modo_entrega, 
        p_id_cuenta_cliente, p_id_billetera_digital, 
        p_observacion, v_empleado, 
        CASE WHEN p_modo_entrega = 'EFECTIVO' THEN NULL ELSE now() END
    ) RETURNING id_remesa, codigo_remesa INTO v_id_remesa, v_codigo_remesa;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Remesa registrada exitosamente.',
        'id_remesa', v_id_remesa,
        'codigo_remesa', v_codigo_remesa
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;
