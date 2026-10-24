-- ============================================================================
-- modulo_mensajes_autorizaciones.sql
-- Módulo MOD-19: Mensajería Interna y Códigos / PIN de Autorización
-- Motor: PostgreSQL (Supabase)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLA DE MENSAJES INTERNOS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mensajes (
    id_mensaje BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa),
    id_sucursal BIGINT NOT NULL REFERENCES sucursales(id_sucursal),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('INFORMATIVO', 'AUTORIZACION')),
    id_empleado_emisor BIGINT NOT NULL REFERENCES empleados(id_empleado),
    id_empleado_receptor BIGINT NOT NULL REFERENCES empleados(id_empleado),
    titulo VARCHAR(120) NOT NULL,
    contenido TEXT NOT NULL,
    leido BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_leido TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE mensajes IS 'Bandeja de mensajes internos y notificaciones entre supervisores y personal de caja.';

-- Índices de consulta frecuente
CREATE INDEX IF NOT EXISTS idx_mensajes_receptor ON mensajes(id_empleado_receptor, leido);
CREATE INDEX IF NOT EXISTS idx_mensajes_sucursal ON mensajes(id_sucursal);

-- ----------------------------------------------------------------------------
-- 2. TABLA DE CÓDIGOS PIN DE AUTORIZACIÓN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS codigos_autorizacion (
    id_codigo BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_mensaje BIGINT NULL REFERENCES mensajes(id_mensaje) ON DELETE SET NULL,
    id_empresa BIGINT NOT NULL REFERENCES empresas(id_empresa),
    id_sucursal BIGINT NOT NULL REFERENCES sucursales(id_sucursal),
    codigo VARCHAR(6) NOT NULL UNIQUE,
    accion VARCHAR(50) NOT NULL CHECK (accion IN (
        'GENERICO', 
        'APERTURA_CAJA', 
        'ANULACION_REMESA', 
        'ANULACION_MOVIMIENTO_CAJA', 
        'ANULACION_AGENTE', 
        'OTRO'
    )),
    id_empleado_emisor BIGINT NOT NULL REFERENCES empleados(id_empleado),
    id_empleado_destino BIGINT NOT NULL REFERENCES empleados(id_empleado),
    motivo TEXT NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'CONSUMIDO', 'REVOCADO', 'EXPIRADO')),
    consumido_en TIMESTAMPTZ NULL,
    consumido_por BIGINT NULL REFERENCES empleados(id_empleado),
    id_caja_consumo BIGINT NULL REFERENCES cajas(id_caja),
    referencia_operacion VARCHAR(100) NULL,
    expira_en TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE codigos_autorizacion IS 'Registro inmutable y de un solo uso de códigos PIN de autorización para acciones críticas.';

-- Trigger para updated_at automático
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'tr_set_updated_at_codigos_autorizacion'
    ) THEN
        CREATE TRIGGER tr_set_updated_at_codigos_autorizacion
        BEFORE UPDATE ON codigos_autorizacion
        FOR EACH ROW
        EXECUTE FUNCTION fn_set_updated_at();
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_codigos_codigo ON codigos_autorizacion(codigo);
CREATE INDEX IF NOT EXISTS idx_codigos_destino_estado ON codigos_autorizacion(id_empleado_destino, estado);
CREATE INDEX IF NOT EXISTS idx_codigos_sucursal ON codigos_autorizacion(id_sucursal, estado);

-- ----------------------------------------------------------------------------
-- 3. FUNCIÓN GENERADORA DE CÓDIGOS SEGUROS (ALFABETO BASE-31 SIN AMBIGÜEDAD)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_generar_pin_aleatorio_seguro()
RETURNS VARCHAR(6) AS $$
DECLARE
    -- Excluidos: 0 (cero), O (o mayúscula), 1 (uno), I (i mayúscula), L (ele)
    v_chars TEXT := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    v_pin VARCHAR(6);
    v_len INT := length(v_chars);
    v_idx INT;
    v_exists BOOLEAN;
    v_iter INT := 0;
