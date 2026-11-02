-- ============================================================================
-- crud_recursos_humanos.sql
-- Módulo: Recursos Humanos y Control de Empleados (Marcaciones, Asistencia, Permisos y Pagos)
-- Código de Módulo: MOD-17
-- Fecha de actualización: 2026-10-30 17:15:00-05:00
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0) ADECUACIÓN DE ENUMS Y TABLA MARCACIONES (RN-RH-01, RN-AUD-01)
-- ----------------------------------------------------------------------------
DO $$ 
BEGIN
    ALTER TYPE metodo_marcacion ADD VALUE IF NOT EXISTS 'WEB';
    ALTER TYPE metodo_marcacion ADD VALUE IF NOT EXISTS 'MANUAL';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE marcaciones ADD COLUMN IF NOT EXISTS created_by BIGINT REFERENCES empleados(id_empleado);
ALTER TABLE marcaciones ADD COLUMN IF NOT EXISTS observacion VARCHAR(250);

-- ============================================================================
-- 1) fn_obtener_estado_asistencia_hoy (RN-RH-02, RN-RH-03, RN-RH-05)
-- Consulta en tiempo real el estado de la jornada del colaborador autenticado
-- ============================================================================
DROP FUNCTION IF EXISTS fn_obtener_estado_asistencia_hoy(uuid);

CREATE OR REPLACE FUNCTION fn_obtener_estado_asistencia_hoy(
    p_token UUID
) RETURNS JSON AS $$
DECLARE
    v_empleado      BIGINT;
    v_sucursal      BIGINT;
    v_sesion        BIGINT;
    v_empresa       BIGINT;
    v_nombre        VARCHAR(150);
    v_rol           rol_empleado;
    
    v_entrada       TIMESTAMP;
    v_inicio_ref    TIMESTAMP;
    v_fin_ref       TIMESTAMP;
    v_salida        TIMESTAMP;
    
    v_estado        VARCHAR(30);
    v_caja_abierta  BOOLEAN := false;
BEGIN
    -- 1. Validar sesión por token
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido o expirado.';
    END IF;

    -- Obtener nombre y rol del empleado
    SELECT nombres || ' ' || apellidos, rol INTO v_nombre, v_rol
    FROM empleados WHERE id_empleado = v_empleado;

    -- Los administradores no están sujetos a marcaciones de asistencia
    IF v_rol = 'ADMIN' THEN
        RETURN json_build_object(
            'success', true,
            'id_empleado', v_empleado,
            'nombre_empleado', v_nombre,
            'id_sucursal', v_sucursal,
            'fecha', CURRENT_DATE,
            'estado', 'EXENTO_ADMIN',
            'es_admin', true,
            'puede_marcar_entrada', false,
            'puede_iniciar_refrigerio', false,
            'puede_finalizar_refrigerio', false,
            'puede_marcar_salida', false,
            'caja_abierta', false
        );
    END IF;

    -- 2. Consultar marcas del día actual (RN-RH-05: Autonomía calendario)
    SELECT
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'ENTRADA'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'INICIO_REFRIGERIO'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'FIN_REFRIGERIO'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'SALIDA')
    INTO v_entrada, v_inicio_ref, v_fin_ref, v_salida
    FROM marcaciones
    WHERE id_empleado = v_empleado
      AND fecha_hora::date = CURRENT_DATE;

    -- 3. Verificar si mantiene una caja física abierta hoy (RN-RH-06)
    SELECT EXISTS (
        SELECT 1 FROM cajas 
        WHERE id_empleado = v_empleado 
          AND estado = 'ABIERTA'
    ) INTO v_caja_abierta;

    -- 4. Resolver máquina de estados (RN-RH-03, RN-RH-04)
    IF v_salida IS NOT NULL THEN
        v_estado := 'JORNADA_FINALIZADA';
    ELSIF v_inicio_ref IS NOT NULL AND v_fin_ref IS NULL THEN
        v_estado := 'EN_REFRIGERIO';
    ELSIF v_entrada IS NOT NULL THEN
        v_estado := 'TRABAJANDO';
    ELSE
        v_estado := 'SIN_ENTRADA';
    END IF;

    RETURN json_build_object(
        'success', true,
        'id_empleado', v_empleado,
        'nombre_empleado', v_nombre,
        'id_sucursal', v_sucursal,
        'fecha', CURRENT_DATE,
        'estado', v_estado,
        'hora_entrada', v_entrada,
        'hora_inicio_refrigerio', v_inicio_ref,
        'hora_fin_refrigerio', v_fin_ref,
        'hora_salida', v_salida,
        'puede_marcar_entrada', (v_estado = 'SIN_ENTRADA'),
        'puede_iniciar_refrigerio', (v_estado = 'TRABAJANDO' AND v_inicio_ref IS NULL),
        'puede_finalizar_refrigerio', (v_estado = 'EN_REFRIGERIO'),
        'puede_marcar_salida', (v_estado = 'TRABAJANDO'),
        'caja_abierta', v_caja_abierta
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_obtener_estado_asistencia_hoy(uuid) TO anon, authenticated;

-- ============================================================================
-- 2) sp_marcar_asistencia_app (RN-RH-01, RN-RH-03, RN-RH-04)
-- Registra atómicamente la marca del empleado validando la secuencia permitida
-- Nota: p_tipo se define como VARCHAR para compatibilidad total con PostgREST
-- ============================================================================
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion, metodo_marcacion);
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion, varchar);
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion);
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, varchar, varchar);

CREATE OR REPLACE FUNCTION sp_marcar_asistencia_app(
    p_token         UUID,
    p_tipo          VARCHAR,
    p_observacion   VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado      BIGINT;
    v_sucursal      BIGINT;
    v_sesion        BIGINT;
    v_empresa       BIGINT;
    v_id_marcacion  BIGINT;

    v_entrada       TIMESTAMP;
    v_inicio_ref    TIMESTAMP;
    v_fin_ref       TIMESTAMP;
    v_salida        TIMESTAMP;
    v_nuevo_estado  VARCHAR(30);
    v_tipo_enum     tipo_marcacion;
    v_rol           rol_empleado;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido o sesión cerrada.';
    END IF;

    -- Validar rol del empleado: los administradores no registran asistencia operativa
    SELECT e.rol INTO v_rol
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol = 'ADMIN' THEN
        RAISE EXCEPTION 'Los administradores no registran asistencia operativa.';
    END IF;

    -- Validar sucursal activa
    IF v_sucursal IS NULL OR v_sucursal = 0 THEN
        RAISE EXCEPTION 'Debe seleccionar una sucursal activa antes de registrar una marcación.';
    END IF;

    -- Validar y castear tipo de marcación
    BEGIN
        v_tipo_enum := UPPER(TRIM(p_tipo))::tipo_marcacion;
    EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Tipo de marcación no válido: %', p_tipo;
    END;

    -- 2. Consultar marcas existentes de hoy
    SELECT
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'ENTRADA'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'INICIO_REFRIGERIO'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'FIN_REFRIGERIO'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'SALIDA')
    INTO v_entrada, v_inicio_ref, v_fin_ref, v_salida
    FROM marcaciones
    WHERE id_empleado = v_empleado
      AND fecha_hora::date = CURRENT_DATE;

    -- 3. Validar transiciones según RN-RH-03 y RN-RH-04
    IF v_salida IS NOT NULL THEN
        RAISE EXCEPTION 'La jornada de hoy ya ha finalizado. No es posible registrar nuevas marcaciones.';
    END IF;

    CASE v_tipo_enum
        WHEN 'ENTRADA' THEN
            IF v_entrada IS NOT NULL THEN
                RAISE EXCEPTION 'Ya ha registrado su ENTRADA para el día de hoy a las %', to_char(v_entrada, 'HH24:MI:SS');
            END IF;
            v_nuevo_estado := 'TRABAJANDO';

        WHEN 'INICIO_REFRIGERIO' THEN
            IF v_entrada IS NULL THEN
                RAISE EXCEPTION 'Debe registrar primero su ENTRADA antes de iniciar refrigerio.';
            END IF;
            IF v_inicio_ref IS NOT NULL THEN
                RAISE EXCEPTION 'Ya ha registrado el inicio de refrigerio hoy a las %', to_char(v_inicio_ref, 'HH24:MI:SS');
            END IF;
            v_nuevo_estado := 'EN_REFRIGERIO';

        WHEN 'FIN_REFRIGERIO' THEN
            IF v_inicio_ref IS NULL THEN
                RAISE EXCEPTION 'No puede registrar fin de refrigerio sin haber registrado previamente el inicio.';
            END IF;
            IF v_fin_ref IS NOT NULL THEN
                RAISE EXCEPTION 'Ya ha registrado el fin de refrigerio hoy a las %', to_char(v_fin_ref, 'HH24:MI:SS');
            END IF;
            v_nuevo_estado := 'TRABAJANDO';

        WHEN 'SALIDA' THEN
            IF v_entrada IS NULL THEN
                RAISE EXCEPTION 'No puede registrar SALIDA sin haber registrado su ENTRADA.';
            END IF;
            IF v_inicio_ref IS NOT NULL AND v_fin_ref IS NULL THEN
                RAISE EXCEPTION 'Tiene un refrigerio en curso. Debe registrar FIN_REFRIGERIO antes de marcar su SALIDA.';
            END IF;
            v_nuevo_estado := 'JORNADA_FINALIZADA';

        ELSE
            RAISE EXCEPTION 'Tipo de marcación no válido: %', p_tipo;
    END CASE;

    -- 4. Insertar marca
    INSERT INTO marcaciones (
        id_empleado,
        id_sucursal,
        tipo_marcacion,
        metodo_marcacion,
        observacion,
        created_by
    ) VALUES (
        v_empleado,
        v_sucursal,
        v_tipo_enum,
        'WEB',
        p_observacion,
        v_empleado
    )
    RETURNING id_marcacion INTO v_id_marcacion;

    RETURN json_build_object(
        'success', true,
        'id_marcacion', v_id_marcacion,
        'tipo_marcacion', v_tipo_enum::text,
        'fecha_hora', now(),
        'nuevo_estado', v_nuevo_estado,
        'mensaje', 'Marcación de ' || v_tipo_enum::text || ' registrada exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_marcar_asistencia_app(uuid, varchar, varchar) TO anon, authenticated;

-- ============================================================================
-- 3) fn_verificar_asistencia_caja (RN-RH-06)
-- Verifica si el operador tiene ENTRADA hoy para emitir advertencia visible en Caja
-- ============================================================================
DROP FUNCTION IF EXISTS fn_verificar_asistencia_caja(uuid);

