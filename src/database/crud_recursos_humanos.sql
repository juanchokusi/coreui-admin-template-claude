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

    -- Obtener nombre del empleado
    SELECT nombres || ' ' || apellidos INTO v_nombre 
    FROM empleados WHERE id_empleado = v_empleado;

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
-- ============================================================================
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion, metodo_marcacion);
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion, varchar);
DROP FUNCTION IF EXISTS sp_marcar_asistencia_app(uuid, tipo_marcacion);

CREATE OR REPLACE FUNCTION sp_marcar_asistencia_app(
    p_token         UUID,
    p_tipo          tipo_marcacion,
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
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal, f.id_sesion, f.id_empresa
    INTO v_empleado, v_sucursal, v_sesion, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token de sesión inválido o sesión cerrada.';
    END IF;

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

    CASE p_tipo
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
        p_tipo,
        'WEB',
        p_observacion,
        v_empleado
    )
    RETURNING id_marcacion INTO v_id_marcacion;

    RETURN json_build_object(
        'success', true,
        'id_marcacion', v_id_marcacion,
        'tipo_marcacion', p_tipo,
        'fecha_hora', now(),
        'nuevo_estado', v_nuevo_estado,
        'mensaje', 'Marcación de ' || p_tipo::text || ' registrada exitosamente.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_marcar_asistencia_app(uuid, tipo_marcacion, varchar) TO anon, authenticated;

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
    v_entrada       TIMESTAMP;
    v_salida        TIMESTAMP;
BEGIN
    SELECT f.id_empleado INTO v_empleado
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('success', false, 'tiene_entrada', false, 'mensaje', 'Token inválido.');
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

NOTIFY pgrst, 'reload schema';


