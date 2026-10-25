-- ============================================================================
-- crud_tickets_comprobantes.sql
-- Módulo: Comprobantes de Pago y Configuración de Tickets
-- Códigos de Módulo: MOD-15, MOD-16
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_obtener_ticket_config (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_ticket_config.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_ticket_config(
    p_token UUID,
    v_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_global JSON;
    v_branch JSON;
    v_merged JSON;
BEGIN
    -- Validar sesión y obtener empleado (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    -- Obtener la configuración global (id_sucursal IS NULL)
    SELECT row_to_json(t) INTO v_global
    FROM (
        SELECT * FROM configuracion_ticket WHERE id_sucursal IS NULL
    ) t;

    -- Obtener la configuración específica de la sucursal (si aplica)
    IF v_sucursal IS NOT NULL THEN
        SELECT row_to_json(t) INTO v_branch
        FROM (
            SELECT * FROM configuracion_ticket WHERE id_sucursal = v_sucursal
        ) t;
    END IF;

    -- Hacer el Merge en Base de Datos
    -- Prioridad: Sucursal -> Global
    SELECT json_build_object(
        'logo_1_url', COALESCE(v_global->>'logo_1_url', ''),
        'logo_2_url', COALESCE(v_global->>'logo_2_url', ''),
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

-- ============================================================================
-- sp_guardar_ticket_config (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_ticket_config.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_ticket_config(
    p_token UUID,
    v_sucursal BIGINT,
    p_logo_1_url VARCHAR,
    p_logo_2_url VARCHAR,
    p_empresa_nombre VARCHAR,
    p_empresa_mensaje VARCHAR,
    p_agencia_info TEXT,
    p_msj_sec_7 VARCHAR,
    p_msj_sec_8 VARCHAR
) RETURNS VOID AS $function$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_id bigint;
BEGIN
    -- Validar sesión (Seguridad)
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal 
    FROM fn_validar_token(p_token) f;

    -- Buscar si ya existe la configuración (Upsert logic)
    IF v_sucursal IS NULL THEN
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_sucursal IS NULL;
    ELSE
        SELECT id INTO v_id FROM configuracion_ticket WHERE id_sucursal = v_sucursal;
    END IF;

    IF v_id IS NOT NULL THEN
        UPDATE configuracion_ticket SET
            logo_1_url = COALESCE(p_logo_1_url, logo_1_url),
            logo_2_url = COALESCE(p_logo_2_url, logo_2_url),
            empresa_nombre = p_empresa_nombre,
            empresa_mensaje = p_empresa_mensaje,
            agencia_info = p_agencia_info,
            msj_sec_7 = p_msj_sec_7,
            msj_sec_8 = p_msj_sec_8,
            updated_at = NOW()
        WHERE id = v_id;
    ELSE
        INSERT INTO configuracion_ticket (
            id_sucursal, logo_1_url, logo_2_url, 
            empresa_nombre, empresa_mensaje, agencia_info, 
            msj_sec_7, msj_sec_8
        ) VALUES (
            v_sucursal, p_logo_1_url, p_logo_2_url, 
            p_empresa_nombre, p_empresa_mensaje, p_agencia_info, 
            p_msj_sec_7, p_msj_sec_8
        );
    END IF;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_configuracion_ticket (Fuente: funciones_remesas.sql)
-- ============================================================================
-- Guardar/Actualizar Configuración de Ticket (UPSERT)
CREATE OR REPLACE FUNCTION sp_guardar_configuracion_ticket(
    p_token UUID,
    p_id_empresa BIGINT,
    p_id_sucursal BIGINT, -- NULL si es global
    p_id_tipo_comprobante BIGINT,
    p_logo_1_url TEXT,
    p_empresa_nombre TEXT,
    p_empresa_mensaje TEXT,
    p_agencia_info TEXT,
    p_msj_sec_7 TEXT,
    p_msj_sec_8 TEXT,
    p_visibilidad_secciones JSONB DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_id_config BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Upsert lógico manejando el null en sucursal con COALESCE
    INSERT INTO configuracion_ticket (
        id_empresa, id_sucursal, id_tipo_comprobante, 
        logo_1_url, empresa_nombre, empresa_mensaje, 
        agencia_info, msj_sec_7, msj_sec_8, visibilidad_secciones
    ) 
    VALUES (
        p_id_empresa, p_id_sucursal, p_id_tipo_comprobante,
        p_logo_1_url, p_empresa_nombre, p_empresa_mensaje,
        p_agencia_info, p_msj_sec_7, p_msj_sec_8, p_visibilidad_secciones
    )
    ON CONFLICT (id_empresa, COALESCE(id_sucursal, 0), id_tipo_comprobante)
    DO UPDATE SET 
        logo_1_url = EXCLUDED.logo_1_url,
        empresa_nombre = EXCLUDED.empresa_nombre,
        empresa_mensaje = EXCLUDED.empresa_mensaje,
        agencia_info = EXCLUDED.agencia_info,
        msj_sec_7 = EXCLUDED.msj_sec_7,
        msj_sec_8 = EXCLUDED.msj_sec_8,
        visibilidad_secciones = COALESCE(EXCLUDED.visibilidad_secciones, configuracion_ticket.visibilidad_secciones),
        updated_at = NOW()
    RETURNING id INTO v_id_config;

    RETURN json_build_object('exito', true, 'mensaje', 'Configuración de ticket guardada con éxito.', 'id_config', v_id_config);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon;

-- ============================================================================
-- sp_obtener_configuracion_ticket (Fuente: funciones_remesas.sql)
-- ============================================================================
-- Obtener la Configuración del Ticket (Global y Sucursal para edición)
CREATE OR REPLACE FUNCTION sp_obtener_configuracion_ticket(
    p_token UUID DEFAULT NULL,
    p_id_empresa BIGINT DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL, -- NULL o 0 si se consulta solo la global
    p_id_tipo_comprobante BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_empresa_nombre TEXT;
    v_empresa_direccion TEXT;
    v_empresa_telefono TEXT;
    v_sucursal_efectiva BIGINT;
    v_global JSON;
    v_branch JSON;
BEGIN
    -- 1. Validar autenticación si se envía token
    IF p_token IS NOT NULL THEN
        BEGIN
            SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_token 
            FROM fn_validar_token(p_token) f;

            -- Obtener empresa del empleado autenticado como fallback principal
            SELECT e.id_empresa INTO v_empresa 
            FROM empleados e 
            WHERE e.id_empleado = v_empleado;
        EXCEPTION WHEN OTHERS THEN
            -- Si el token expiró o falló pero se envió p_id_empresa explícito, no frenar la lectura del template
            IF p_id_empresa IS NULL THEN
                RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
            END IF;
        END;
    END IF;

    -- Resolver empresa efectiva si se envió explícitamente p_id_empresa
    IF p_id_empresa IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM empresas WHERE id_empresa = p_id_empresa) THEN
            v_empresa := p_id_empresa;
        ELSIF EXISTS (SELECT 1 FROM sucursales WHERE id_sucursal = p_id_empresa) THEN
            SELECT s.id_empresa INTO v_empresa FROM sucursales s WHERE s.id_sucursal = p_id_empresa;
            IF p_id_sucursal IS NULL THEN
                v_sucursal_efectiva := p_id_empresa;
            END IF;
        END IF;
    END IF;

    -- Si no se pudo determinar la empresa
    IF v_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Empresa no identificada.');
    END IF;

    -- Resolver sucursal efectiva (descartando 0 o nulos)
    IF v_sucursal_efectiva IS NULL AND p_id_sucursal IS NOT NULL AND p_id_sucursal != 0 THEN
        v_sucursal_efectiva := p_id_sucursal;
    END IF;

    -- Obtener datos base de la empresa para fallback de nombre
    SELECT razon_social, direccion, telefono 
    INTO v_empresa_nombre, v_empresa_direccion, v_empresa_telefono
    FROM empresas 
    WHERE id_empresa = v_empresa;

    -- 2. Obtener la configuración Global (id_sucursal IS NULL o id_sucursal = 0)
    -- Si p_id_tipo_comprobante viene definido, se filtra ESTRICTAMENTE por ese tipo de comprobante.
    -- Si p_id_tipo_comprobante es NULL, se toma la configuración global disponible más reciente.
    IF p_id_tipo_comprobante IS NOT NULL THEN
        SELECT row_to_json(c) INTO v_global
        FROM configuracion_ticket c
        WHERE c.id_empresa = v_empresa 
          AND (c.id_sucursal IS NULL OR c.id_sucursal = 0)
          AND c.id_tipo_comprobante = p_id_tipo_comprobante
        ORDER BY c.id DESC
        LIMIT 1;
    ELSE
        SELECT row_to_json(c) INTO v_global
        FROM configuracion_ticket c
        WHERE c.id_empresa = v_empresa 
          AND (c.id_sucursal IS NULL OR c.id_sucursal = 0)
        ORDER BY c.id DESC
        LIMIT 1;

        -- Fallback solo si p_id_tipo_comprobante era NULL y no había global
        IF v_global IS NULL THEN
            SELECT row_to_json(c) INTO v_global
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa
            ORDER BY c.id DESC
            LIMIT 1;
        END IF;
    END IF;

    -- 3. Si se solicitó una sucursal específica, obtener la configuración de dicha sucursal
    IF v_sucursal_efectiva IS NOT NULL AND v_sucursal_efectiva != 0 THEN
        IF p_id_tipo_comprobante IS NOT NULL THEN
            SELECT row_to_json(c) INTO v_branch
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa 
              AND c.id_sucursal = v_sucursal_efectiva 
              AND c.id_tipo_comprobante = p_id_tipo_comprobante
            ORDER BY c.id DESC
            LIMIT 1;
        ELSE
            SELECT row_to_json(c) INTO v_branch
            FROM configuracion_ticket c
            WHERE c.id_empresa = v_empresa 
              AND c.id_sucursal = v_sucursal_efectiva 
            ORDER BY c.id DESC
            LIMIT 1;
        END IF;
    END IF;

    -- 4. Si v_global no existe aún para este comprobante específico, proporcionar un template base de empresa
    IF v_global IS NULL AND p_id_tipo_comprobante IS NOT NULL THEN
        -- Si existe logo en alguna otra plantilla global de la misma empresa, reutilizarlo para comodidad
        v_global := json_build_object(
            'id', NULL,
            'id_empresa', v_empresa,
            'id_sucursal', NULL,
            'id_tipo_comprobante', p_id_tipo_comprobante,
            'logo_1_url', (SELECT logo_1_url FROM configuracion_ticket WHERE id_empresa = v_empresa AND logo_1_url IS NOT NULL ORDER BY id DESC LIMIT 1),
            'empresa_nombre', COALESCE(v_empresa_nombre, ''),
            'empresa_mensaje', '',
            'agencia_info', COALESCE('Dir: ' || NULLIF(v_empresa_direccion, '') || E'\n' || 'Telf: ' || NULLIF(v_empresa_telefono, ''), ''),
            'msj_sec_7', '',
            'msj_sec_8', '',
            'visibilidad_secciones', '{"mostrar_logo": true, "mostrar_empresa_nombre": true, "mostrar_mensaje_empresa": true, "mostrar_agencia_info": true, "mostrar_msj_sec_7": true, "mostrar_msj_sec_8": true, "mostrar_firma_huella": true, "mostrar_auditoria": true}'::jsonb
        );
    END IF;

    RETURN json_build_object(
        'exito', true,
        'globalData', COALESCE(v_global, '{}'::json),
        'branchData', COALESCE(v_branch, '{}'::json)
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_ticket(UUID, BIGINT, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- sp_obtener_tipos_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- Listar Tipos de Comprobante (opcionalmente filtrado por empresa)
CREATE OR REPLACE FUNCTION sp_obtener_tipos_comprobante(
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_resultado JSON;
BEGIN
    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT id_tipo_comprobante, id_empresa, nombre, es_fiscal, genera_correlativo, activo 
        FROM tipo_comprobante 
        WHERE activo = true
          AND (p_id_empresa IS NULL OR id_empresa = p_id_empresa)
        ORDER BY id_tipo_comprobante
    ) t;
    
    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_tipos_comprobante(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_tipos_comprobante(BIGINT) TO anon;

-- ============================================================================
-- sp_listar_tipos_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 1. Listar Tipos de Comprobante (Filtrado por Empresa)
CREATE OR REPLACE FUNCTION sp_listar_tipos_comprobante(
    p_token UUID,
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_id_empresa BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa_sesion FROM empleados e WHERE e.id_empleado = v_empleado;

    v_id_empresa := COALESCE(p_id_empresa, v_empresa_sesion);

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT 
            tc.id_tipo_comprobante,
            tc.id_empresa,
            tc.nombre,
            tc.es_fiscal,
            tc.genera_correlativo,
            tc.activo,
            tc.created_at,
            tc.updated_at,
            (
                SELECT COUNT(*)::INT 
                FROM numeracion_comprobantes nc 
                WHERE nc.id_tipo_comprobante = tc.id_tipo_comprobante
            ) AS total_series
        FROM tipo_comprobante tc
        WHERE (v_id_empresa IS NULL OR tc.id_empresa = v_id_empresa)
        ORDER BY tc.id_tipo_comprobante ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_tipo_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 2. Guardar o Actualizar Tipo de Comprobante
CREATE OR REPLACE FUNCTION sp_guardar_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_empresa BIGINT,
    p_nombre VARCHAR,
    p_es_fiscal BOOLEAN,
    p_genera_correlativo BOOLEAN,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_id_empresa BIGINT;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa INTO v_empresa_sesion FROM empleados e WHERE e.id_empleado = v_empleado;

    v_id_empresa := COALESCE(p_id_empresa, v_empresa_sesion);
    IF v_id_empresa IS NULL THEN
        RAISE EXCEPTION 'Debe especificar una empresa válida.';
    END IF;

    IF TRIM(COALESCE(p_nombre, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del tipo de comprobante no puede estar vacío.';
    END IF;

    IF p_id_tipo_comprobante IS NULL OR p_id_tipo_comprobante = 0 THEN
        INSERT INTO tipo_comprobante (
            id_empresa,
            nombre,
            es_fiscal,
            genera_correlativo,
            activo
        ) VALUES (
            v_id_empresa,
            TRIM(p_nombre),
            COALESCE(p_es_fiscal, false),
            COALESCE(p_genera_correlativo, false),
            COALESCE(p_activo, true)
        )
        RETURNING id_tipo_comprobante INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Tipo de comprobante registrado con éxito.',
            'id_tipo_comprobante', v_id_nuevo
        );
    ELSE
        UPDATE tipo_comprobante
        SET nombre = TRIM(p_nombre),
            es_fiscal = COALESCE(p_es_fiscal, false),
            genera_correlativo = COALESCE(p_genera_correlativo, false),
            activo = COALESCE(p_activo, true),
            updated_at = NOW()
        WHERE id_tipo_comprobante = p_id_tipo_comprobante;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Tipo de comprobante actualizado con éxito.',
            'id_tipo_comprobante', p_id_tipo_comprobante
        );
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_cambiar_estado_tipo_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 3. Cambiar Estado (Activar/Desactivar) de Tipo de Comprobante
CREATE OR REPLACE FUNCTION sp_cambiar_estado_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    UPDATE tipo_comprobante
    SET activo = p_activo,
        updated_at = NOW()
    WHERE id_tipo_comprobante = p_id_tipo_comprobante;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', CASE WHEN p_activo THEN 'Tipo de comprobante activado correctamente.' ELSE 'Tipo de comprobante desactivado correctamente.' END
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_numeracion_comprobantes (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 4. Listar Numeraciones y Series de Comprobantes
CREATE OR REPLACE FUNCTION sp_listar_numeracion_comprobantes(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT 
            nc.id_numeracion,
            nc.id_empresa,
            nc.id_sucursal,
            s.nombre AS sucursal_nombre,
            s.codigo AS sucursal_codigo,
            nc.id_tipo_comprobante,
            nc.serie,
            nc.correlativo_actual,
            nc.created_at,
            nc.updated_at
        FROM numeracion_comprobantes nc
        JOIN sucursales s ON nc.id_sucursal = s.id_sucursal
        WHERE nc.id_tipo_comprobante = p_id_tipo_comprobante
          AND (p_id_sucursal IS NULL OR nc.id_sucursal = p_id_sucursal)
        ORDER BY s.nombre ASC, nc.serie ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_numeracion_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 5. Guardar o Actualizar Numeración/Serie
CREATE OR REPLACE FUNCTION sp_guardar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT,
    p_id_empresa BIGINT,
    p_id_sucursal BIGINT,
    p_id_tipo_comprobante BIGINT,
    p_serie VARCHAR,
    p_correlativo_actual INT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_serie_clean VARCHAR;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    v_serie_clean := UPPER(TRIM(p_serie));

    IF LENGTH(v_serie_clean) = 0 THEN
        RAISE EXCEPTION 'La serie no puede estar vacía.';
    END IF;

    IF p_id_numeracion IS NULL OR p_id_numeracion = 0 THEN
        INSERT INTO numeracion_comprobantes (
            id_empresa,
            id_sucursal,
            id_tipo_comprobante,
            serie,
            correlativo_actual,
            created_by
        ) VALUES (
            p_id_empresa,
            p_id_sucursal,
            p_id_tipo_comprobante,
            v_serie_clean,
            COALESCE(p_correlativo_actual, 0),
            v_empleado
        )
        RETURNING id_numeracion INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Serie registrada con éxito.',
            'id_numeracion', v_id_nuevo
        );
    ELSE
        UPDATE numeracion_comprobantes
        SET id_sucursal = p_id_sucursal,
            serie = v_serie_clean,
            correlativo_actual = COALESCE(p_correlativo_actual, 0),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = p_id_numeracion;

        RETURN json_build_object(
            'exito', true, 
            'mensaje', 'Serie actualizada con éxito.',
            'id_numeracion', p_id_numeracion
        );
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_eliminar_numeracion_comprobante (Fuente: funciones_remesas.sql)
-- ============================================================================
-- 6. Eliminar Serie si no tiene comprobantes emitidos
CREATE OR REPLACE FUNCTION sp_eliminar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_tipo BIGINT;
    v_serie VARCHAR;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    SELECT id_tipo_comprobante, serie INTO v_tipo, v_serie
    FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion;

    IF v_serie IS NULL THEN
        RAISE EXCEPTION 'La serie indicada no existe.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM comprobantes c 
        WHERE c.id_tipo_comprobante = v_tipo AND c.serie = v_serie
    ) THEN
        RAISE EXCEPTION 'No se puede eliminar la serie % porque ya cuenta con comprobantes emitidos en el sistema.', v_serie;
    END IF;

    DELETE FROM numeracion_comprobantes WHERE id_numeracion = p_id_numeracion;

    RETURN json_build_object('exito', true, 'mensaje', 'Serie eliminada con éxito.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