CREATE OR REPLACE FUNCTION fn_verificar_asistencia_caja(
    p_token UUID
) RETURNS JSON AS $$
DECLARE
    v_empleado      BIGINT;
    v_rol           rol_empleado;
    v_entrada       TIMESTAMP;
    v_salida        TIMESTAMP;
BEGIN
    SELECT f.id_empleado INTO v_empleado
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('success', false, 'tiene_entrada', false, 'mensaje', 'Token inválido.');
    END IF;

    -- Si es administrador, no tiene obligación de marcar entrada en caja
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;
    IF v_rol = 'ADMIN' THEN
        RETURN json_build_object('success', true, 'tiene_entrada', true, 'es_admin', true);
    END IF;

    SELECT
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'ENTRADA'),
        MAX(fecha_hora) FILTER (WHERE tipo_marcacion = 'SALIDA')
    INTO v_entrada, v_salida
    FROM marcaciones
    WHERE id_empleado = v_empleado
      AND fecha_hora::date = CURRENT_DATE;

    RETURN json_build_object(
        'success', true,
        'tiene_entrada', (v_entrada IS NOT NULL),
        'jornada_finalizada', (v_salida IS NOT NULL),
        'hora_entrada', v_entrada,
        'hora_salida', v_salida
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_verificar_asistencia_caja(uuid) TO anon, authenticated;

-- ============================================================================
-- 4) sp_listar_mis_marcaciones_mes (RN-RH-02)
-- Bitácora de asistencia mensual del colaborador autenticado
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_mis_marcaciones_mes(uuid, int, int);

CREATE OR REPLACE FUNCTION sp_listar_mis_marcaciones_mes(
    p_token UUID,
    p_anio  INT,
    p_mes   INT
) RETURNS TABLE (
    fecha               DATE,
    entrada             TIMESTAMP,
    inicio_refrigerio   TIMESTAMP,
    fin_refrigerio      TIMESTAMP,
    salida              TIMESTAMP,
    minutos_trabajados  INT,
    minutos_refrigerio  INT,
    estado_dia          VARCHAR(30),
    metodo              VARCHAR(20),
    observacion         VARCHAR(250)
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa  BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    RETURN QUERY
    WITH dias_marcados AS (
        SELECT 
            m.fecha_hora::date AS dia,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'ENTRADA') AS t_entrada,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'INICIO_REFRIGERIO') AS t_iniref,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'FIN_REFRIGERIO') AS t_finref,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'SALIDA') AS t_salida,
            MAX(m.metodo_marcacion::text) AS m_metodo,
            MAX(m.observacion) FILTER (WHERE m.observacion IS NOT NULL) AS m_obs
        FROM marcaciones m
        WHERE m.id_empleado = v_empleado
          AND EXTRACT(YEAR FROM m.fecha_hora) = p_anio
          AND EXTRACT(MONTH FROM m.fecha_hora) = p_mes
        GROUP BY m.fecha_hora::date
    )
    SELECT
        d.dia,
        d.t_entrada,
        d.t_iniref,
        d.t_finref,
        d.t_salida,
        -- Minutos trabajados (Entrada a Salida menos tiempo de refrigerio)
        CASE 
            WHEN d.t_entrada IS NOT NULL AND d.t_salida IS NOT NULL THEN
                GREATEST(0, 
                    EXTRACT(EPOCH FROM (d.t_salida - d.t_entrada))::int / 60 - 
                    COALESCE(
                        CASE WHEN d.t_iniref IS NOT NULL AND d.t_finref IS NOT NULL 
                             THEN EXTRACT(EPOCH FROM (d.t_finref - d.t_iniref))::int / 60 
                             ELSE 0 END, 0)
                )
            ELSE 0
        END AS minutos_trabajados,
        -- Minutos de refrigerio
        CASE 
            WHEN d.t_iniref IS NOT NULL AND d.t_finref IS NOT NULL THEN
                GREATEST(0, EXTRACT(EPOCH FROM (d.t_finref - d.t_iniref))::int / 60)
            ELSE 0
        END AS minutos_refrigerio,
        -- Estado del día
        CASE 
            WHEN d.t_salida IS NOT NULL THEN 'COMPLETO'::varchar
            WHEN d.dia = CURRENT_DATE AND d.t_entrada IS NOT NULL THEN 'EN_CURSO'::varchar
            WHEN d.t_entrada IS NOT NULL AND d.t_salida IS NULL THEN 'INCOMPLETO'::varchar
            ELSE 'SIN_MARCA'::varchar
        END AS estado_dia,
        d.m_metodo::varchar,
        d.m_obs::varchar
    FROM dias_marcados d
    ORDER BY d.dia DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_mis_marcaciones_mes(uuid, int, int) TO anon, authenticated;

-- ============================================================================
-- 5) FUNCIONES DE CÓMPUTO COMPATIBLES (Días laborados y reporte diario)
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_dias_laborados(
    p_id_empleado BIGINT,
    p_fecha_inicio DATE,
    p_fecha_fin    DATE
) RETURNS INTEGER AS $$
DECLARE
    v_dias INTEGER;
BEGIN
    SELECT count(DISTINCT date(fecha_hora)) INTO v_dias
    FROM marcaciones
    WHERE id_empleado = p_id_empleado
      AND tipo_marcacion = 'ENTRADA'
      AND date(fecha_hora) BETWEEN p_fecha_inicio AND p_fecha_fin;

    RETURN coalesce(v_dias, 0);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_dias_no_laborados(
    p_id_empleado  BIGINT,
    p_fecha_inicio DATE,
    p_fecha_fin    DATE
) RETURNS INTEGER AS $$
DECLARE
    v_id_empresa BIGINT;
    v_feriados   INTEGER;
    v_permisos   INTEGER;
BEGIN
    SELECT id_empresa INTO v_id_empresa FROM empleados WHERE id_empleado = p_id_empleado;

    SELECT count(*) INTO v_feriados
    FROM dias_no_laborados
    WHERE (id_empresa = v_id_empresa OR id_empresa IS NULL)
      AND fecha BETWEEN p_fecha_inicio AND p_fecha_fin;

    SELECT coalesce(sum((least(fecha_fin, p_fecha_fin) - greatest(fecha_inicio, p_fecha_inicio)) + 1), 0)
    INTO v_permisos
    FROM permisos
    WHERE id_empleado = p_id_empleado
      AND estado = 'APROBADO'
      AND fecha_inicio <= p_fecha_fin
      AND fecha_fin >= p_fecha_inicio;

    RETURN v_feriados + v_permisos;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 6) sp_listar_asistencia_sucursal_dia (RN-RH-07)
-- Consola de monitoreo en tiempo real de asistencia para supervisores y admins
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_asistencia_sucursal_dia(uuid, bigint, date);

CREATE OR REPLACE FUNCTION sp_listar_asistencia_sucursal_dia(
    p_token         UUID,
    p_id_sucursal   BIGINT DEFAULT NULL,
    p_fecha         DATE DEFAULT NULL
) RETURNS TABLE (
    id_empleado         BIGINT,
    nombres             VARCHAR(100),
    apellidos           VARCHAR(100),
    cargo               VARCHAR(80),
    rol                 VARCHAR(30),
    foto_url            TEXT,
    id_sucursal         BIGINT,
    nombre_sucursal     VARCHAR(100),
    entrada             TIMESTAMP,
    inicio_refrigerio   TIMESTAMP,
    fin_refrigerio      TIMESTAMP,
    salida              TIMESTAMP,
    minutos_trabajados  INT,
    minutos_refrigerio  INT,
    estado_asistencia   VARCHAR(30),
    metodo              VARCHAR(20),
    observacion         VARCHAR(250),
    registrado_por      VARCHAR(150)
) AS $$
DECLARE
    v_empleado      BIGINT;
    v_sucursal      BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
    v_fecha         DATE;
    v_filtro_suc    BIGINT;
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    -- Obtener rol del operador
    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado;

    v_fecha := COALESCE(p_fecha, CURRENT_DATE);

    -- Determinar alcance de sucursal
    IF v_rol = 'EMPLEADO' THEN
        v_filtro_suc := v_sucursal;
    ELSE
        -- ADMIN o SUPERVISOR
        IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
            v_filtro_suc := p_id_sucursal;
        ELSE
            v_filtro_suc := NULL; -- Todas las sucursales de la empresa
        END IF;
    END IF;

    RETURN QUERY
    WITH personal AS (
        SELECT DISTINCT
            e.id_empleado,
            e.nombres,
            e.apellidos,
            e.cargo,
            e.rol::text AS rol,
            e.foto_url,
            COALESCE(s.id_sucursal, e.sucursal_actual_id, 0) AS id_sucursal,
            COALESCE(s.nombre, 'Sin Sucursal') AS nombre_sucursal
        FROM empleados e
        LEFT JOIN empleado_sucursal es ON es.id_empleado = e.id_empleado AND es.activo = true
        LEFT JOIN sucursales s ON s.id_sucursal = COALESCE(es.id_sucursal, e.sucursal_actual_id)
        WHERE e.id_empresa = v_empresa
          AND e.activo = true
          AND (v_filtro_suc IS NULL OR s.id_sucursal = v_filtro_suc)
    ),
    marcas AS (
        SELECT
            m.id_empleado,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'ENTRADA') AS t_entrada,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'INICIO_REFRIGERIO') AS t_iniref,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'FIN_REFRIGERIO') AS t_finref,
            MAX(m.fecha_hora) FILTER (WHERE m.tipo_marcacion = 'SALIDA') AS t_salida,
            MAX(m.metodo_marcacion::text) AS m_metodo,
            MAX(m.observacion) FILTER (WHERE m.observacion IS NOT NULL) AS m_obs,
            MAX(sup.nombres || ' ' || sup.apellidos) FILTER (WHERE m.created_by <> m.id_empleado) AS m_regpor
        FROM marcaciones m
        LEFT JOIN empleados sup ON sup.id_empleado = m.created_by
        WHERE m.fecha_hora::date = v_fecha
        GROUP BY m.id_empleado
    )
    SELECT
        p.id_empleado,
        p.nombres,
        p.apellidos,
        p.cargo,
        p.rol,
        p.foto_url,
        p.id_sucursal,
        p.nombre_sucursal,
        m.t_entrada,
        m.t_iniref,
        m.t_finref,
        m.t_salida,
        -- Minutos trabajados
        CASE 
            WHEN m.t_entrada IS NOT NULL AND m.t_salida IS NOT NULL THEN
                GREATEST(0, 
                    EXTRACT(EPOCH FROM (m.t_salida - m.t_entrada))::int / 60 - 
                    COALESCE(
                        CASE WHEN m.t_iniref IS NOT NULL AND m.t_finref IS NOT NULL 
                             THEN EXTRACT(EPOCH FROM (m.t_finref - m.t_iniref))::int / 60 
                             ELSE 0 END, 0)
                )
            WHEN m.t_entrada IS NOT NULL AND v_fecha = CURRENT_DATE THEN
                GREATEST(0,
                    EXTRACT(EPOCH FROM (now() - m.t_entrada))::int / 60 -
                    COALESCE(
                        CASE WHEN m.t_iniref IS NOT NULL AND m.t_finref IS NOT NULL 
                             THEN EXTRACT(EPOCH FROM (m.t_finref - m.t_iniref))::int / 60 
                             WHEN m.t_iniref IS NOT NULL 
                             THEN EXTRACT(EPOCH FROM (now() - m.t_iniref))::int / 60
                             ELSE 0 END, 0)
                )
            ELSE 0
        END AS minutos_trabajados,
        -- Minutos de refrigerio
        CASE 
            WHEN m.t_iniref IS NOT NULL AND m.t_finref IS NOT NULL THEN
                GREATEST(0, EXTRACT(EPOCH FROM (m.t_finref - m.t_iniref))::int / 60)
            WHEN m.t_iniref IS NOT NULL AND v_fecha = CURRENT_DATE THEN
                GREATEST(0, EXTRACT(EPOCH FROM (now() - m.t_iniref))::int / 60)
            ELSE 0
        END AS minutos_refrigerio,
        -- Estado asistencia
        CASE 
            WHEN m.t_salida IS NOT NULL THEN 'JORNADA_FINALIZADA'::varchar
            WHEN m.t_iniref IS NOT NULL AND m.t_finref IS NULL THEN 'EN_REFRIGERIO'::varchar
            WHEN m.t_entrada IS NOT NULL THEN 'TRABAJANDO'::varchar
            ELSE 'SIN_ENTRADA'::varchar
        END AS estado_asistencia,
        COALESCE(m.m_metodo, '—')::varchar AS metodo,
        m.m_obs::varchar AS observacion,
        m.m_regpor::varchar AS registrado_por
    FROM personal p
    LEFT JOIN marcas m ON m.id_empleado = p.id_empleado
    ORDER BY p.nombre_sucursal, p.nombres;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_asistencia_sucursal_dia(uuid, bigint, date) TO anon, authenticated;

