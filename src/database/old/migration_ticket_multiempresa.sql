-- ============================================================================
-- Migración: Tabla configuracion_ticket a Multi-empresa
-- ============================================================================

-- 1. Eliminar la tabla actual para recrearla
DROP TABLE IF EXISTS configuracion_ticket CASCADE;

-- 2. Crear la tabla con id_empresa
CREATE TABLE configuracion_ticket (
    id bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa) on delete cascade,
    -- Si es NULL, representa la configuración global de la EMPRESA. 
    -- Si tiene un ID, representa la excepción de esa sucursal.
    id_sucursal bigint references sucursales(id_sucursal) on delete cascade,
    -- Logos
    logo_1_url varchar(1000),
    -- Mensajes (pueden sobreescribirse por sucursal)
    empresa_nombre varchar(255),
    empresa_mensaje varchar(255),
    agencia_info text,
    msj_sec_7 varchar(500),
    msj_sec_8 varchar(300),

    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);

-- Garantizar que solo exista un registro por sucursal (y un solo registro global por empresa)
CREATE UNIQUE INDEX idx_configuracion_ticket_sucursal 
ON configuracion_ticket (id_empresa, COALESCE(id_sucursal, 0));

COMMENT ON TABLE configuracion_ticket IS 'Almacena la configuración visual de los tickets de impresión, soportando una configuración global por empresa y excepciones por sucursal.';

-- ============================================================================
-- 3. Actualizar Funciones Relacionadas
-- ============================================================================

-- sp_obtener_ticket_config
CREATE OR REPLACE FUNCTION sp_obtener_ticket_config(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_empresa bigint;
    v_global JSON;
    v_branch JSON;
    v_merged JSON;
BEGIN
    -- Validar sesión y obtener empleado (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT id_empresa INTO v_empresa FROM empleados WHERE id_empleado = v_empleado;

    -- Obtener la configuración global (id_sucursal IS NULL)
    SELECT row_to_json(t) INTO v_global
    FROM (
        SELECT * FROM configuracion_ticket WHERE id_empresa = v_empresa AND id_sucursal IS NULL
    ) t;

    -- Obtener la configuración específica de la sucursal (si aplica)
    IF p_id_sucursal IS NOT NULL THEN
        SELECT row_to_json(t) INTO v_branch
        FROM (
            SELECT * FROM configuracion_ticket WHERE id_empresa = v_empresa AND id_sucursal = p_id_sucursal
        ) t;
    END IF;

    -- Hacer el Merge en Base de Datos
    -- Prioridad: Sucursal -> Global
    SELECT json_build_object(
        'logo_1_url', COALESCE(v_global->>'logo_1_url', ''),
        'empresa_nombre', COALESCE(v_branch->>'empresa_nombre', v_global->>'empresa_nombre', ''),
        'empresa_mensaje', COALESCE(v_branch->>'empresa_mensaje', v_global->>'empresa_mensaje', ''),
        'agencia_info', COALESCE(v_branch->>'agencia_info', v_global->>'agencia_info', ''),
        'msj_sec_7', COALESCE(v_branch->>'msj_sec_7', v_global->>'msj_sec_7', ''),
        'msj_sec_8', COALESCE(v_branch->>'msj_sec_8', v_global->>'msj_sec_8', '')
    ) INTO v_merged;

    -- Retornamos los 3 objetos para que React dibuje el formulario y el PDF
    RETURN json_build_object(
        'globalData', v_global,
        'branchData', v_branch,
        'result', v_merged
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;


-- sp_guardar_ticket_config
CREATE OR REPLACE FUNCTION sp_guardar_ticket_config(
    p_token UUID,
    p_id_sucursal BIGINT,
    p_logo_1_url VARCHAR,
    p_empresa_nombre VARCHAR,
    p_empresa_mensaje VARCHAR,
    p_agencia_info TEXT,
    p_msj_sec_7 VARCHAR,
    p_msj_sec_8 VARCHAR
) RETURNS VOID AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_empresa bigint;
    v_id bigint;
BEGIN
    -- Validar sesión (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    SELECT id_empresa INTO v_empresa FROM empleados WHERE id_empleado = v_empleado;

    -- Buscar si ya existe la configuración (Upsert logic)
    IF p_id_sucursal IS NULL THEN
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_empresa = v_empresa AND id_sucursal IS NULL;
    ELSE
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_empresa = v_empresa AND id_sucursal = p_id_sucursal;
    END IF;

    IF v_id IS NOT NULL THEN
        UPDATE configuracion_ticket SET
            logo_1_url = COALESCE(p_logo_1_url, logo_1_url),
            empresa_nombre = p_empresa_nombre,
            empresa_mensaje = p_empresa_mensaje,
            agencia_info = p_agencia_info,
            msj_sec_7 = p_msj_sec_7,
            msj_sec_8 = p_msj_sec_8,
            updated_at = NOW()
        WHERE id = v_id;
    ELSE
        INSERT INTO configuracion_ticket (
            id_empresa, id_sucursal, logo_1_url, 
            empresa_nombre, empresa_mensaje, agencia_info, 
            msj_sec_7, msj_sec_8
        ) VALUES (
            v_empresa, p_id_sucursal, p_logo_1_url, 
            p_empresa_nombre, p_empresa_mensaje, p_agencia_info, 
            p_msj_sec_7, p_msj_sec_8
        );
    END IF;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