BEGIN
    LOOP
        v_pin := '';
        FOR i IN 1..6 LOOP
            v_idx := floor(random() * v_len + 1)::INT;
            v_pin := v_pin || substr(v_chars, v_idx, 1);
        END LOOP;

        -- Comprobar unicidad absoluta en la base de datos
        SELECT EXISTS(SELECT 1 FROM codigos_autorizacion WHERE codigo = v_pin) INTO v_exists;
        IF NOT v_exists THEN
            RETURN v_pin;
        END IF;

        v_iter := v_iter + 1;
        IF v_iter > 100 THEN
            RAISE EXCEPTION 'No se pudo generar un código PIN único tras múltiples intentos.';
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 4. RPC: GENERAR CÓDIGO PIN DE AUTORIZACIÓN (SUPERVISOR / ADMIN)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_generar_codigo_autorizacion(
    p_token UUID,
    p_id_sucursal BIGINT,
    p_id_empleado_destino BIGINT,
    p_accion VARCHAR,
    p_motivo TEXT
) RETURNS JSON AS $$
DECLARE
    v_empleado_emisor BIGINT;
    v_sucursal_emisor BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_codigo VARCHAR(6);
    v_id_mensaje BIGINT;
    v_id_codigo BIGINT;
    v_expira_en TIMESTAMPTZ;
    v_titulo_mensaje VARCHAR(120);
    v_contenido_mensaje TEXT;
    v_nombre_destino VARCHAR;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado_emisor, v_sucursal_emisor 
    FROM fn_validar_token(p_token) f;

    -- 2. Validar rol
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado_emisor;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden generar códigos de autorización.');
    END IF;

    -- 3. Validar empleado destino
    SELECT CONCAT(nombres, ' ', apellidos) INTO v_nombre_destino
    FROM empleados
    WHERE id_empleado = p_id_empleado_destino 
      AND id_empresa = v_empresa
      AND activo = true;

    IF v_nombre_destino IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El empleado de destino no existe, está inactivo o no pertenece a tu empresa.');
    END IF;

    -- 4. Validar acción permitida
    IF p_accion NOT IN ('GENERICO', 'APERTURA_CAJA', 'ANULACION_REMESA', 'ANULACION_MOVIMIENTO_CAJA', 'ANULACION_AGENTE', 'OTRO') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Tipo de acción de autorización no válida.');
    END IF;

    IF TRIM(COALESCE(p_motivo, '')) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El motivo de la autorización es obligatorio.');
    END IF;

    -- 5. Generar PIN único y calcular expiración al final del día actual en Lima
    v_codigo := fn_generar_pin_aleatorio_seguro();
    v_expira_en := ((CURRENT_DATE || ' 23:59:59')::TIMESTAMP AT TIME ZONE 'America/Lima');

    -- 6. Crear mensaje asociado
    v_titulo_mensaje := 'PIN de Autorización: ' || v_codigo;
    v_contenido_mensaje := 'Se ha emitido el PIN ' || v_codigo || ' para la acción: ' || p_accion || '. Motivo: ' || p_motivo;

    INSERT INTO mensajes (
        id_empresa,
        id_sucursal,
        tipo,
        id_empleado_emisor,
        id_empleado_receptor,
        titulo,
        contenido
    ) VALUES (
        v_empresa,
        p_id_sucursal,
        'AUTORIZACION',
        v_empleado_emisor,
        p_id_empleado_destino,
        v_titulo_mensaje,
        v_contenido_mensaje
    ) RETURNING id_mensaje INTO v_id_mensaje;

    -- 7. Registrar código de autorización
    INSERT INTO codigos_autorizacion (
        id_mensaje,
        id_empresa,
        id_sucursal,
        codigo,
        accion,
        id_empleado_emisor,
        id_empleado_destino,
        motivo,
        estado,
        expira_en
    ) VALUES (
        v_id_mensaje,
        v_empresa,
        p_id_sucursal,
        v_codigo,
        p_accion,
        v_empleado_emisor,
        p_id_empleado_destino,
        p_motivo,
        'ACTIVO',
        v_expira_en
    ) RETURNING id_codigo INTO v_id_codigo;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Código PIN generado y enviado exitosamente.',
        'codigo', v_codigo,
        'id_codigo', v_id_codigo,
        'id_mensaje', v_id_mensaje,
        'accion', p_accion,
        'destinatario', v_nombre_destino,
        'expira_en', v_expira_en
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 5. RPC: ENVIAR MENSAJE INFORMATIVO
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_enviar_mensaje_informativo(
    p_token UUID,
    p_id_sucursal BIGINT,
    p_id_empleado_receptor BIGINT,
    p_titulo VARCHAR,
    p_contenido TEXT
) RETURNS JSON AS $$
DECLARE
    v_empleado_emisor BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_id_mensaje BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado_emisor FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado_emisor;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado.');
    END IF;

    IF TRIM(COALESCE(p_titulo, '')) = '' OR TRIM(COALESCE(p_contenido, '')) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El título y el contenido son obligatorios.');
    END IF;

    INSERT INTO mensajes (
        id_empresa,
        id_sucursal,
        tipo,
        id_empleado_emisor,
        id_empleado_receptor,
        titulo,
        contenido
    ) VALUES (
        v_empresa,
        p_id_sucursal,
        'INFORMATIVO',
        v_empleado_emisor,
        p_id_empleado_receptor,
        p_titulo,
        p_contenido
    ) RETURNING id_mensaje INTO v_id_mensaje;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Mensaje enviado correctamente.',
        'id_mensaje', v_id_mensaje
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 6. RPC: LISTAR MENSAJES Y NOTIFICACIONES DEL USUARIO (DROPDOWN EN HEADER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_listar_mensajes_usuario(
    p_token UUID,
    p_solo_no_leidos BOOLEAN DEFAULT FALSE
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_total_no_leidos INT;
    v_mensajes JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    -- Conteo de mensajes no leídos
    SELECT COUNT(*) INTO v_total_no_leidos
    FROM mensajes m
    WHERE m.id_empleado_receptor = v_empleado 
      AND m.leido = false;

    -- Obtener últimos 15 mensajes con datos del código de autorización si aplica
    SELECT json_agg(t) INTO v_mensajes
    FROM (
        SELECT 
            m.id_mensaje,
            m.tipo,
            m.titulo,
            m.contenido,
            m.leido,
            m.created_at,
            CONCAT(em.nombres, ' ', em.apellidos) AS emisor_nombre,
            em.rol AS emisor_rol,
            ca.id_codigo,
            ca.codigo AS pin_codigo,
            ca.accion AS pin_accion,
            ca.motivo AS pin_motivo,
            ca.estado AS pin_estado,
            ca.expira_en AS pin_expira_en
        FROM mensajes m
        JOIN empleados em ON em.id_empleado = m.id_empleado_emisor
        LEFT JOIN codigos_autorizacion ca ON ca.id_mensaje = m.id_mensaje
        WHERE m.id_empleado_receptor = v_empleado
          AND (NOT p_solo_no_leidos OR m.leido = false)
        ORDER BY m.created_at DESC
        LIMIT 15
    ) t;

    RETURN json_build_object(
        'exito', true,
        'total_no_leidos', COALESCE(v_total_no_leidos, 0),
        'mensajes', COALESCE(v_mensajes, '[]'::JSON)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 7. RPC: MARCAR MENSAJE COMO LEÍDO
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_marcar_mensaje_leido(
    p_token UUID,
    p_id_mensaje BIGINT
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    UPDATE mensajes
    SET leido = true,
        fecha_leido = now()
    WHERE id_mensaje = p_id_mensaje
      AND id_empleado_receptor = v_empleado;

    RETURN json_build_object('exito', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 8. RPC: VALIDAR Y CONSUMIR PIN ATÓMICAMENTE (UN SOLO USO Y TRAZABILIDAD)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_y_consumir_pin(
    p_token UUID,
    p_codigo VARCHAR,
    p_accion_esperada VARCHAR,
    p_id_caja BIGINT DEFAULT NULL,
    p_referencia VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_codigo_reg RECORD;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    -- 2. Limpiar código
    p_codigo := UPPER(TRIM(COALESCE(p_codigo, '')));

    IF length(p_codigo) != 6 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El código de autorización debe contener 6 caracteres.');
    END IF;

    -- 3. Buscar y bloquear registro para consumo atómico (anti-race condition)
    SELECT * INTO v_codigo_reg
    FROM codigos_autorizacion
    WHERE codigo = p_codigo
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El código de autorización ingresado no existe.');
    END IF;

    -- 4. Validar estado
    IF v_codigo_reg.estado = 'CONSUMIDO' THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'El código ya fue utilizado el ' || to_char(v_codigo_reg.consumido_en, 'DD/MM/YYYY HH24:MI') || '.'
        );
    ELSIF v_codigo_reg.estado = 'REVOCADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este código fue revocado por el supervisor.');
    ELSIF v_codigo_reg.estado = 'EXPIRADO' OR now() > v_codigo_reg.expira_en THEN
        -- Auto-marcar como expirado si no lo estaba
        IF v_codigo_reg.estado != 'EXPIRADO' THEN
            UPDATE codigos_autorizacion SET estado = 'EXPIRADO' WHERE id_codigo = v_codigo_reg.id_codigo;
        END IF;
        RETURN json_build_object('exito', false, 'mensaje', 'El código de autorización ha expirado.');
    END IF;

    -- 5. Validar asignación estricta de empleado destino (RN-PIN-03)
    IF v_codigo_reg.id_empleado_destino != v_empleado THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este código fue emitido para otro empleado.');
    END IF;

    -- 6. Validar sucursal
    IF v_codigo_reg.id_sucursal != v_sucursal THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este código pertenece a otra sucursal.');
    END IF;

    -- 7. Validar tipo de acción (o si es GENERICO)
    IF v_codigo_reg.accion != 'GENERICO' AND v_codigo_reg.accion != p_accion_esperada THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'El código corresponde a la acción "' || v_codigo_reg.accion || '" y no a "' || p_accion_esperada || '".'
        );
    END IF;

    -- 8. Consumir código atómicamente
    UPDATE codigos_autorizacion
    SET estado = 'CONSUMIDO',
        consumido_en = now(),
        consumido_por = v_empleado,
        id_caja_consumo = p_id_caja,
        referencia_operacion = p_referencia,
        updated_at = now()
    WHERE id_codigo = v_codigo_reg.id_codigo;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Código validado y consumido correctamente.',
        'id_codigo', v_codigo_reg.id_codigo,
        'accion_autorizada', v_codigo_reg.accion
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 9. RPC: REVOCAR PIN (SUPERVISOR / ADMIN)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_revocar_pin(
    p_token UUID,
    p_id_codigo BIGINT,
    p_motivo TEXT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_estado_actual VARCHAR;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado.');
    END IF;

    SELECT estado INTO v_estado_actual 
    FROM codigos_autorizacion 
    WHERE id_codigo = p_id_codigo AND id_empresa = v_empresa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Código no encontrado.');
    END IF;

    IF v_estado_actual != 'ACTIVO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se pueden revocar códigos en estado ACTIVO.');
    END IF;

    UPDATE codigos_autorizacion
    SET estado = 'REVOCADO',
        updated_at = now()
    WHERE id_codigo = p_id_codigo;

    RETURN json_build_object('exito', true, 'mensaje', 'Código revocado con éxito.');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 10. RPC: EXPIRAR PINS AL CIERRE DE CAJA / TURNO
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_expirar_pins_turno(
    p_id_empleado BIGINT,
    p_id_sucursal BIGINT
) RETURNS VOID AS $$
BEGIN
    UPDATE codigos_autorizacion
    SET estado = 'EXPIRADO',
        updated_at = now()
    WHERE id_empleado_destino = p_id_empleado
      AND id_sucursal = p_id_sucursal
      AND estado = 'ACTIVO';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 11. RPC: LISTAR AUTORIZACIONES PARA PANEL DE SUPERVISOR
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_listar_autorizaciones_supervisor(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_fecha DATE DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol VARCHAR;
    v_data JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado.');
    END IF;

    SELECT json_agg(t) INTO v_data
    FROM (
        SELECT 
            ca.id_codigo,
            ca.codigo,
            ca.accion,
            ca.motivo,
            ca.estado,
            ca.created_at,
            ca.expira_en,
            ca.consumido_en,
            ca.referencia_operacion,
            s.nombre AS sucursal_nombre,
            CONCAT(em_dest.nombres, ' ', em_dest.apellidos) AS destino_nombre,
            CONCAT(em_emi.nombres, ' ', em_emi.apellidos) AS emisor_nombre,
            CONCAT(em_cons.nombres, ' ', em_cons.apellidos) AS consumido_por_nombre
        FROM codigos_autorizacion ca
        JOIN sucursales s ON s.id_sucursal = ca.id_sucursal
        JOIN empleados em_dest ON em_dest.id_empleado = ca.id_empleado_destino
        JOIN empleados em_emi ON em_emi.id_empleado = ca.id_empleado_emisor
        LEFT JOIN empleados em_cons ON em_cons.id_empleado = ca.consumido_por
        WHERE ca.id_empresa = v_empresa
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR ca.id_sucursal = p_id_sucursal)
          AND (p_fecha IS NULL OR (ca.created_at AT TIME ZONE 'America/Lima')::DATE = p_fecha)
        ORDER BY ca.created_at DESC
        LIMIT 100
    ) t;

    RETURN json_build_object(
        'exito', true,
        'autorizaciones', COALESCE(v_data, '[]'::JSON)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