-- ============================================================================
-- 7) sp_registrar_marcacion_manual (RN-RH-07)
-- Registro de marcación excepcional por contingencia con auditoría inmutable
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_marcacion_manual(uuid, bigint, bigint, tipo_marcacion, timestamp, varchar);

CREATE OR REPLACE FUNCTION sp_registrar_marcacion_manual(
    p_token         UUID,
    p_id_empleado   BIGINT,
    p_id_sucursal   BIGINT,
    p_tipo          tipo_marcacion,
    p_fecha_hora    TIMESTAMP,
    p_motivo        VARCHAR
) RETURNS JSON AS $$
DECLARE
    v_supervisor    BIGINT;
    v_sucursal      BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
    v_emp_target    BIGINT;
    v_id_marcacion  BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_supervisor, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_supervisor IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    -- 2. Validar que el usuario sea ADMIN o SUPERVISOR
    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_supervisor;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos de supervisor para registrar marcaciones manuales.';
    END IF;

    -- 3. Validar empleado destino
    SELECT id_empresa INTO v_emp_target FROM empleados WHERE id_empleado = p_id_empleado;
    IF v_emp_target IS NULL OR v_emp_target <> v_empresa THEN
        RAISE EXCEPTION 'El empleado no pertenece a su empresa.';
    END IF;

    -- 4. Validar motivo obligatorio (RN-RH-07)
    IF p_motivo IS NULL OR length(trim(p_motivo)) < 5 THEN
        RAISE EXCEPTION 'Debe ingresar un motivo o justificación válido (mínimo 5 caracteres).';
    END IF;

    -- 5. Validar fecha/hora no futura
    IF p_fecha_hora > (now() + interval '5 minutes') THEN
        RAISE EXCEPTION 'La fecha y hora de la marcación no puede ser en el futuro.';
    END IF;

    -- 6. Insertar marca con método MANUAL y auditoría inmutable
    INSERT INTO marcaciones (
        id_empleado,
        id_sucursal,
        tipo_marcacion,
        metodo_marcacion,
        fecha_hora,
        observacion,
        created_by
    ) VALUES (
        p_id_empleado,
        p_id_sucursal,
        p_tipo,
        'MANUAL',
        p_fecha_hora,
        p_motivo,
        v_supervisor
    )
    RETURNING id_marcacion INTO v_id_marcacion;

    RETURN json_build_object(
        'success', true,
        'id_marcacion', v_id_marcacion,
        'tipo_marcacion', p_tipo,
        'fecha_hora', p_fecha_hora,
        'mensaje', 'Marcación manual registrada y auditada exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_marcacion_manual(uuid, bigint, bigint, tipo_marcacion, timestamp, varchar) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 0.1) ADECUACIÓN DE TABLA PERMISOS (RN-RH-08, RN-RH-09)
-- ----------------------------------------------------------------------------
ALTER TABLE permisos ADD COLUMN IF NOT EXISTS con_goce_haber BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE permisos ADD COLUMN IF NOT EXISTS dias INTEGER NOT NULL DEFAULT 1;
ALTER TABLE permisos ADD COLUMN IF NOT EXISTS fecha_resolucion TIMESTAMP;
ALTER TABLE permisos ADD COLUMN IF NOT EXISTS observacion_resolucion VARCHAR(250);

-- ============================================================================
-- 8) sp_solicitar_permiso (RN-RH-08)
-- Solicitud de vacaciones, licencias o permisos por el colaborador
-- ============================================================================
DROP FUNCTION IF EXISTS sp_solicitar_permiso(uuid, tipo_permiso, date, date, varchar, boolean);

CREATE OR REPLACE FUNCTION sp_solicitar_permiso(
    p_token         UUID,
    p_tipo          tipo_permiso,
    p_fecha_inicio  DATE,
    p_fecha_fin     DATE,
    p_motivo        VARCHAR,
    p_con_goce      BOOLEAN DEFAULT true
) RETURNS JSON AS $$
DECLARE
    v_empleado      BIGINT;
    v_sucursal      BIGINT;
    v_empresa       BIGINT;
    v_dias          INTEGER;
    v_id_permiso    BIGINT;
    v_con_goce      BOOLEAN;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    IF p_fecha_fin < p_fecha_inicio THEN
        RAISE EXCEPTION 'La fecha de fin no puede ser anterior a la fecha de inicio.';
    END IF;

    IF p_motivo IS NULL OR length(trim(p_motivo)) < 5 THEN
        RAISE EXCEPTION 'Debe ingresar un motivo o sustento de al menos 5 caracteres.';
    END IF;

    -- Cálculo de días calendario
    v_dias := (p_fecha_fin - p_fecha_inicio) + 1;

    -- Por defecto vacaciones y enfermedad son con goce de haber
    IF p_tipo IN ('VACACIONES', 'ENFERMEDAD') THEN
        v_con_goce := COALESCE(p_con_goce, true);
    ELSE
        v_con_goce := COALESCE(p_con_goce, false);
    END IF;

    -- Prevenir solapamientos con solicitudes activas
    IF EXISTS (
        SELECT 1 FROM permisos
        WHERE id_empleado = v_empleado
          AND estado IN ('PENDIENTE', 'APROBADO')
          AND fecha_inicio <= p_fecha_fin
          AND fecha_fin >= p_fecha_inicio
    ) THEN
        RAISE EXCEPTION 'Ya existe una solicitud de permiso vigente que coincide con el rango de fechas indicado.';
    END IF;

    INSERT INTO permisos (
        id_empleado,
        tipo_permiso,
        fecha_inicio,
        fecha_fin,
        dias,
        motivo,
        con_goce_haber,
        estado
    ) VALUES (
        v_empleado,
        p_tipo,
        p_fecha_inicio,
        p_fecha_fin,
        v_dias,
        trim(p_motivo),
        v_con_goce,
        'PENDIENTE'
    )
    RETURNING id_permiso INTO v_id_permiso;

    RETURN json_build_object(
        'success', true,
        'id_permiso', v_id_permiso,
        'dias', v_dias,
        'mensaje', 'Solicitud de ' || p_tipo::text || ' registrada exitosamente (' || v_dias || ' días).'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_solicitar_permiso(uuid, tipo_permiso, date, date, varchar, boolean) TO anon, authenticated;

-- ============================================================================
-- 9) sp_listar_mis_permisos (RN-RH-08)
-- Bandeja personal de solicitudes y vacaciones del colaborador
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_mis_permisos(uuid, int);

CREATE OR REPLACE FUNCTION sp_listar_mis_permisos(
    p_token UUID,
    p_anio  INT DEFAULT NULL
) RETURNS TABLE (
    id_permiso              BIGINT,
    tipo_permiso            VARCHAR(30),
    fecha_inicio            DATE,
    fecha_fin               DATE,
    dias                    INT,
    motivo                  VARCHAR(300),
    con_goce_haber          BOOLEAN,
    estado                  VARCHAR(20),
    fecha_solicitud         TIMESTAMP,
    aprobador               VARCHAR(150),
    fecha_resolucion        TIMESTAMP,
    observacion_resolucion  VARCHAR(250)
) AS $$
DECLARE
    v_empleado BIGINT;
    v_anio     INT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    v_anio := COALESCE(p_anio, EXTRACT(YEAR FROM CURRENT_DATE)::int);

    RETURN QUERY
    SELECT
        p.id_permiso,
        p.tipo_permiso::varchar,
        p.fecha_inicio,
        p.fecha_fin,
        p.dias,
        p.motivo,
        p.con_goce_haber,
        p.estado::varchar,
        p.created_at,
        (sup.nombres || ' ' || sup.apellidos)::varchar AS aprobador,
        p.fecha_resolucion,
        p.observacion_resolucion
    FROM permisos p
    LEFT JOIN empleados sup ON sup.id_empleado = p.aprobado_por
    WHERE p.id_empleado = v_empleado
      AND (EXTRACT(YEAR FROM p.fecha_inicio) = v_anio OR EXTRACT(YEAR FROM p.fecha_fin) = v_anio)
    ORDER BY p.fecha_inicio DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_mis_permisos(uuid, int) TO anon, authenticated;

-- ============================================================================
-- 10) sp_listar_permisos_empresa (RN-RH-08)
-- Consola de revisión y aprobación para Supervisores y Administradores
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_permisos_empresa(uuid, estado_permiso, int, bigint);

CREATE OR REPLACE FUNCTION sp_listar_permisos_empresa(
    p_token         UUID,
    p_estado        estado_permiso DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_id_sucursal   BIGINT DEFAULT NULL
) RETURNS TABLE (
    id_permiso              BIGINT,
    id_empleado             BIGINT,
    nombres_empleado        VARCHAR(150),
    cargo                   VARCHAR(80),
    nombre_sucursal         VARCHAR(100),
    tipo_permiso            VARCHAR(30),
    fecha_inicio            DATE,
    fecha_fin               DATE,
    dias                    INT,
    motivo                  VARCHAR(300),
    con_goce_haber          BOOLEAN,
    estado                  VARCHAR(20),
    fecha_solicitud         TIMESTAMP,
    aprobador               VARCHAR(150),
    fecha_resolucion        TIMESTAMP,
    observacion_resolucion  VARCHAR(250)
) AS $$
DECLARE
    v_supervisor    BIGINT;
    v_sucursal      BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
    v_anio          INT;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_supervisor, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_supervisor IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_supervisor;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Acceso restringido a supervisión.';
    END IF;

    v_anio := COALESCE(p_anio, EXTRACT(YEAR FROM CURRENT_DATE)::int);

    RETURN QUERY
    SELECT
        p.id_permiso,
        p.id_empleado,
        (e.nombres || ' ' || e.apellidos)::varchar AS nombres_empleado,
        e.cargo,
        COALESCE(s.nombre, 'Sin Sucursal')::varchar AS nombre_sucursal,
        p.tipo_permiso::varchar,
        p.fecha_inicio,
        p.fecha_fin,
        p.dias,
        p.motivo,
        p.con_goce_haber,
        p.estado::varchar,
        p.created_at,
        (sup.nombres || ' ' || sup.apellidos)::varchar AS aprobador,
        p.fecha_resolucion,
        p.observacion_resolucion
    FROM permisos p
    JOIN empleados e ON e.id_empleado = p.id_empleado
    LEFT JOIN sucursales s ON s.id_sucursal = e.sucursal_actual_id
    LEFT JOIN empleados sup ON sup.id_empleado = p.aprobado_por
    WHERE e.id_empresa = v_empresa
      AND (p_estado IS NULL OR p.estado = p_estado)
      AND (EXTRACT(YEAR FROM p.fecha_inicio) = v_anio OR EXTRACT(YEAR FROM p.fecha_fin) = v_anio)
      AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR s.id_sucursal = p_id_sucursal)
    ORDER BY 
        CASE WHEN p.estado = 'PENDIENTE' THEN 1 ELSE 2 END,
        p.fecha_inicio DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_permisos_empresa(uuid, estado_permiso, int, bigint) TO anon, authenticated;

-- ============================================================================
-- 11) sp_evaluar_permiso (RN-RH-08, RN-RH-09)
-- Aprobación o rechazo con distinción Con/Sin Goce de haber
-- ============================================================================
DROP FUNCTION IF EXISTS sp_evaluar_permiso(uuid, bigint, estado_permiso, boolean, varchar);

CREATE OR REPLACE FUNCTION sp_evaluar_permiso(
    p_token         UUID,
    p_id_permiso    BIGINT,
    p_nuevo_estado  estado_permiso,
    p_con_goce      BOOLEAN DEFAULT true,
    p_observacion   VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_supervisor    BIGINT;
    v_sucursal      BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
    v_emp_solicita  BIGINT;
    v_tipo          tipo_permiso;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_supervisor, v_sucursal, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_supervisor IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_supervisor;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para resolver solicitudes de permiso.';
    END IF;

    IF p_nuevo_estado NOT IN ('APROBADO', 'RECHAZADO') THEN
        RAISE EXCEPTION 'El nuevo estado debe ser APROBADO o RECHAZADO.';
    END IF;

    SELECT p.id_empleado, p.tipo_permiso
    INTO v_emp_solicita, v_tipo
    FROM permisos p
    JOIN empleados e ON e.id_empleado = p.id_empleado
    WHERE p.id_permiso = p_id_permiso
      AND e.id_empresa = v_empresa;

    IF v_emp_solicita IS NULL THEN
        RAISE EXCEPTION 'Permiso % no encontrado en su empresa.', p_id_permiso;
    END IF;

    UPDATE permisos
    SET estado = p_nuevo_estado,
        aprobado_por = v_supervisor,
        fecha_resolucion = now(),
        con_goce_haber = COALESCE(p_con_goce, con_goce_haber),
        observacion_resolucion = p_observacion,
        updated_at = now()
    WHERE id_permiso = p_id_permiso;

    RETURN json_build_object(
        'success', true,
        'id_permiso', p_id_permiso,
        'nuevo_estado', p_nuevo_estado,
        'con_goce_haber', p_con_goce,
        'mensaje', 'Solicitud ' || p_nuevo_estado::text || ' exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_evaluar_permiso(uuid, bigint, estado_permiso, boolean, varchar) TO anon, authenticated;

-- ============================================================================
-- 12) sp_listar_dias_no_laborados y sp_guardar_dia_no_laborado
-- Mantenimiento del calendario de feriados oficiales y corporativos
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_dias_no_laborados(uuid, int);

CREATE OR REPLACE FUNCTION sp_listar_dias_no_laborados(
    p_token UUID,
    p_anio  INT DEFAULT NULL
) RETURNS TABLE (
    id_dia_no_laborado  BIGINT,
    fecha               DATE,
    motivo              VARCHAR(150),
    es_nacional         BOOLEAN,
    created_at          TIMESTAMP
) AS $$
DECLARE
    v_empleado  BIGINT;
    v_empresa   BIGINT;
    v_anio      INT;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    v_anio := COALESCE(p_anio, EXTRACT(YEAR FROM CURRENT_DATE)::int);

    RETURN QUERY
    SELECT
        d.id_dia_no_laborado,
        d.fecha,
        d.motivo,
        (d.id_empresa IS NULL) AS es_nacional,
        d.created_at
    FROM dias_no_laborados d
    WHERE (d.id_empresa = v_empresa OR d.id_empresa IS NULL)
      AND EXTRACT(YEAR FROM d.fecha) = v_anio
    ORDER BY d.fecha ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_dias_no_laborados(uuid, int) TO anon, authenticated;

DROP FUNCTION IF EXISTS sp_guardar_dia_no_laborado(uuid, date, varchar, boolean);

CREATE OR REPLACE FUNCTION sp_guardar_dia_no_laborado(
    p_token     UUID,
    p_fecha     DATE,
    p_motivo    VARCHAR,
    p_nacional  BOOLEAN DEFAULT false
) RETURNS JSON AS $$
DECLARE
    v_empleado      BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
    v_target_emp    BIGINT;
    v_id            BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Acceso restringido a administradores y supervisores.';
    END IF;

    IF p_motivo IS NULL OR length(trim(p_motivo)) < 3 THEN
        RAISE EXCEPTION 'Debe ingresar una descripción o motivo válido.';
    END IF;

    v_target_emp := CASE WHEN p_nacional = true THEN NULL ELSE v_empresa END;

    INSERT INTO dias_no_laborados (id_empresa, fecha, motivo)
    VALUES (v_target_emp, p_fecha, trim(p_motivo))
    ON CONFLICT (id_empresa, fecha) DO UPDATE
    SET motivo = EXCLUDED.motivo
    RETURNING id_dia_no_laborado INTO v_id;

    RETURN json_build_object(
        'success', true,
        'id_dia_no_laborado', v_id,
        'mensaje', 'Día no laborable registrado exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_dia_no_laborado(uuid, date, varchar, boolean) TO anon, authenticated;

-- ============================================================================
-- 13) ADECUACIÓN DE TABLA PAGOS Y NUEVAS COLUMNAS (RN-RH-10, RN-RH-11, RN-AUD-01)
-- ============================================================================
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS id_empresa BIGINT REFERENCES empresas(id_empresa);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS id_cuenta_empresa BIGINT REFERENCES cuentas_empresa(id_cuenta_empresa);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS id_transaccion_cuenta BIGINT REFERENCES transacciones_cuenta_empresa(id_transaccion_cuenta);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS nro_operacion VARCHAR(50);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS salario_base NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS descuento_adelantos NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS descuento_ausencias NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS dias_sin_goce INT DEFAULT 0;
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS created_by BIGINT REFERENCES empleados(id_empleado);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS anulado_por BIGINT REFERENCES empleados(id_empleado);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS motivo_anulacion VARCHAR(250);
ALTER TABLE pagos ADD COLUMN IF NOT EXISTS fecha_anulacion TIMESTAMP;

-- ============================================================================
-- 14) sp_calcular_prepayroll_mes (RN-RH-09, RN-RH-11)
-- Cómputo atómico de nómina y pre-liquidación mensual por colaborador
-- ============================================================================
DROP FUNCTION IF EXISTS sp_calcular_prepayroll_mes(uuid, varchar, bigint);

CREATE OR REPLACE FUNCTION sp_calcular_prepayroll_mes(
    p_token         UUID,
    p_periodo       VARCHAR, -- 'YYYY-MM'
    p_id_sucursal   BIGINT DEFAULT NULL
) RETURNS TABLE (
    id_empleado             BIGINT,
    nombres                 VARCHAR,
    apellidos               VARCHAR,
    codigo_empleado         VARCHAR,
    numero_documento        VARCHAR,
    cargo                   VARCHAR,
    salario_base            NUMERIC(10,2),
    total_adelantos         NUMERIC(10,2),
    dias_sin_goce           INT,
    descuento_ausencias     NUMERIC(10,2),
    neto_pagar              NUMERIC(10,2),
    estado_pago             VARCHAR, -- 'PENDIENTE', 'LIQUIDADO'
    id_pago_honorario       BIGINT,
    fecha_pago_honorario    TIMESTAMP,
    nro_operacion           VARCHAR,
    cuenta_pagadora         VARCHAR
) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_empresa       BIGINT;
    v_sucursal_auth BIGINT;
    v_rol           VARCHAR(30);
    v_fecha_ini     DATE;
    v_fecha_fin     DATE;
BEGIN
    -- Validar token de sesión
    SELECT f.id_empleado, f.id_empresa, f.id_sucursal 
    INTO v_empleado_auth, v_empresa, v_sucursal_auth
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado_auth;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Acceso restringido a administradores y supervisores.';
    END IF;

    IF p_periodo IS NULL OR p_periodo !~ '^\d{4}-\d{2}$' THEN
        RAISE EXCEPTION 'Formato de período inválido. Debe ser YYYY-MM.';
    END IF;

    -- Rango de fechas del mes
    v_fecha_ini := TO_DATE(p_periodo || '-01', 'YYYY-MM-DD');
    v_fecha_fin := (DATE_TRUNC('month', v_fecha_ini) + INTERVAL '1 month - 1 day')::date;

    RETURN QUERY
    WITH adelantos_mes AS (
        SELECT 
            p.id_empleado,
            COALESCE(SUM(p.monto), 0.00)::NUMERIC(10,2) AS total_adelanto
        FROM pagos p
        WHERE p.id_empresa = v_empresa
          AND p.tipo_pago = 'ADELANTO'
          AND p.estado = 'PAGADO'
          AND p.periodo = p_periodo
        GROUP BY p.id_empleado
    ),
    ausencias_mes AS (
        SELECT 
            pm.id_empleado,
            COALESCE(SUM(
                GREATEST(0, (LEAST(pm.fecha_fin, v_fecha_fin) - GREATEST(pm.fecha_inicio, v_fecha_ini) + 1))
            ), 0)::INT AS total_dias_sin_goce
        FROM permisos pm
        WHERE pm.estado = 'APROBADO'
          AND pm.con_goce_haber = false
          AND pm.fecha_inicio <= v_fecha_fin
          AND pm.fecha_fin >= v_fecha_ini
        GROUP BY pm.id_empleado
    ),
    honorario_mes AS (
        SELECT 
            p.id_empleado,
            p.id_pago,
            p.created_at,
            p.nro_operacion,
            b.abreviatura || ' - ' || ce.numero_cuenta AS cuenta_info
        FROM pagos p
        LEFT JOIN cuentas_empresa ce ON p.id_cuenta_empresa = ce.id_cuenta_empresa
        LEFT JOIN bancos b ON ce.id_banco = b.id_banco
        WHERE p.id_empresa = v_empresa
          AND p.tipo_pago = 'HONORARIO'
          AND p.estado = 'PAGADO'
          AND p.periodo = p_periodo
    )
    SELECT
        e.id_empleado,
        e.nombres,
        e.apellidos,
        e.codigo_empleado,
        e.numero_documento,
        COALESCE(e.cargo, 'COLABORADOR')::VARCHAR,
        COALESCE(e.salario, 0.00)::NUMERIC(10,2) AS salario_base,
        COALESCE(ad.total_adelanto, 0.00)::NUMERIC(10,2) AS total_adelantos,
        COALESCE(au.total_dias_sin_goce, 0)::INT AS dias_sin_goce,
        ROUND((COALESCE(e.salario, 0.00) / 30.0) * COALESCE(au.total_dias_sin_goce, 0), 2)::NUMERIC(10,2) AS descuento_ausencias,
        GREATEST(
            0.00,
            ROUND(
                COALESCE(e.salario, 0.00) 
                - COALESCE(ad.total_adelanto, 0.00) 
                - ROUND((COALESCE(e.salario, 0.00) / 30.0) * COALESCE(au.total_dias_sin_goce, 0), 2),
                2
            )
        )::NUMERIC(10,2) AS neto_pagar,
        CASE WHEN hm.id_pago IS NOT NULL THEN 'LIQUIDADO'::VARCHAR ELSE 'PENDIENTE'::VARCHAR END AS estado_pago,
        hm.id_pago AS id_pago_honorario,
        hm.created_at AS fecha_pago_honorario,
        hm.nro_operacion::VARCHAR AS nro_operacion,
        hm.cuenta_info::VARCHAR AS cuenta_pagadora
    FROM empleados e
    LEFT JOIN adelantos_mes ad ON e.id_empleado = ad.id_empleado
    LEFT JOIN ausencias_mes au ON e.id_empleado = au.id_empleado
    LEFT JOIN honorario_mes hm ON e.id_empleado = hm.id_empleado
    WHERE e.id_empresa = v_empresa
      AND e.activo = true
      AND (
          p_id_sucursal IS NULL 
          OR p_id_sucursal = 0
          OR EXISTS (
              SELECT 1 FROM empleado_sucursal es
              WHERE es.id_empleado = e.id_empleado
                AND es.id_sucursal = p_id_sucursal
                AND es.activo = true
          )
      )
    ORDER BY e.apellidos ASC, e.nombres ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_calcular_prepayroll_mes(uuid, varchar, bigint) TO anon, authenticated;

-- ============================================================================
-- 15) sp_registrar_pago_adelanto (RN-RH-10, RN-FIN-01, RN-AUD-01)
-- Registro de adelanto con débito automático en transacciones_cuenta_empresa
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_pago_adelanto(uuid, bigint, bigint, numeric, varchar, varchar, varchar);

CREATE OR REPLACE FUNCTION sp_registrar_pago_adelanto(
    p_token             UUID,
    p_id_empleado       BIGINT,
    p_id_cuenta_empresa BIGINT,
    p_monto             NUMERIC,
    p_periodo           VARCHAR, -- 'YYYY-MM'
    p_nro_operacion     VARCHAR,
    p_observacion       VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado_auth     BIGINT;
    v_empresa           BIGINT;
    v_sucursal_auth     BIGINT;
    v_rol               VARCHAR(30);
    v_cuenta            RECORD;
    v_beneficiario      RECORD;
    v_id_tipo_trans     BIGINT;
    v_id_transaccion    BIGINT;
    v_id_pago           BIGINT;
    v_nuevo_saldo       NUMERIC(12,2);
    v_monto_clean       NUMERIC(10,2);
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_empresa, f.id_sucursal 
    INTO v_empleado_auth, v_empresa, v_sucursal_auth
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado_auth;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Solo administradores y supervisores pueden emitir adelantos de sueldo.';
    END IF;

    v_monto_clean := ROUND(COALESCE(p_monto, 0), 2);
    IF v_monto_clean <= 0 THEN
        RAISE EXCEPTION 'El monto del adelanto debe ser mayor a 0.00.';
    END IF;

    IF p_periodo IS NULL OR p_periodo !~ '^\d{4}-\d{2}$' THEN
        RAISE EXCEPTION 'Período inválido. Debe tener formato YYYY-MM.';
    END IF;

    IF p_nro_operacion IS NULL OR length(trim(p_nro_operacion)) < 3 THEN
        RAISE EXCEPTION 'Debe ingresar el número de operación bancario correspondiente.';
    END IF;

    -- 2. Validar empleado beneficiario
    SELECT id_empleado, nombres || ' ' || apellidos AS nombre_completo, salario, activo
    INTO v_beneficiario
    FROM empleados
    WHERE id_empleado = p_id_empleado AND id_empresa = v_empresa;

    IF v_beneficiario.id_empleado IS NULL THEN
        RAISE EXCEPTION 'El empleado no existe o no pertenece a la empresa.';
    END IF;

    IF v_beneficiario.activo = false THEN
        RAISE EXCEPTION 'No se pueden emitir adelantos a empleados inactivos o cesados.';
    END IF;

    -- 3. Validar cuenta corporativa origen
    SELECT * INTO v_cuenta
    FROM cuentas_empresa
    WHERE id_cuenta_empresa = p_id_cuenta_empresa AND id_empresa = v_empresa;

    IF v_cuenta.id_cuenta_empresa IS NULL THEN
        RAISE EXCEPTION 'La cuenta corporativa seleccionada no existe o no pertenece a la empresa.';
    END IF;

    IF v_cuenta.activo = false OR v_cuenta.estado NOT IN ('ACTIVO', 'ENUSO') THEN
        RAISE EXCEPTION 'La cuenta corporativa se encuentra inactiva o bloqueada para operar.';
    END IF;

    -- Validar anti-duplicados de Nro. de Operación bancaria
    IF EXISTS (
        SELECT 1 FROM transacciones_cuenta_empresa
        WHERE id_cuenta_empresa = p_id_cuenta_empresa
          AND TRIM(nro_operacion) = TRIM(p_nro_operacion)
          AND estado = 'ACTIVO'
    ) THEN
        RAISE EXCEPTION 'El número de operación bancario ya fue registrado previamente en esta cuenta.';
    END IF;

    -- 4. Obtener o registrar tipo de transacción para Adelanto de Sueldo
    SELECT id_tipo_transaccion INTO v_id_tipo_trans
    FROM tipos_transaccion
    WHERE nombre = 'ADELANTO_SUELDO'
    LIMIT 1;

    IF v_id_tipo_trans IS NULL THEN
        INSERT INTO tipos_transaccion (
            nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by
        ) VALUES (
            'ADELANTO_SUELDO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_empleado_auth
        ) RETURNING id_tipo_transaccion INTO v_id_tipo_trans;
    END IF;

    -- 5. Calcular nuevo saldo y registrar movimiento bancario
    v_nuevo_saldo := v_cuenta.saldo_actual - v_monto_clean;

    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa, id_tipo_transaccion, id_remesa,
        fecha_tran, nro_cuenta, nro_cuenta_dest, nro_operacion,
        naturaleza, monto_sal, observacion, created_by,
        id_empresa, estado
    ) VALUES (
        p_id_cuenta_empresa, v_id_tipo_trans, NULL,
        NOW(), v_cuenta.numero_cuenta, NULL, TRIM(p_nro_operacion),
        'EGRESO', v_monto_clean, 
        'Adelanto de sueldo: ' || v_beneficiario.nombre_completo || ' (' || p_periodo || ')',
        v_empleado_auth, v_empresa, 'ACTIVO'
    ) RETURNING id_transaccion_cuenta INTO v_id_transaccion;

    -- Actualizar saldo de cuenta corporativa
    UPDATE cuentas_empresa
    SET saldo_actual = v_nuevo_saldo,
        updated_at = NOW()
    WHERE id_cuenta_empresa = p_id_cuenta_empresa;

    -- 6. Insertar en tabla pagos
    INSERT INTO pagos (
        id_empleado, id_empresa, id_cuenta_empresa, id_transaccion_cuenta,
        tipo_pago, monto, periodo, fecha_pago, estado,
        nro_operacion, salario_base, observacion, created_by
    ) VALUES (
        p_id_empleado, v_empresa, p_id_cuenta_empresa, v_id_transaccion,
        'ADELANTO', v_monto_clean, p_periodo, CURRENT_DATE, 'PAGADO',
        TRIM(p_nro_operacion), COALESCE(v_beneficiario.salario, 0.00),
        p_observacion, v_empleado_auth
    ) RETURNING id_pago INTO v_id_pago;

    RETURN json_build_object(
        'success', true,
        'id_pago', v_id_pago,
        'id_transaccion_cuenta', v_id_transaccion,
        'monto_adelanto', v_monto_clean,
        'nuevo_saldo_cuenta', v_nuevo_saldo,
        'mensaje', 'Adelanto registrado y debitado de cuenta corporativa exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_pago_adelanto(uuid, bigint, bigint, numeric, varchar, varchar, varchar) TO anon, authenticated;

-- ============================================================================
-- 16) sp_registrar_liquidacion_mensual (RN-RH-10, RN-RH-11, RN-FIN-01)
-- Cierre de planilla mensual con liquidación automática de sueldo
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_liquidacion_mensual(uuid, bigint, bigint, varchar, varchar, varchar);

CREATE OR REPLACE FUNCTION sp_registrar_liquidacion_mensual(
    p_token             UUID,
    p_id_empleado       BIGINT,
    p_id_cuenta_empresa BIGINT,
    p_periodo           VARCHAR, -- 'YYYY-MM'
    p_nro_operacion     VARCHAR,
    p_observacion       VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado_auth     BIGINT;
    v_empresa           BIGINT;
    v_sucursal_auth     BIGINT;
    v_rol               VARCHAR(30);
    v_cuenta            RECORD;
    v_beneficiario      RECORD;
    v_fecha_ini         DATE;
    v_fecha_fin         DATE;
    
    v_salario_base      NUMERIC(10,2) := 0.00;
    v_total_adelantos   NUMERIC(10,2) := 0.00;
    v_dias_sin_goce     INT := 0;
    v_desc_ausencias    NUMERIC(10,2) := 0.00;
    v_neto_pagar        NUMERIC(10,2) := 0.00;
    
    v_id_tipo_trans     BIGINT;
    v_id_transaccion    BIGINT := NULL;
    v_id_pago           BIGINT;
    v_nuevo_saldo       NUMERIC(12,2);
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_empresa, f.id_sucursal 
    INTO v_empleado_auth, v_empresa, v_sucursal_auth
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado_auth;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Solo administradores y supervisores pueden liquidar sueldos.';
    END IF;

    IF p_periodo IS NULL OR p_periodo !~ '^\d{4}-\d{2}$' THEN
        RAISE EXCEPTION 'Período inválido. Debe tener formato YYYY-MM.';
    END IF;

    -- Validar si ya existe honorario pagado para este empleado y período
    IF EXISTS (
        SELECT 1 FROM pagos
        WHERE id_empleado = p_id_empleado
          AND id_empresa = v_empresa
          AND tipo_pago = 'HONORARIO'
          AND estado = 'PAGADO'
          AND periodo = p_periodo
    ) THEN
        RAISE EXCEPTION 'El empleado ya cuenta con una liquidación de sueldo registrada y pagada para el período %.', p_periodo;
    END IF;

    -- 2. Validar empleado
    SELECT id_empleado, nombres || ' ' || apellidos AS nombre_completo, salario, activo
    INTO v_beneficiario
    FROM empleados
    WHERE id_empleado = p_id_empleado AND id_empresa = v_empresa;

    IF v_beneficiario.id_empleado IS NULL THEN
        RAISE EXCEPTION 'El empleado no existe o no pertenece a la empresa.';
    END IF;

    v_salario_base := COALESCE(v_beneficiario.salario, 0.00);

    -- 3. Calcular adelantos y ausencias en el período
    v_fecha_ini := TO_DATE(p_periodo || '-01', 'YYYY-MM-DD');
    v_fecha_fin := (DATE_TRUNC('month', v_fecha_ini) + INTERVAL '1 month - 1 day')::date;

    SELECT COALESCE(SUM(p.monto), 0.00) INTO v_total_adelantos
    FROM pagos p
    WHERE p.id_empleado = p_id_empleado
      AND p.id_empresa = v_empresa
      AND p.tipo_pago = 'ADELANTO'
      AND p.estado = 'PAGADO'
      AND p.periodo = p_periodo;

    SELECT COALESCE(SUM(
        GREATEST(0, (LEAST(pm.fecha_fin, v_fecha_fin) - GREATEST(pm.fecha_inicio, v_fecha_ini) + 1))
    ), 0)::INT INTO v_dias_sin_goce
    FROM permisos pm
    WHERE pm.id_empleado = p_id_empleado
      AND pm.estado = 'APROBADO'
      AND pm.con_goce_haber = false
      AND pm.fecha_inicio <= v_fecha_fin
      AND pm.fecha_fin >= v_fecha_ini;

    v_desc_ausencias := ROUND((v_salario_base / 30.0) * v_dias_sin_goce, 2);
    v_neto_pagar := GREATEST(0.00, ROUND(v_salario_base - v_total_adelantos - v_desc_ausencias, 2));

    -- 4. Si el neto a pagar es mayor a 0, validar cuenta corporativa y realizar débito
    IF v_neto_pagar > 0 THEN
        IF p_id_cuenta_empresa IS NULL THEN
            RAISE EXCEPTION 'Debe seleccionar una cuenta bancaria corporativa para pagar el neto pendiente (S/ %).', v_neto_pagar;
        END IF;

        IF p_nro_operacion IS NULL OR length(trim(p_nro_operacion)) < 3 THEN
            RAISE EXCEPTION 'Debe ingresar el número de operación bancario de la transferencia.';
        END IF;

        SELECT * INTO v_cuenta
        FROM cuentas_empresa
        WHERE id_cuenta_empresa = p_id_cuenta_empresa AND id_empresa = v_empresa;

        IF v_cuenta.id_cuenta_empresa IS NULL THEN
            RAISE EXCEPTION 'La cuenta corporativa seleccionada no existe o no pertenece a la empresa.';
        END IF;

        IF v_cuenta.activo = false OR v_cuenta.estado NOT IN ('ACTIVO', 'ENUSO') THEN
            RAISE EXCEPTION 'La cuenta corporativa no se encuentra disponible para operar.';
        END IF;

        IF EXISTS (
            SELECT 1 FROM transacciones_cuenta_empresa
            WHERE id_cuenta_empresa = p_id_cuenta_empresa
              AND TRIM(nro_operacion) = TRIM(p_nro_operacion)
              AND estado = 'ACTIVO'
        ) THEN
            RAISE EXCEPTION 'El número de operación bancario ya fue registrado previamente en esta cuenta.';
        END IF;

        -- Tipo de transacción
        SELECT id_tipo_transaccion INTO v_id_tipo_trans
        FROM tipos_transaccion
        WHERE nombre = 'PAGO_PLANILLA'
        LIMIT 1;

        IF v_id_tipo_trans IS NULL THEN
            INSERT INTO tipos_transaccion (
                nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by
            ) VALUES (
                'PAGO_PLANILLA', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_empleado_auth
            ) RETURNING id_tipo_transaccion INTO v_id_tipo_trans;
        END IF;

        v_nuevo_saldo := v_cuenta.saldo_actual - v_neto_pagar;

        -- Insertar movimiento bancario
        INSERT INTO transacciones_cuenta_empresa (
            id_cuenta_empresa, id_tipo_transaccion, id_remesa,
            fecha_tran, nro_cuenta, nro_cuenta_dest, nro_operacion,
            naturaleza, monto_sal, observacion, created_by,
            id_empresa, estado
        ) VALUES (
            p_id_cuenta_empresa, v_id_tipo_trans, NULL,
            NOW(), v_cuenta.numero_cuenta, NULL, TRIM(p_nro_operacion),
            'EGRESO', v_neto_pagar,
            'Liquidación de sueldo: ' || v_beneficiario.nombre_completo || ' (' || p_periodo || ')',
            v_empleado_auth, v_empresa, 'ACTIVO'
        ) RETURNING id_transaccion_cuenta INTO v_id_transaccion;

        -- Actualizar saldo de cuenta
        UPDATE cuentas_empresa
        SET saldo_actual = v_nuevo_saldo,
            updated_at = NOW()
        WHERE id_cuenta_empresa = p_id_cuenta_empresa;
    END IF;

    -- 5. Registrar el pago de HONORARIO
    INSERT INTO pagos (
        id_empleado, id_empresa, id_cuenta_empresa, id_transaccion_cuenta,
        tipo_pago, monto, periodo, fecha_pago, estado,
        nro_operacion, salario_base, descuento_adelantos, descuento_ausencias,
        dias_sin_goce, observacion, created_by
    ) VALUES (
        p_id_empleado, v_empresa, p_id_cuenta_empresa, v_id_transaccion,
        'HONORARIO', v_neto_pagar, p_periodo, CURRENT_DATE, 'PAGADO',
        TRIM(p_nro_operacion), v_salario_base, v_total_adelantos, v_desc_ausencias,
        v_dias_sin_goce, p_observacion, v_empleado_auth
    ) RETURNING id_pago INTO v_id_pago;

    RETURN json_build_object(
        'success', true,
        'id_pago', v_id_pago,
        'salario_base', v_salario_base,
        'descuento_adelantos', v_total_adelantos,
        'dias_sin_goce', v_dias_sin_goce,
        'descuento_ausencias', v_desc_ausencias,
        'neto_pagado', v_neto_pagar,
        'nuevo_saldo_cuenta', v_nuevo_saldo,
        'mensaje', 'Liquidación de sueldo procesada exitosamente para el período ' || p_periodo || '.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_liquidacion_mensual(uuid, bigint, bigint, varchar, varchar, varchar) TO anon, authenticated;

-- ============================================================================
-- 17) sp_listar_pagos_empresa (RN-AUD-01, RN-RH-10)
-- Historial detallado de pagos, adelantos y liquidaciones
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_pagos_empresa(uuid, varchar, varchar, bigint, varchar);

CREATE OR REPLACE FUNCTION sp_listar_pagos_empresa(
    p_token         UUID,
    p_periodo       VARCHAR DEFAULT NULL,
    p_tipo_pago     VARCHAR DEFAULT NULL,
    p_id_empleado   BIGINT DEFAULT NULL,
    p_estado        VARCHAR DEFAULT NULL
) RETURNS TABLE (
    id_pago                 BIGINT,
    id_empleado             BIGINT,
    nombre_empleado         VARCHAR,
    codigo_empleado         VARCHAR,
    numero_documento        VARCHAR,
    cargo                   VARCHAR,
    tipo_pago               VARCHAR,
    monto                   NUMERIC(10,2),
    periodo                 VARCHAR,
    fecha_pago              DATE,
    estado                  VARCHAR,
    nro_operacion           VARCHAR,
    salario_base            NUMERIC(10,2),
    descuento_adelantos     NUMERIC(10,2),
    descuento_ausencias     NUMERIC(10,2),
    dias_sin_goce           INT,
    observacion             VARCHAR,
    cuenta_origen           VARCHAR,
    id_cuenta_empresa       BIGINT,
    id_transaccion_cuenta   BIGINT,
    created_at              TIMESTAMP,
    creado_por_nombre       VARCHAR,
    motivo_anulacion        VARCHAR,
    fecha_anulacion         TIMESTAMP
) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_empresa       BIGINT;
    v_rol           VARCHAR(30);
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado_auth, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado_auth;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Acceso restringido a administradores y supervisores.';
    END IF;

    RETURN QUERY
    SELECT 
        p.id_pago,
        e.id_empleado,
        (e.nombres || ' ' || e.apellidos)::VARCHAR AS nombre_empleado,
        e.codigo_empleado,
        e.numero_documento,
        COALESCE(e.cargo, 'COLABORADOR')::VARCHAR,
        p.tipo_pago::VARCHAR,
        p.monto,
        p.periodo,
        p.fecha_pago,
        p.estado::VARCHAR,
        p.nro_operacion,
        p.salario_base,
        p.descuento_adelantos,
        p.descuento_ausencias,
        p.dias_sin_goce,
        p.observacion,
        (b.abreviatura || ' - ' || ce.numero_cuenta)::VARCHAR AS cuenta_origen,
        p.id_cuenta_empresa,
        p.id_transaccion_cuenta,
        p.created_at,
        (c.nombres || ' ' || c.apellidos)::VARCHAR AS creado_por_nombre,
        p.motivo_anulacion,
        p.fecha_anulacion
    FROM pagos p
    JOIN empleados e ON p.id_empleado = e.id_empleado
    LEFT JOIN cuentas_empresa ce ON p.id_cuenta_empresa = ce.id_cuenta_empresa
    LEFT JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN empleados c ON p.created_by = c.id_empleado
    WHERE p.id_empresa = v_empresa
      AND (p_periodo IS NULL OR p.periodo = p_periodo)
      AND (p_tipo_pago IS NULL OR p.tipo_pago::VARCHAR = p_tipo_pago)
      AND (p_id_empleado IS NULL OR p.id_empleado = p_id_empleado)
      AND (p_estado IS NULL OR p.estado::VARCHAR = p_estado)
    ORDER BY p.id_pago DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_pagos_empresa(uuid, varchar, varchar, bigint, varchar) TO anon, authenticated;

-- ============================================================================
-- 18) sp_anular_pago (RN-AUD-01, RN-AUD-02, RN-RH-10)
-- Anulación inmutable de pago/adelanto y reversión de saldo bancario
-- ============================================================================
DROP FUNCTION IF EXISTS sp_anular_pago(uuid, bigint, varchar);

CREATE OR REPLACE FUNCTION sp_anular_pago(
    p_token     UUID,
    p_id_pago   BIGINT,
    p_motivo    VARCHAR
) RETURNS JSON AS $$
DECLARE
    v_empleado_auth     BIGINT;
    v_empresa           BIGINT;
    v_rol               VARCHAR(30);
    v_pago              RECORD;
    v_nuevo_saldo       NUMERIC(12,2);
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado_auth, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT rol::text INTO v_rol FROM empleados WHERE id_empleado = v_empleado_auth;
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'Solo administradores y supervisores pueden anular pagos.';
    END IF;

    IF p_motivo IS NULL OR length(trim(p_motivo)) < 5 THEN
        RAISE EXCEPTION 'Debe registrar un motivo de anulación válido (mínimo 5 caracteres).';
    END IF;

    SELECT * INTO v_pago
    FROM pagos
    WHERE id_pago = p_id_pago AND id_empresa = v_empresa;

    IF v_pago.id_pago IS NULL THEN
        RAISE EXCEPTION 'El registro de pago no existe.';
    END IF;

    IF v_pago.estado = 'ANULADO' THEN
        RAISE EXCEPTION 'El pago ya se encuentra anulado.';
    END IF;

    -- Si fue liquidación de honorario, verificar si existen pagos posteriores que dependan de este
    -- Revertir el saldo si hubo transacción de cuenta bancaria y monto > 0
    IF v_pago.id_cuenta_empresa IS NOT NULL AND v_pago.monto > 0 THEN
        UPDATE cuentas_empresa
        SET saldo_actual = saldo_actual + v_pago.monto,
            updated_at = NOW()
        WHERE id_cuenta_empresa = v_pago.id_cuenta_empresa
        RETURNING saldo_actual INTO v_nuevo_saldo;

        -- Marcar la transacción de cuenta como ANULADO
        IF v_pago.id_transaccion_cuenta IS NOT NULL THEN
            UPDATE transacciones_cuenta_empresa
            SET estado = 'ANULADO',
                observacion = COALESCE(observacion, '') || ' [ANULADO: ' || trim(p_motivo) || ']',
                updated_by = v_empleado_auth,
                updated_at = NOW()
            WHERE id_transaccion_cuenta = v_pago.id_transaccion_cuenta;
        END IF;
    END IF;

    -- Actualizar el pago
    UPDATE pagos
    SET estado = 'ANULADO',
        anulado_por = v_empleado_auth,
        motivo_anulacion = trim(p_motivo),
        fecha_anulacion = NOW(),
        updated_at = NOW()
    WHERE id_pago = p_id_pago;

    RETURN json_build_object(
        'success', true,
        'id_pago', p_id_pago,
        'nuevo_saldo_cuenta', v_nuevo_saldo,
        'mensaje', 'Pago anulado y saldo bancario restituido exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_pago(uuid, bigint, varchar) TO anon, authenticated;

-- ============================================================================
-- 19) sp_obtener_recibo_pago (RN-RH-11, RN-AUD-02)
-- Consulta de desglose estructurado para visor/impresión de recibo
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_recibo_pago(uuid, bigint);

CREATE OR REPLACE FUNCTION sp_obtener_recibo_pago(
    p_token     UUID,
    p_id_pago   BIGINT
) RETURNS JSON AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_empresa       BIGINT;
    v_resultado     JSON;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado_auth, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    SELECT json_build_object(
        'id_pago', p.id_pago,
        'tipo_pago', p.tipo_pago,
        'periodo', p.periodo,
        'fecha_pago', p.fecha_pago,
        'estado', p.estado,
        'monto_neto', p.monto,
        'salario_base', p.salario_base,
        'descuento_adelantos', p.descuento_adelantos,
        'descuento_ausencias', p.descuento_ausencias,
        'dias_sin_goce', p.dias_sin_goce,
        'nro_operacion', p.nro_operacion,
        'observacion', p.observacion,
        'created_at', p.created_at,
        'empleado', json_build_object(
            'id_empleado', e.id_empleado,
            'nombre_completo', e.nombres || ' ' || e.apellidos,
            'codigo_empleado', e.codigo_empleado,
            'numero_documento', e.numero_documento,
            'cargo', e.cargo,
            'fecha_ingreso', e.fecha_ingreso
        ),
        'empresa', json_build_object(
            'id_empresa', emp.id_empresa,
            'razon_social', emp.razon_social,
            'ruc', emp.ruc,
            'direccion', emp.direccion,
            'telefono', emp.telefono,
            'logo_url', emp.logo_url
        ),
        'cuenta_empresa', CASE WHEN ce.id_cuenta_empresa IS NOT NULL THEN json_build_object(
            'id_cuenta_empresa', ce.id_cuenta_empresa,
            'banco', b.nombre,
            'banco_abreviatura', b.abreviatura,
            'banco_logo_url', b.logo_url,
            'numero_cuenta', ce.numero_cuenta,
            'moneda', ce.moneda
        ) ELSE NULL END,
        'creado_por', c.nombres || ' ' || c.apellidos
    ) INTO v_resultado
    FROM pagos p
    JOIN empleados e ON p.id_empleado = e.id_empleado
    JOIN empresas emp ON p.id_empresa = emp.id_empresa
    LEFT JOIN cuentas_empresa ce ON p.id_cuenta_empresa = ce.id_cuenta_empresa
    LEFT JOIN bancos b ON ce.id_banco = b.id_banco
    LEFT JOIN empleados c ON p.created_by = c.id_empleado
    WHERE p.id_pago = p_id_pago AND p.id_empresa = v_empresa;

    IF v_resultado IS NULL THEN
        RAISE EXCEPTION 'Recibo de pago no encontrado.';
    END IF;

    RETURN v_resultado;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_recibo_pago(uuid, bigint) TO anon, authenticated;

-- ============================================================================
-- 20) sp_listar_directorio_personal (RN-RH-12)
-- Directorio corporativo de colaboradores con cálculo de cumpleaños y sedes
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_directorio_personal(uuid, bigint, varchar);

CREATE OR REPLACE FUNCTION sp_listar_directorio_personal(
    p_token         UUID,
    p_id_sucursal   BIGINT DEFAULT NULL,
    p_busqueda      VARCHAR DEFAULT NULL
) RETURNS TABLE (
    id_empleado             BIGINT,
    nombres                 VARCHAR,
    apellidos               VARCHAR,
    codigo_empleado         VARCHAR,
    numero_documento        VARCHAR,
    cargo                   VARCHAR,
    email                   VARCHAR,
    telefono                VARCHAR,
    direccion               VARCHAR,
    foto_url                TEXT,
    fecha_ingreso           DATE,
    fecha_nacimiento        DATE,
    sucursal_nombre         VARCHAR,
    edad_actual             INT,
    dia_cumple              INT,
    mes_cumple              INT,
    dias_faltantes_cumple   INT,
    es_cumpleanos_hoy       BOOLEAN,
    es_cumpleanos_semana    BOOLEAN,
    es_cumpleanos_mes       BOOLEAN
) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_empresa       BIGINT;
    v_q             VARCHAR;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado_auth, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    v_q := NULLIF(TRIM(p_busqueda), '');

    RETURN QUERY
    WITH datos_empleados AS (
        SELECT 
            e.id_empleado,
            e.nombres,
            e.apellidos,
            e.codigo_empleado,
            e.numero_documento,
            COALESCE(e.cargo, 'COLABORADOR')::VARCHAR AS cargo,
            e.email,
            e.telefono,
            e.direccion,
            e.foto_url,
            e.fecha_ingreso,
            e.fecha_nacimiento,
            COALESCE(s.nombre, 'OFICINA PRINCIPAL')::VARCHAR AS sucursal_nombre,
            CASE 
                WHEN e.fecha_nacimiento IS NOT NULL THEN
                    DATE_PART('year', AGE(CURRENT_DATE, e.fecha_nacimiento))::INT
                ELSE NULL 
            END AS edad_actual,
            CASE 
                WHEN e.fecha_nacimiento IS NOT NULL THEN
                    EXTRACT(DAY FROM e.fecha_nacimiento)::INT
                ELSE NULL 
            END AS dia_cumple,
            CASE 
                WHEN e.fecha_nacimiento IS NOT NULL THEN
                    EXTRACT(MONTH FROM e.fecha_nacimiento)::INT
                ELSE NULL 
            END AS mes_cumple,
            CASE 
                WHEN e.fecha_nacimiento IS NULL THEN 999
                WHEN TO_CHAR(e.fecha_nacimiento, 'MMDD') >= TO_CHAR(CURRENT_DATE, 'MMDD') THEN
                    (TO_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || TO_CHAR(e.fecha_nacimiento, 'MMDD'), 'YYYYMMDD') - CURRENT_DATE)::INT
                ELSE
                    (TO_DATE((EXTRACT(YEAR FROM CURRENT_DATE) + 1)::TEXT || TO_CHAR(e.fecha_nacimiento, 'MMDD'), 'YYYYMMDD') - CURRENT_DATE)::INT
            END AS dias_faltantes
        FROM empleados e
        LEFT JOIN empleado_sucursal es ON e.id_empleado = es.id_empleado AND es.activo = true
        LEFT JOIN sucursales s ON es.id_sucursal = s.id_sucursal
        WHERE e.id_empresa = v_empresa
          AND e.activo = true
          AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR es.id_sucursal = p_id_sucursal)
          AND (
              v_q IS NULL 
              OR e.nombres ILIKE '%' || v_q || '%'
              OR e.apellidos ILIKE '%' || v_q || '%'
              OR e.codigo_empleado ILIKE '%' || v_q || '%'
              OR e.numero_documento ILIKE '%' || v_q || '%'
              OR e.cargo ILIKE '%' || v_q || '%'
          )
    )
    SELECT
        d.id_empleado,
        d.nombres,
        d.apellidos,
        d.codigo_empleado,
        d.numero_documento,
        d.cargo,
        d.email,
        d.telefono,
        d.direccion,
        d.foto_url,
        d.fecha_ingreso,
        d.fecha_nacimiento,
        d.sucursal_nombre,
        d.edad_actual,
        d.dia_cumple,
        d.mes_cumple,
        d.dias_faltantes AS dias_faltantes_cumple,
        (d.dias_faltantes = 0) AS es_cumpleanos_hoy,
        (d.dias_faltantes >= 0 AND d.dias_faltantes <= 7) AS es_cumpleanos_semana,
        (d.mes_cumple = EXTRACT(MONTH FROM CURRENT_DATE)::INT) AS es_cumpleanos_mes
    FROM datos_empleados d
    ORDER BY d.dias_faltantes ASC, d.apellidos ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_directorio_personal(uuid, bigint, varchar) TO anon, authenticated;

-- ============================================================================
-- 21) fn_obtener_cumpleanos_alertas (RN-RH-12)
-- Notificaciones livianas de cumpleaños para Header y Dashboard
-- ============================================================================
DROP FUNCTION IF EXISTS fn_obtener_cumpleanos_alertas(uuid);

CREATE OR REPLACE FUNCTION fn_obtener_cumpleanos_alertas(
    p_token UUID
) RETURNS JSON AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_empresa       BIGINT;
    v_hoy           JSON;
    v_semana        JSON;
    v_mes           JSON;
    v_total_alertas INT := 0;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado_auth, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado_auth IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido.';
    END IF;

    -- Cumpleaños de hoy
    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_hoy
    FROM (
        SELECT 
            e.id_empleado,
            (e.nombres || ' ' || e.apellidos)::VARCHAR AS nombre_completo,
            COALESCE(e.cargo, 'COLABORADOR')::VARCHAR AS cargo,
            COALESCE(s.nombre, 'OFICINA PRINCIPAL')::VARCHAR AS sucursal,
            e.foto_url,
            DATE_PART('year', AGE(CURRENT_DATE, e.fecha_nacimiento))::INT AS edad_que_cumple
        FROM empleados e
        LEFT JOIN empleado_sucursal es ON e.id_empleado = es.id_empleado AND es.activo = true
        LEFT JOIN sucursales s ON es.id_sucursal = s.id_sucursal
        WHERE e.id_empresa = v_empresa
          AND e.activo = true
          AND e.fecha_nacimiento IS NOT NULL
          AND TO_CHAR(e.fecha_nacimiento, 'MMDD') = TO_CHAR(CURRENT_DATE, 'MMDD')
        ORDER BY e.nombres ASC
    ) t;

    -- Cumpleaños de los próximos 7 días (excluyendo hoy)
    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_semana
    FROM (
        SELECT 
            calc.id_empleado,
            calc.nombre_completo,
            calc.cargo,
            calc.sucursal,
            calc.foto_url,
            calc.dia,
            calc.mes,
            calc.dias_faltantes
        FROM (
            SELECT 
                e.id_empleado,
                (e.nombres || ' ' || e.apellidos)::VARCHAR AS nombre_completo,
                COALESCE(e.cargo, 'COLABORADOR')::VARCHAR AS cargo,
                COALESCE(s.nombre, 'OFICINA PRINCIPAL')::VARCHAR AS sucursal,
                e.foto_url,
                EXTRACT(DAY FROM e.fecha_nacimiento)::INT AS dia,
                EXTRACT(MONTH FROM e.fecha_nacimiento)::INT AS mes,
                CASE 
                    WHEN TO_CHAR(e.fecha_nacimiento, 'MMDD') >= TO_CHAR(CURRENT_DATE, 'MMDD') THEN
                        (TO_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || TO_CHAR(e.fecha_nacimiento, 'MMDD'), 'YYYYMMDD') - CURRENT_DATE)::INT
                    ELSE
                        (TO_DATE((EXTRACT(YEAR FROM CURRENT_DATE) + 1)::TEXT || TO_CHAR(e.fecha_nacimiento, 'MMDD'), 'YYYYMMDD') - CURRENT_DATE)::INT
                END AS dias_faltantes
            FROM empleados e
            LEFT JOIN empleado_sucursal es ON e.id_empleado = es.id_empleado AND es.activo = true
            LEFT JOIN sucursales s ON es.id_sucursal = s.id_sucursal
            WHERE e.id_empresa = v_empresa
              AND e.activo = true
              AND e.fecha_nacimiento IS NOT NULL
        ) calc
        WHERE calc.dias_faltantes BETWEEN 1 AND 7
        ORDER BY calc.dias_faltantes ASC
    ) t;

    -- Cumpleaños de todo el mes actual
    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_mes
    FROM (
        SELECT 
            e.id_empleado,
            (e.nombres || ' ' || e.apellidos)::VARCHAR AS nombre_completo,
            COALESCE(e.cargo, 'COLABORADOR')::VARCHAR AS cargo,
            COALESCE(s.nombre, 'OFICINA PRINCIPAL')::VARCHAR AS sucursal,
            EXTRACT(DAY FROM e.fecha_nacimiento)::INT AS dia,
            EXTRACT(MONTH FROM e.fecha_nacimiento)::INT AS mes,
            (TO_CHAR(e.fecha_nacimiento, 'MMDD') = TO_CHAR(CURRENT_DATE, 'MMDD')) AS es_hoy
        FROM empleados e
        LEFT JOIN empleado_sucursal es ON e.id_empleado = es.id_empleado AND es.activo = true
        LEFT JOIN sucursales s ON es.id_sucursal = s.id_sucursal
        WHERE e.id_empresa = v_empresa
          AND e.activo = true
          AND e.fecha_nacimiento IS NOT NULL
          AND EXTRACT(MONTH FROM e.fecha_nacimiento) = EXTRACT(MONTH FROM CURRENT_DATE)
        ORDER BY EXTRACT(DAY FROM e.fecha_nacimiento) ASC
    ) t;

    v_total_alertas := json_array_length(v_hoy) + json_array_length(v_semana);

    RETURN json_build_object(
        'success', true,
        'total_alertas', v_total_alertas,
        'hoy', v_hoy,
        'proximos_7_dias', v_semana,
        'mes', v_mes
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_obtener_cumpleanos_alertas(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';


