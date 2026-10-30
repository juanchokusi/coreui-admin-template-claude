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
-- FASE F1: MIGRACIÓN DDL DE CATÁLOGO Y SERIES DE COMPROBANTES (2026-10-30)
-- Reglas: RN-LOG-02, RN-AUD-01, RN-FAC-03, RN-FAC-16, RN-FAC-17, RN-FAC-18
-- ============================================================================
ALTER TABLE public.tipo_comprobante
    ADD COLUMN IF NOT EXISTS codigo_sunat VARCHAR(2) NOT NULL DEFAULT '00';

UPDATE public.tipo_comprobante
SET codigo_sunat = CASE
    WHEN UPPER(nombre) LIKE '%FACTURA%' THEN '01'
    WHEN UPPER(nombre) LIKE '%BOLETA%' THEN '03'
    WHEN UPPER(nombre) LIKE '%CREDITO%' OR UPPER(nombre) LIKE '%CRÉDITO%' THEN '07'
    WHEN UPPER(nombre) LIKE '%DEBITO%' OR UPPER(nombre) LIKE '%DÉBITO%' THEN '08'
    ELSE '00'
END
WHERE codigo_sunat = '00';

ALTER TABLE public.numeracion_comprobantes
    ADD COLUMN IF NOT EXISTS es_contingencia BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.comprobantes_detalle
    DROP CONSTRAINT IF EXISTS comprobantes_detalle_id_comprobante_fkey;

ALTER TABLE public.comprobantes_detalle
    ADD CONSTRAINT comprobantes_detalle_id_comprobante_fkey
    FOREIGN KEY (id_comprobante) REFERENCES public.comprobantes (id_comprobante) ON DELETE RESTRICT;

-- ============================================================================
-- sp_obtener_tipos_comprobante (Actualizado Fase F1 — 2026-10-30)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_tipos_comprobante(BIGINT);
CREATE OR REPLACE FUNCTION sp_obtener_tipos_comprobante(
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_resultado JSON;
BEGIN
    IF p_id_empresa IS NULL THEN
        RETURN json_build_object('exito', true, 'datos', '[]'::json);
    END IF;

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT
            id_tipo_comprobante,
            id_empresa,
            codigo_sunat,
            nombre,
            es_fiscal,
            genera_correlativo,
            activo
        FROM tipo_comprobante
        WHERE activo = true
          AND id_empresa = p_id_empresa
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
-- sp_listar_tipos_comprobante (Blindado Multi-Tenant RN-LOG-02 — Fase F1)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_tipos_comprobante(UUID, BIGINT);
CREATE OR REPLACE FUNCTION sp_listar_tipos_comprobante(
    p_token UUID,
    p_id_empresa BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    IF v_empresa_sesion IS NULL THEN
        SELECT e.id_empresa INTO v_empresa_sesion
        FROM empleados e
        WHERE e.id_empleado = v_empleado;
    END IF;

    IF v_empresa_sesion IS NULL THEN
        RAISE EXCEPTION 'No se pudo identificar la empresa de la sesión activa.';
    END IF;

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_resultado
    FROM (
        SELECT
            tc.id_tipo_comprobante,
            tc.id_empresa,
            COALESCE(tc.codigo_sunat, '00') AS codigo_sunat,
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
                  AND nc.id_empresa = v_empresa_sesion
            ) AS total_series,
            (
                SELECT COUNT(*)::INT
                FROM comprobantes c
                WHERE c.id_tipo_comprobante = tc.id_tipo_comprobante
                  AND c.id_empresa = v_empresa_sesion
            ) AS total_emitidos
        FROM tipo_comprobante tc
        WHERE tc.id_empresa = v_empresa_sesion
        ORDER BY tc.id_tipo_comprobante ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_tipos_comprobante(UUID, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_tipos_comprobante(UUID, BIGINT) TO anon;

-- ============================================================================
-- sp_guardar_tipo_comprobante (Blindado RN-LOG-02 / RN-FAC-03 / RN-FAC-17)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_guardar_tipo_comprobante(UUID, BIGINT, BIGINT, VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN);
DROP FUNCTION IF EXISTS sp_guardar_tipo_comprobante(UUID, BIGINT, BIGINT, VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR);
CREATE OR REPLACE FUNCTION sp_guardar_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_empresa BIGINT,
    p_nombre VARCHAR,
    p_es_fiscal BOOLEAN,
    p_genera_correlativo BOOLEAN,
    p_activo BOOLEAN,
    p_codigo_sunat VARCHAR DEFAULT '00'
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_rol rol_empleado;
    v_codigo_clean VARCHAR(2);
    v_es_fiscal_efectivo BOOLEAN;
    v_actual tipo_comprobante%ROWTYPE;
    v_total_emitidos INT := 0;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa_sesion, e.id_empresa)
    INTO v_rol, v_empresa_sesion
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_empresa_sesion IS NULL THEN
        RAISE EXCEPTION 'Empresa de sesión no identificada.';
    END IF;

    IF v_rol IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede crear o modificar tipos de comprobante (RN-FAC-17).';
    END IF;

    IF TRIM(COALESCE(p_nombre, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del tipo de comprobante no puede estar vacío.';
    END IF;

    v_codigo_clean := UPPER(TRIM(COALESCE(p_codigo_sunat, '00')));
    IF v_codigo_clean NOT IN ('00', '01', '03', '07', '08') THEN
        RAISE EXCEPTION 'Código SUNAT inválido (%). Valores permitidos: 01 (Factura), 03 (Boleta), 07 (Nota de Crédito), 08 (Nota de Débito), 00 (Ticket Interno).', v_codigo_clean;
    END IF;

    v_es_fiscal_efectivo := CASE
        WHEN v_codigo_clean IN ('01', '03', '07', '08') THEN true
        ELSE COALESCE(p_es_fiscal, false)
    END;

    IF p_id_tipo_comprobante IS NULL OR p_id_tipo_comprobante = 0 THEN
        INSERT INTO tipo_comprobante (
            id_empresa,
            codigo_sunat,
            nombre,
            es_fiscal,
            genera_correlativo,
            activo
        ) VALUES (
            v_empresa_sesion,
            v_codigo_clean,
            TRIM(p_nombre),
            v_es_fiscal_efectivo,
            COALESCE(p_genera_correlativo, true),
            COALESCE(p_activo, true)
        )
        RETURNING id_tipo_comprobante INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true,
            'mensaje', 'Tipo de comprobante registrado con éxito.',
            'id_tipo_comprobante', v_id_nuevo
        );
    ELSE
        SELECT * INTO v_actual
        FROM tipo_comprobante
        WHERE id_tipo_comprobante = p_id_tipo_comprobante
          AND id_empresa = v_empresa_sesion;

        IF v_actual.id_tipo_comprobante IS NULL THEN
            RAISE EXCEPTION 'El tipo de comprobante no existe o no pertenece a su empresa.';
        END IF;

        SELECT COUNT(*)::INT INTO v_total_emitidos
        FROM comprobantes c
        WHERE c.id_tipo_comprobante = p_id_tipo_comprobante
          AND c.id_empresa = v_empresa_sesion;

        IF v_total_emitidos > 0 THEN
            IF COALESCE(v_actual.codigo_sunat, '00') <> v_codigo_clean
               OR v_actual.es_fiscal <> v_es_fiscal_efectivo THEN
                RAISE EXCEPTION 'No se puede cambiar el código SUNAT ni la condición fiscal porque este tipo ya cuenta con % comprobantes emitidos.', v_total_emitidos;
            END IF;
        END IF;

        UPDATE tipo_comprobante
        SET codigo_sunat = v_codigo_clean,
            nombre = TRIM(p_nombre),
            es_fiscal = v_es_fiscal_efectivo,
            genera_correlativo = COALESCE(p_genera_correlativo, true),
            activo = COALESCE(p_activo, true),
            updated_at = NOW()
        WHERE id_tipo_comprobante = p_id_tipo_comprobante
          AND id_empresa = v_empresa_sesion;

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

GRANT EXECUTE ON FUNCTION sp_guardar_tipo_comprobante(UUID, BIGINT, BIGINT, VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_tipo_comprobante(UUID, BIGINT, BIGINT, VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR) TO anon;

-- ============================================================================
-- sp_cambiar_estado_tipo_comprobante (Blindado RN-LOG-02 / RN-FAC-17)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_cambiar_estado_tipo_comprobante(UUID, BIGINT, BOOLEAN);
CREATE OR REPLACE FUNCTION sp_cambiar_estado_tipo_comprobante(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_activo BOOLEAN
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_rol rol_empleado;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa_sesion, e.id_empresa)
    INTO v_rol, v_empresa_sesion
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede activar o desactivar tipos de comprobante (RN-FAC-17).';
    END IF;

    UPDATE tipo_comprobante
    SET activo = COALESCE(p_activo, true),
        updated_at = NOW()
    WHERE id_tipo_comprobante = p_id_tipo_comprobante
      AND id_empresa = v_empresa_sesion;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El tipo de comprobante no existe o no pertenece a su empresa.';
    END IF;

    RETURN json_build_object(
        'exito', true,
        'mensaje', CASE WHEN p_activo THEN 'Tipo de comprobante activado correctamente.' ELSE 'Tipo de comprobante desactivado correctamente.' END
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_cambiar_estado_tipo_comprobante(UUID, BIGINT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_cambiar_estado_tipo_comprobante(UUID, BIGINT, BOOLEAN) TO anon;

-- ============================================================================
-- sp_listar_numeracion_comprobantes (Blindado RN-LOG-02 / RN-FAC-16 / RN-FAC-18)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_numeracion_comprobantes(UUID, BIGINT, BIGINT);
CREATE OR REPLACE FUNCTION sp_listar_numeracion_comprobantes(
    p_token UUID,
    p_id_tipo_comprobante BIGINT,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    IF v_empresa_sesion IS NULL THEN
        SELECT e.id_empresa INTO v_empresa_sesion
        FROM empleados e
        WHERE e.id_empleado = v_empleado;
    END IF;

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
            COALESCE(nc.es_contingencia, false) AS es_contingencia,
            COALESCE(nc.activo, true) AS activo,
            (
                SELECT COUNT(*)::INT
                FROM comprobantes c
                WHERE c.id_empresa = nc.id_empresa
                  AND c.id_tipo_comprobante = nc.id_tipo_comprobante
                  AND c.serie = nc.serie
            ) AS total_emitidos,
            (
                SELECT COALESCE(MAX(NULLIF(regexp_replace(c.correlativo, '[^0-9]', '', 'g'), '')::INT), 0)
                FROM comprobantes c
                WHERE c.id_empresa = nc.id_empresa
                  AND c.id_tipo_comprobante = nc.id_tipo_comprobante
                  AND c.serie = nc.serie
            ) AS max_correlativo_emitido,
            nc.created_at,
            nc.updated_at
        FROM numeracion_comprobantes nc
        JOIN sucursales s ON nc.id_sucursal = s.id_sucursal
        WHERE nc.id_empresa = v_empresa_sesion
          AND s.id_empresa = v_empresa_sesion
          AND nc.id_tipo_comprobante = p_id_tipo_comprobante
          AND (p_id_sucursal IS NULL OR nc.id_sucursal = p_id_sucursal)
        ORDER BY s.nombre ASC, nc.serie ASC
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_resultado);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_numeracion_comprobantes(UUID, BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_numeracion_comprobantes(UUID, BIGINT, BIGINT) TO anon;

-- ============================================================================
-- sp_guardar_numeracion_comprobante (Blindado RN-LOG-02 / RN-FAC-17 / RN-FAC-18)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_guardar_numeracion_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, INT);
DROP FUNCTION IF EXISTS sp_guardar_numeracion_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, INT, BOOLEAN, BOOLEAN);
CREATE OR REPLACE FUNCTION sp_guardar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT,
    p_id_empresa BIGINT,
    p_id_sucursal BIGINT,
    p_id_tipo_comprobante BIGINT,
    p_serie VARCHAR,
    p_correlativo_actual INT,
    p_es_contingencia BOOLEAN DEFAULT false,
    p_activo BOOLEAN DEFAULT true
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_rol rol_empleado;
    v_serie_clean VARCHAR;
    v_actual numeracion_comprobantes%ROWTYPE;
    v_total_emitidos INT := 0;
    v_max_emitido INT := 0;
    v_min_permitido INT := 0;
    v_id_nuevo BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa_sesion, e.id_empresa)
    INTO v_rol, v_empresa_sesion
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede crear o modificar series y correlativos (RN-FAC-17).';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM sucursales
        WHERE id_sucursal = p_id_sucursal AND id_empresa = v_empresa_sesion
    ) THEN
        RAISE EXCEPTION 'La sucursal seleccionada no pertenece a su empresa.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM tipo_comprobante
        WHERE id_tipo_comprobante = p_id_tipo_comprobante AND id_empresa = v_empresa_sesion
    ) THEN
        RAISE EXCEPTION 'El tipo de comprobante seleccionado no pertenece a su empresa.';
    END IF;

    v_serie_clean := UPPER(TRIM(COALESCE(p_serie, '')));
    IF LENGTH(v_serie_clean) < 1 OR LENGTH(v_serie_clean) > 4 THEN
        RAISE EXCEPTION 'La serie debe tener entre 1 y 4 caracteres alfanuméricos.';
    END IF;

    IF COALESCE(p_correlativo_actual, 0) < 0 THEN
        RAISE EXCEPTION 'El correlativo actual no puede ser negativo.';
    END IF;

    IF p_id_numeracion IS NULL OR p_id_numeracion = 0 THEN
        INSERT INTO numeracion_comprobantes (
            id_empresa,
            id_sucursal,
            id_tipo_comprobante,
            serie,
            correlativo_actual,
            es_contingencia,
            activo,
            created_by
        ) VALUES (
            v_empresa_sesion,
            p_id_sucursal,
            p_id_tipo_comprobante,
            v_serie_clean,
            COALESCE(p_correlativo_actual, 0),
            COALESCE(p_es_contingencia, false),
            COALESCE(p_activo, true),
            v_empleado
        )
        RETURNING id_numeracion INTO v_id_nuevo;

        RETURN json_build_object(
            'exito', true,
            'mensaje', 'Serie registrada con éxito.',
            'id_numeracion', v_id_nuevo
        );
    ELSE
        SELECT * INTO v_actual
        FROM numeracion_comprobantes
        WHERE id_numeracion = p_id_numeracion
          AND id_empresa = v_empresa_sesion
        FOR UPDATE;

        IF v_actual.id_numeracion IS NULL THEN
            RAISE EXCEPTION 'La serie indicada no existe o no pertenece a su empresa.';
        END IF;

        SELECT
            COUNT(*)::INT,
            COALESCE(MAX(NULLIF(regexp_replace(c.correlativo, '[^0-9]', '', 'g'), '')::INT), 0)
        INTO v_total_emitidos, v_max_emitido
        FROM comprobantes c
        WHERE c.id_empresa = v_empresa_sesion
          AND c.id_tipo_comprobante = v_actual.id_tipo_comprobante
          AND c.serie = v_actual.serie;

        IF v_total_emitidos > 0 THEN
            IF v_actual.id_sucursal <> p_id_sucursal
               OR v_actual.serie <> v_serie_clean
               OR v_actual.id_tipo_comprobante <> p_id_tipo_comprobante
               OR COALESCE(v_actual.es_contingencia, false) <> COALESCE(p_es_contingencia, false) THEN
                RAISE EXCEPTION 'No se puede cambiar la sucursal, el código de serie ni la modalidad de contingencia porque la serie % ya tiene % comprobantes emitidos (RN-FAC-17).', v_actual.serie, v_total_emitidos;
            END IF;

            v_min_permitido := GREATEST(v_actual.correlativo_actual, v_max_emitido);
            IF COALESCE(p_correlativo_actual, 0) < v_min_permitido THEN
                RAISE EXCEPTION 'El correlativo de la serie % solo puede avanzar (mínimo permitido: %; intentado: %) porque ya cuenta con comprobantes emitidos (RN-FAC-17).', v_actual.serie, v_min_permitido, COALESCE(p_correlativo_actual, 0);
            END IF;
        END IF;

        UPDATE numeracion_comprobantes
        SET id_sucursal = p_id_sucursal,
            serie = v_serie_clean,
            correlativo_actual = COALESCE(p_correlativo_actual, 0),
            es_contingencia = COALESCE(p_es_contingencia, false),
            activo = COALESCE(p_activo, true),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = p_id_numeracion
          AND id_empresa = v_empresa_sesion;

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

GRANT EXECUTE ON FUNCTION sp_guardar_numeracion_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, INT, BOOLEAN, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_numeracion_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, INT, BOOLEAN, BOOLEAN) TO anon;

-- ============================================================================
-- sp_eliminar_numeracion_comprobante (Blindado RN-LOG-02 / RN-FAC-17)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_eliminar_numeracion_comprobante(UUID, BIGINT);
CREATE OR REPLACE FUNCTION sp_eliminar_numeracion_comprobante(
    p_token UUID,
    p_id_numeracion BIGINT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa_sesion BIGINT;
    v_rol rol_empleado;
    v_tipo BIGINT;
    v_serie VARCHAR;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa_sesion
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa_sesion, e.id_empresa)
    INTO v_rol, v_empresa_sesion
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede eliminar series de comprobantes (RN-FAC-17).';
    END IF;

    SELECT id_tipo_comprobante, serie INTO v_tipo, v_serie
    FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion
      AND id_empresa = v_empresa_sesion;

    IF v_serie IS NULL THEN
        RAISE EXCEPTION 'La serie indicada no existe o no pertenece a su empresa.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM comprobantes c
        WHERE c.id_empresa = v_empresa_sesion
          AND c.id_tipo_comprobante = v_tipo
          AND c.serie = v_serie
    ) THEN
        RAISE EXCEPTION 'No se puede eliminar la serie % porque ya cuenta con comprobantes emitidos en el sistema.', v_serie;
    END IF;

    DELETE FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion
      AND id_empresa = v_empresa_sesion;

    RETURN json_build_object('exito', true, 'mensaje', 'Serie eliminada con éxito.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_eliminar_numeracion_comprobante(UUID, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_eliminar_numeracion_comprobante(UUID, BIGINT) TO anon;

-- ============================================================================
-- FASE F2: MIGRACIÓN DDL TRANSACCIONAL Y MOTOR DE EMISIÓN / ANULACIÓN (2026-10-30)
-- Reglas: RN-FIN-01, RN-AUD-01, RN-AUD-02, RN-LOG-02, RN-FAC-01 a RN-FAC-26
-- ============================================================================

DO $$
BEGIN
    CREATE TYPE public.forma_pago_comprobante AS ENUM ('CONTADO', 'CREDITO');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE public.estado_cpe_sunat AS ENUM ('PENDIENTE', 'ACEPTADO', 'OBSERVADO', 'RECHAZADO', 'ANULADO', 'NO_APLICA');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE public.estado_cpe_sunat ADD VALUE IF NOT EXISTS 'NO_APLICA';

-- Configuración tributaria por empresa (RN-FAC-12, RN-FAC-13)
ALTER TABLE public.empresas
    ADD COLUMN IF NOT EXISTS tipo_afectacion_igv VARCHAR(2) NOT NULL DEFAULT '10',
    ADD COLUMN IF NOT EXISTS porcentaje_igv NUMERIC(5,2) NOT NULL DEFAULT 18.00;

-- Extensión transaccional e inmutable de comprobantes (RN-FAC-06, RN-FAC-11, RN-FAC-19, RN-FAC-23)
ALTER TABLE public.comprobantes
    ADD COLUMN IF NOT EXISTS id_sucursal BIGINT REFERENCES public.sucursales(id_sucursal),
    ADD COLUMN IF NOT EXISTS id_caja BIGINT REFERENCES public.cajas(id_caja),
    ADD COLUMN IF NOT EXISTS porcentaje_igv NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    ADD COLUMN IF NOT EXISTS cliente_tipo_documento VARCHAR(15),
    ADD COLUMN IF NOT EXISTS cliente_numero_documento VARCHAR(20),
    ADD COLUMN IF NOT EXISTS cliente_denominacion VARCHAR(250),
    ADD COLUMN IF NOT EXISTS cliente_direccion VARCHAR(255),
    ADD COLUMN IF NOT EXISTS motivo_anulacion TEXT,
    ADD COLUMN IF NOT EXISTS anulado_por BIGINT REFERENCES public.empleados(id_empleado),
    ADD COLUMN IF NOT EXISTS fecha_anulacion TIMESTAMP WITHOUT TIME ZONE;

-- Índice único parcial: máximo 1 comprobante principal vigente (EMITIDO) por remesa (RN-FAC-06)
CREATE UNIQUE INDEX IF NOT EXISTS idx_comprobantes_remesa_vigente_unico
    ON public.comprobantes (id_remesa)
    WHERE id_remesa IS NOT NULL
      AND id_comprobante_referencia IS NULL
      AND estado = 'EMITIDO';

CREATE INDEX IF NOT EXISTS idx_comprobantes_empresa_sucursal_fecha
    ON public.comprobantes (id_empresa, id_sucursal, fecha_emision);

-- Asegurar que codigos_autorizacion soporte la acción ANULACION_COMPROBANTE (RN-FAC-21)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_schema = 'public'
          AND table_name = 'codigos_autorizacion'
          AND constraint_name = 'codigos_autorizacion_accion_check'
    ) THEN
        ALTER TABLE public.codigos_autorizacion DROP CONSTRAINT codigos_autorizacion_accion_check;
        ALTER TABLE public.codigos_autorizacion
            ADD CONSTRAINT codigos_autorizacion_accion_check
            CHECK (accion IN ('GENERICO', 'APERTURA_CAJA', 'ANULACION_REMESA', 'ANULACION_MOVIMIENTO_CAJA', 'ANULACION_AGENTE', 'ANULACION_COMPROBANTE', 'OTRO'));
    END IF;
END $$;

-- ============================================================================
-- fn_validar_ruc_modulo11 (Validador local de RUC SUNAT — RN-FAC-09)
-- ============================================================================
DROP FUNCTION IF EXISTS fn_validar_ruc_modulo11(VARCHAR);
CREATE OR REPLACE FUNCTION fn_validar_ruc_modulo11(
    p_ruc VARCHAR
)
RETURNS BOOLEAN AS $$
DECLARE
    v_ruc VARCHAR;
    v_prefijo VARCHAR(2);
    v_pesos INT[] := ARRAY[5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    v_suma INT := 0;
    v_resto INT;
    v_digito_calculado INT;
    v_digito_ruc INT;
    i INT;
BEGIN
    v_ruc := TRIM(COALESCE(p_ruc, ''));

    -- 1. Exactamente 11 dígitos numéricos
    IF v_ruc !~ '^[0-9]{11}$' THEN
        RETURN false;
    END IF;

    -- 2. Prefijo válido SUNAT (10, 15, 16, 17, 20)
    v_prefijo := SUBSTRING(v_ruc FROM 1 FOR 2);
    IF v_prefijo NOT IN ('10', '15', '16', '17', '20') THEN
        RETURN false;
    END IF;

    -- 3. Algoritmo Módulo 11 (pesos 5,4,3,2,7,6,5,4,3,2)
    FOR i IN 1..10 LOOP
        v_suma := v_suma + (SUBSTRING(v_ruc FROM i FOR 1)::INT * v_pesos[i]);
    END LOOP;

    v_resto := 11 - (v_suma % 11);
    IF v_resto = 10 THEN
        v_digito_calculado := 0;
    ELSIF v_resto = 11 THEN
        v_digito_calculado := 1;
    ELSE
        v_digito_calculado := v_resto;
    END IF;

    v_digito_ruc := SUBSTRING(v_ruc FROM 11 FOR 1)::INT;
    RETURN v_digito_calculado = v_digito_ruc;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

GRANT EXECUTE ON FUNCTION fn_validar_ruc_modulo11(VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION fn_validar_ruc_modulo11(VARCHAR) TO anon;

-- ============================================================================
-- sp_obtener_configuracion_tributaria_empresa (RN-FAC-12, RN-FAC-13)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_configuracion_tributaria_empresa(UUID);
CREATE OR REPLACE FUNCTION sp_obtener_configuracion_tributaria_empresa(
    p_token UUID
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_datos JSON;
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empresa IS NULL THEN
        SELECT e.id_empresa INTO v_empresa
        FROM empleados e
        WHERE e.id_empleado = v_empleado;
    END IF;

    SELECT row_to_json(t) INTO v_datos
    FROM (
        SELECT
            id_empresa,
            razon_social,
            ruc,
            direccion,
            telefono,
            email,
            COALESCE(tipo_afectacion_igv, '10') AS tipo_afectacion_igv,
            ROUND(COALESCE(porcentaje_igv, 18.00), 2) AS porcentaje_igv
        FROM empresas
        WHERE id_empresa = v_empresa
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_datos);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_tributaria_empresa(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_configuracion_tributaria_empresa(UUID) TO anon;

-- ============================================================================
-- sp_guardar_configuracion_tributaria_empresa (RN-FAC-12, RN-FAC-13, RN-FAC-17)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_guardar_configuracion_tributaria_empresa(UUID, VARCHAR, NUMERIC);
CREATE OR REPLACE FUNCTION sp_guardar_configuracion_tributaria_empresa(
    p_token UUID,
    p_tipo_afectacion_igv VARCHAR,
    p_porcentaje_igv NUMERIC
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_afectacion VARCHAR(2);
    v_porcentaje NUMERIC(5,2);
BEGIN
    SELECT f.id_empleado, f.id_empresa
    INTO v_empleado, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede modificar la configuración tributaria de la empresa (RN-FAC-17).';
    END IF;

    v_afectacion := TRIM(COALESCE(p_tipo_afectacion_igv, '10'));
    IF v_afectacion NOT IN ('10', '20', '30') THEN
        RAISE EXCEPTION 'Tipo de afectación IGV inválido (%). Valores permitidos: 10 (Gravado), 20 (Exonerado), 30 (Inafecto).', v_afectacion;
    END IF;

    v_porcentaje := ROUND(COALESCE(p_porcentaje_igv, 18.00), 2);
    IF v_porcentaje < 0 OR v_porcentaje > 100 THEN
        RAISE EXCEPTION 'El porcentaje de IGV debe estar entre 0.00 y 100.00.';
    END IF;

    UPDATE empresas
    SET tipo_afectacion_igv = v_afectacion,
        porcentaje_igv = v_porcentaje,
        updated_at = NOW()
    WHERE id_empresa = v_empresa;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Configuración tributaria actualizada correctamente.',
        'tipo_afectacion_igv', v_afectacion,
        'porcentaje_igv', v_porcentaje
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_tributaria_empresa(UUID, VARCHAR, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_configuracion_tributaria_empresa(UUID, VARCHAR, NUMERIC) TO anon;

-- ============================================================================
-- sp_obtener_contexto_emision_comprobante (RN-FAC-12, RN-FAC-16, RN-FAC-23)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_contexto_emision_comprobante(UUID, BIGINT);
CREATE OR REPLACE FUNCTION sp_obtener_contexto_emision_comprobante(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_sucursal_efectiva BIGINT;
    v_id_caja_activa BIGINT;
    v_empresa_json JSON;
    v_tipos_json JSON;
    v_series_json JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
        v_sucursal_efectiva := COALESCE(NULLIF(p_id_sucursal, 0), v_sucursal_token);
    ELSE
        v_sucursal_efectiva := v_sucursal_token;
    END IF;

    -- Verificar caja abierta hoy en la sucursal efectiva (RN-FAC-23)
    IF v_sucursal_efectiva IS NOT NULL THEN
        SELECT c.id_caja INTO v_id_caja_activa
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal_efectiva
          AND c.estado = 'ABIERTA'
          AND c.fecha_apertura::date = CURRENT_DATE
        ORDER BY (CASE WHEN c.id_empleado = v_empleado THEN 0 ELSE 1 END), c.id_caja DESC
        LIMIT 1;
    END IF;

    SELECT row_to_json(em) INTO v_empresa_json
    FROM (
        SELECT
            id_empresa,
            razon_social,
            ruc,
            direccion,
            telefono,
            email,
            COALESCE(tipo_afectacion_igv, '10') AS tipo_afectacion_igv,
            ROUND(COALESCE(porcentaje_igv, 18.00), 2) AS porcentaje_igv
        FROM empresas
        WHERE id_empresa = v_empresa
    ) em;

    SELECT COALESCE(json_agg(tc ORDER BY tc.id_tipo_comprobante), '[]'::json) INTO v_tipos_json
    FROM (
        SELECT
            id_tipo_comprobante,
            id_empresa,
            COALESCE(codigo_sunat, '00') AS codigo_sunat,
            nombre,
            es_fiscal,
            genera_correlativo,
            activo
        FROM tipo_comprobante
        WHERE id_empresa = v_empresa
          AND activo = true
    ) tc;

    SELECT COALESCE(json_agg(sr ORDER BY sr.sucursal_nombre, sr.serie), '[]'::json) INTO v_series_json
    FROM (
        SELECT
            nc.id_numeracion,
            nc.id_empresa,
            nc.id_sucursal,
            s.nombre AS sucursal_nombre,
            nc.id_tipo_comprobante,
            COALESCE(tc.codigo_sunat, '00') AS codigo_sunat,
            tc.nombre AS tipo_nombre,
            nc.serie,
            nc.correlativo_actual,
            LPAD((COALESCE(nc.correlativo_actual, 0) + 1)::TEXT, 8, '0') AS siguiente_correlativo,
            COALESCE(nc.es_contingencia, false) AS es_contingencia,
            COALESCE(nc.activo, true) AS activo
        FROM numeracion_comprobantes nc
        JOIN sucursales s ON s.id_sucursal = nc.id_sucursal
        JOIN tipo_comprobante tc ON tc.id_tipo_comprobante = nc.id_tipo_comprobante
        WHERE nc.id_empresa = v_empresa
          AND COALESCE(nc.activo, true) = true
          AND tc.activo = true
          AND (
              v_rol IN ('ADMIN', 'SUPERVISOR') AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR nc.id_sucursal = p_id_sucursal)
              OR (v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND nc.id_sucursal = v_sucursal_token)
          )
    ) sr;

    RETURN json_build_object(
        'exito', true,
        'rol', v_rol,
        'id_sucursal_sesion', v_sucursal_token,
        'id_sucursal_efectiva', v_sucursal_efectiva,
        'requiere_caja_abierta', (v_rol NOT IN ('ADMIN', 'SUPERVISOR')),
        'caja_abierta', (v_id_caja_activa IS NOT NULL),
        'id_caja_activa', v_id_caja_activa,
        'empresa', v_empresa_json,
        'tipos_comprobante', v_tipos_json,
        'series', v_series_json
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_contexto_emision_comprobante(UUID, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_contexto_emision_comprobante(UUID, BIGINT) TO anon;

-- ============================================================================
-- sp_listar_remesas_facturables (RN-FAC-02, RN-FAC-04, RN-FAC-05, RN-FAC-06, RN-FAC-15, RN-FAC-16)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_remesas_facturables(UUID, BIGINT, VARCHAR, DATE, DATE);
CREATE OR REPLACE FUNCTION sp_listar_remesas_facturables(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_busqueda VARCHAR DEFAULT NULL,
    p_fecha_desde DATE DEFAULT NULL,
    p_fecha_hasta DATE DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_busqueda VARCHAR;
    v_datos JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    v_busqueda := NULLIF(TRIM(COALESCE(p_busqueda, '')), '');

    SELECT COALESCE(json_agg(t), '[]'::json) INTO v_datos
    FROM (
        SELECT
            r.id_remesa,
            r.codigo_remesa,
            r.id_empresa,
            r.id_sucursal_origen,
            so.nombre AS sucursal_origen_nombre,
            r.id_sucursal_destino,
            sd.nombre AS sucursal_destino_nombre,
            ROUND(r.monto, 2) AS monto_remesa,
            ROUND(r.comision, 2) AS comision,
            ROUND(COALESCE(r.otros_gastos, 0), 2) AS otros_gastos,
            COALESCE(r.moneda, 'PEN') AS moneda,
            r.tipo_cambio,
            r.estado,
            r.modo_entrega,
            r.origen_pago,
            r.fecha_creacion,
            r.id_remitente,
            rem.tipo_cliente AS remitente_tipo_cliente,
            rem.tipo_documento::VARCHAR AS remitente_tipo_documento,
            rem.numero_documento AS remitente_numero_documento,
            COALESCE(
                NULLIF(TRIM(rem.razon_social), ''),
                TRIM(COALESCE(rem.nombres, '') || ' ' || COALESCE(rem.apellidos, ''))
            ) AS remitente_denominacion,
            COALESCE(rem.direccion_fiscal, '') AS remitente_direccion,
            COALESCE(rem.telefono_fijo, '') AS remitente_telefono,
            COALESCE(rem.correo, '') AS remitente_correo,
            COALESCE(ec.estado, 'ACTIVO') AS remitente_estado_empresa,
            COALESCE(ec.observaciones, '') AS remitente_observaciones_empresa,
            fn_validar_ruc_modulo11(rem.numero_documento) AS remitente_ruc_valido,
            r.id_beneficiario,
            COALESCE(
                NULLIF(TRIM(ben.razon_social), ''),
                TRIM(COALESCE(ben.nombres, '') || ' ' || COALESCE(ben.apellidos, ''))
            ) AS beneficiario_denominacion,
            ben.numero_documento AS beneficiario_numero_documento
        FROM remesas r
        JOIN sucursales so ON so.id_sucursal = r.id_sucursal_origen
        JOIN sucursales sd ON sd.id_sucursal = r.id_sucursal_destino
        JOIN clientes rem ON rem.id_cliente = r.id_remitente
        JOIN clientes ben ON ben.id_cliente = r.id_beneficiario
        LEFT JOIN empresa_cliente ec
               ON ec.id_empresa = v_empresa
              AND ec.id_cliente = r.id_remitente
        WHERE r.id_empresa = v_empresa
          AND r.comision > 0
          AND r.estado <> 'ANULADA'
          AND NOT EXISTS (
              SELECT 1
              FROM comprobantes c
              WHERE c.id_remesa = r.id_remesa
                AND c.id_comprobante_referencia IS NULL
                AND c.estado = 'EMITIDO'
          )
          AND (
              (v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND r.id_sucursal_origen = v_sucursal_token)
              OR (v_rol IN ('ADMIN', 'SUPERVISOR') AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR r.id_sucursal_origen = p_id_sucursal))
          )
          AND (p_fecha_desde IS NULL OR r.fecha_creacion::date >= p_fecha_desde)
          AND (p_fecha_hasta IS NULL OR r.fecha_creacion::date <= p_fecha_hasta)
          AND (
              v_busqueda IS NULL
              OR r.codigo_remesa ILIKE '%' || v_busqueda || '%'
              OR rem.numero_documento ILIKE '%' || v_busqueda || '%'
              OR COALESCE(rem.razon_social, '') ILIKE '%' || v_busqueda || '%'
              OR (COALESCE(rem.nombres, '') || ' ' || COALESCE(rem.apellidos, '')) ILIKE '%' || v_busqueda || '%'
          )
        ORDER BY r.fecha_creacion DESC
        LIMIT 200
    ) t;

    RETURN json_build_object('exito', true, 'datos', v_datos);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_remesas_facturables(UUID, BIGINT, VARCHAR, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_remesas_facturables(UUID, BIGINT, VARCHAR, DATE, DATE) TO anon;

-- ============================================================================
-- sp_emitir_comprobante (Motor atómico de emisión de Factura/Boleta/Ticket — Fase F2)
-- Reglas: RN-FIN-01, RN-AUD-01, RN-LOG-02, RN-FAC-01 a RN-FAC-18, RN-FAC-23
-- ============================================================================
DROP FUNCTION IF EXISTS sp_emitir_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR);
CREATE OR REPLACE FUNCTION sp_emitir_comprobante(
    p_token UUID,
    p_id_remesa BIGINT,
    p_id_tipo_comprobante BIGINT,
    p_id_numeracion BIGINT,
    p_id_cliente BIGINT DEFAULT NULL,
    p_tipo_cambio NUMERIC(10,4) DEFAULT NULL,
    p_correlativo_manual VARCHAR DEFAULT NULL,
    p_cliente_direccion VARCHAR DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_remesa remesas%ROWTYPE;
    v_tipo tipo_comprobante%ROWTYPE;
    v_num numeracion_comprobantes%ROWTYPE;
    v_cliente clientes%ROWTYPE;
    v_id_cliente_final BIGINT;
    v_estado_cli_empresa VARCHAR;
    v_id_sucursal_emision BIGINT;
    v_id_caja BIGINT;
    v_emp_afectacion VARCHAR(2);
    v_emp_porcentaje_igv NUMERIC(5,2);
    v_afectacion_final VARCHAR(2);
    v_porcentaje_igv_final NUMERIC(5,2);
    v_monto_total NUMERIC(12,2);
    v_monto_gravado NUMERIC(12,2) := 0.00;
    v_monto_exonerado NUMERIC(12,2) := 0.00;
    v_monto_inafecto NUMERIC(12,2) := 0.00;
    v_total_igv NUMERIC(12,2) := 0.00;
    v_valor_unitario NUMERIC(12,4) := 0.0000;
    v_subtotal_item NUMERIC(12,2) := 0.00;
    v_moneda VARCHAR(3);
    v_tipo_cambio_final NUMERIC(10,4);
    v_cli_tipo_doc VARCHAR(15);
    v_cli_num_doc VARCHAR(20);
    v_cli_denominacion VARCHAR(250);
    v_cli_direccion VARCHAR(255);
    v_corr_int INT;
    v_correlativo_fmt VARCHAR(8);
    v_estado_sunat public.estado_cpe_sunat;
    v_id_comprobante_nuevo BIGINT;
BEGIN
    -- 1. Validar sesión y contexto multi-tenant (RN-LOG-02)
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    IF v_empresa IS NULL THEN
        RAISE EXCEPTION 'No se pudo identificar la empresa de la sesión activa.';
    END IF;

    -- 2. Bloquear y validar la remesa origen (RN-FAC-02, RN-FAC-06, RN-FAC-15)
    SELECT * INTO v_remesa
    FROM remesas
    WHERE id_remesa = p_id_remesa
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF v_remesa.id_remesa IS NULL THEN
        RAISE EXCEPTION 'La remesa seleccionada no existe o no pertenece a su empresa (RN-LOG-02).';
    END IF;

    IF v_remesa.estado = 'ANULADA' THEN
        RAISE EXCEPTION 'Operación rechazada: no se puede emitir comprobante sobre una remesa ANULADA (RN-FAC-15).';
    END IF;

    IF COALESCE(v_remesa.comision, 0) <= 0 THEN
        RAISE EXCEPTION 'Operación rechazada: la remesa % no registra comisión mayor a S/ 0.00 (RN-FAC-02, RN-FAC-15).', v_remesa.codigo_remesa;
    END IF;

    -- Verificar relación 1 a 1 y unicidad de comprobante vigente (RN-FAC-06, RN-FAC-07)
    IF EXISTS (
        SELECT 1
        FROM comprobantes c
        WHERE c.id_remesa = p_id_remesa
          AND c.id_comprobante_referencia IS NULL
          AND c.estado = 'EMITIDO'
    ) THEN
        RAISE EXCEPTION 'La remesa % ya cuenta con un comprobante vigente emitido. Para volver a facturarla debe anular previamente el comprobante anterior (RN-FAC-06).', v_remesa.codigo_remesa;
    END IF;

    -- 3. Validar sucursal de emisión y caja abierta según rol (RN-FAC-16, RN-FAC-23)
    v_id_sucursal_emision := v_remesa.id_sucursal_origen;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND v_id_sucursal_emision IS DISTINCT FROM v_sucursal_token THEN
        RAISE EXCEPTION 'Acceso denegado: como operador solo puede emitir comprobantes de remesas originadas en su sucursal activa (RN-FAC-16).';
    END IF;

    SELECT c.id_caja INTO v_id_caja
    FROM cajas c
    WHERE c.id_empresa = v_empresa
      AND c.id_sucursal = v_id_sucursal_emision
      AND c.estado = 'ABIERTA'
      AND c.fecha_apertura::date = CURRENT_DATE
    ORDER BY (CASE WHEN c.id_empleado = v_empleado THEN 0 ELSE 1 END), c.id_caja DESC
    LIMIT 1;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND v_id_caja IS NULL THEN
        RAISE EXCEPTION 'Operación rechazada: debe tener una caja ABIERTA el día de hoy en su sucursal para emitir comprobantes (RN-FAC-23).';
    END IF;

    -- 4. Validar tipo de comprobante (RN-FAC-03)
    SELECT * INTO v_tipo
    FROM tipo_comprobante
    WHERE id_tipo_comprobante = p_id_tipo_comprobante
      AND id_empresa = v_empresa;

    IF v_tipo.id_tipo_comprobante IS NULL OR NOT COALESCE(v_tipo.activo, false) THEN
        RAISE EXCEPTION 'El tipo de comprobante seleccionado no existe o se encuentra inactivo.';
    END IF;

    IF COALESCE(v_tipo.codigo_sunat, '00') NOT IN ('01', '03', '00') THEN
        RAISE EXCEPTION 'Para emisión directa sobre una remesa solo se permiten Factura (01), Boleta de Venta (03) o Ticket Interno (00) (RN-FAC-03).';
    END IF;

    -- 5. Validar cliente receptor y admisión por empresa (RN-FAC-08, RN-FAC-09, RN-FAC-10, RN-FAC-11)
    v_id_cliente_final := COALESCE(NULLIF(p_id_cliente, 0), v_remesa.id_remitente);
    IF v_id_cliente_final IS NULL THEN
        RAISE EXCEPTION 'Todo comprobante requiere obligatoriamente un cliente identificado (RN-FAC-10).';
    END IF;

    SELECT * INTO v_cliente
    FROM clientes
    WHERE id_cliente = v_id_cliente_final;

    IF v_cliente.id_cliente IS NULL THEN
        RAISE EXCEPTION 'El cliente seleccionado no existe en el padrón de clientes.';
    END IF;

    SELECT ec.estado INTO v_estado_cli_empresa
    FROM empresa_cliente ec
    WHERE ec.id_empresa = v_empresa
      AND ec.id_cliente = v_id_cliente_final;

    IF v_estado_cli_empresa = 'BLOQUEADO' THEN
        RAISE EXCEPTION 'Operación rechazada: el cliente seleccionado se encuentra BLOQUEADO para operar en esta empresa (RN-FAC-08).';
    END IF;

    v_cli_tipo_doc := v_cliente.tipo_documento::VARCHAR;
    v_cli_num_doc := TRIM(COALESCE(v_cliente.numero_documento, ''));
    v_cli_denominacion := COALESCE(
        NULLIF(TRIM(v_cliente.razon_social), ''),
        NULLIF(TRIM(COALESCE(v_cliente.nombres, '') || ' ' || COALESCE(v_cliente.apellidos, '')), '')
    );
    v_cli_direccion := COALESCE(
        NULLIF(TRIM(p_cliente_direccion), ''),
        NULLIF(TRIM(v_cliente.direccion_fiscal), ''),
        ''
    );

    IF v_cli_denominacion IS NULL OR v_cli_denominacion = '' THEN
        RAISE EXCEPTION 'El cliente seleccionado no cuenta con nombre completo o razón social válida.';
    END IF;

    -- Si se envió dirección fiscal y el cliente no tenía una guardada, actualizar su ficha opcionalmente
    IF NULLIF(TRIM(p_cliente_direccion), '') IS NOT NULL
       AND NULLIF(TRIM(v_cliente.direccion_fiscal), '') IS NULL THEN
        UPDATE clientes
        SET direccion_fiscal = TRIM(p_cliente_direccion),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_cliente = v_id_cliente_final;
    END IF;

    -- Validación estricta para Factura (01) (RN-FAC-09)
    IF COALESCE(v_tipo.codigo_sunat, '00') = '01' THEN
        IF v_cli_tipo_doc <> 'RUC' OR NOT fn_validar_ruc_modulo11(v_cli_num_doc) THEN
            RAISE EXCEPTION 'Para emitir una Factura (01) el cliente receptor debe tener tipo de documento RUC válido de 11 dígitos (Módulo 11 SUNAT) (RN-FAC-09).';
        END IF;
    END IF;

    -- 6. Validar moneda y tipo de cambio (RN-FAC-15)
    v_moneda := UPPER(TRIM(COALESCE(v_remesa.moneda, 'PEN')));
    v_tipo_cambio_final := COALESCE(NULLIF(p_tipo_cambio, 0), NULLIF(v_remesa.tipo_cambio, 0));

    IF v_moneda = 'USD' AND (v_tipo_cambio_final IS NULL OR v_tipo_cambio_final <= 0) THEN
        RAISE EXCEPTION 'Las operaciones en dólares (USD) requieren registrar un tipo de cambio válido mayor a 0.0000 (RN-FAC-15).';
    END IF;

    -- 7. Calcular desglose monetario y tributario con precisión de 2 decimales (RN-FIN-01, RN-FAC-12, RN-FAC-13, RN-FAC-14)
    v_monto_total := ROUND(v_remesa.comision::NUMERIC, 2);

    SELECT COALESCE(tipo_afectacion_igv, '10'), ROUND(COALESCE(porcentaje_igv, 18.00), 2)
    INTO v_emp_afectacion, v_emp_porcentaje_igv
    FROM empresas
    WHERE id_empresa = v_empresa;

    IF NOT COALESCE(v_tipo.es_fiscal, false) OR COALESCE(v_tipo.codigo_sunat, '00') = '00' THEN
        -- Ticket / Nota de venta interna no desglosa IGV fiscal (RN-FAC-14)
        v_afectacion_final := '30';
        v_porcentaje_igv_final := 0.00;
        v_monto_gravado := 0.00;
        v_monto_exonerado := 0.00;
        v_monto_inafecto := v_monto_total;
        v_total_igv := 0.00;
        v_valor_unitario := v_monto_total;
        v_subtotal_item := v_monto_total;
        v_estado_sunat := 'NO_APLICA'::public.estado_cpe_sunat;
    ELSE
        v_afectacion_final := COALESCE(NULLIF(TRIM(v_emp_afectacion), ''), '10');
        v_estado_sunat := 'PENDIENTE'::public.estado_cpe_sunat;

        IF v_afectacion_final = '10' THEN
            v_porcentaje_igv_final := COALESCE(v_emp_porcentaje_igv, 18.00);
            v_monto_gravado := ROUND(v_monto_total / (1.0 + (v_porcentaje_igv_final / 100.0)), 2);
            v_total_igv := ROUND(v_monto_total - v_monto_gravado, 2);
            v_monto_exonerado := 0.00;
            v_monto_inafecto := 0.00;
            v_valor_unitario := v_monto_gravado;
            v_subtotal_item := v_monto_gravado;
        ELSIF v_afectacion_final = '20' THEN
            v_porcentaje_igv_final := 0.00;
            v_monto_gravado := 0.00;
            v_monto_exonerado := v_monto_total;
            v_monto_inafecto := 0.00;
            v_total_igv := 0.00;
            v_valor_unitario := v_monto_total;
            v_subtotal_item := v_monto_total;
        ELSE
            v_afectacion_final := '30';
            v_porcentaje_igv_final := 0.00;
            v_monto_gravado := 0.00;
            v_monto_exonerado := 0.00;
            v_monto_inafecto := v_monto_total;
            v_total_igv := 0.00;
            v_valor_unitario := v_monto_total;
            v_subtotal_item := v_monto_total;
        END IF;
    END IF;

    -- 8. Bloquear serie y generar correlativo atómicamente (SELECT ... FOR UPDATE — RN-FAC-16, RN-FAC-18)
    SELECT * INTO v_num
    FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF v_num.id_numeracion IS NULL OR NOT COALESCE(v_num.activo, true) THEN
        RAISE EXCEPTION 'La serie de numeración seleccionada no existe o se encuentra inactiva.';
    END IF;

    IF v_num.id_tipo_comprobante <> p_id_tipo_comprobante THEN
        RAISE EXCEPTION 'La serie % no corresponde al tipo de comprobante seleccionado.', v_num.serie;
    END IF;

    IF v_num.id_sucursal <> v_id_sucursal_emision THEN
        RAISE EXCEPTION 'La serie % no pertenece a la sucursal de origen de la remesa (RN-FAC-16).', v_num.serie;
    END IF;

    IF COALESCE(v_num.es_contingencia, false) THEN
        IF TRIM(COALESCE(p_correlativo_manual, '')) !~ '^[0-9]{1,8}$' THEN
            RAISE EXCEPTION 'Las series de contingencia requieren ingresar manualmente el número correlativo físico (1 a 8 dígitos numéricos) (RN-FAC-18).';
        END IF;

        v_corr_int := TRIM(p_correlativo_manual)::INT;
        IF v_corr_int <= 0 THEN
            RAISE EXCEPTION 'El correlativo manual de contingencia debe ser mayor a 0 (RN-FAC-18).';
        END IF;

        v_correlativo_fmt := LPAD(v_corr_int::TEXT, 8, '0');

        IF EXISTS (
            SELECT 1
            FROM comprobantes c
            WHERE c.id_empresa = v_empresa
              AND c.id_tipo_comprobante = p_id_tipo_comprobante
              AND c.serie = v_num.serie
              AND c.correlativo = v_correlativo_fmt
        ) THEN
            RAISE EXCEPTION 'El número de comprobante %-% ya fue registrado anteriormente (RN-FAC-18).', v_num.serie, v_correlativo_fmt;
        END IF;

        UPDATE numeracion_comprobantes
        SET correlativo_actual = GREATEST(COALESCE(correlativo_actual, 0), v_corr_int),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = v_num.id_numeracion;
    ELSE
        v_corr_int := COALESCE(v_num.correlativo_actual, 0) + 1;
        v_correlativo_fmt := LPAD(v_corr_int::TEXT, 8, '0');

        UPDATE numeracion_comprobantes
        SET correlativo_actual = v_corr_int,
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = v_num.id_numeracion;
    END IF;

    -- 9. Insertar cabecera de comprobante (sin afectar movimientos_caja — RN-FAC-23)
    INSERT INTO comprobantes (
        id_empresa,
        id_sucursal,
        id_caja,
        id_remesa,
        id_cliente,
        id_tipo_comprobante,
        serie,
        correlativo,
        monto_total,
        estado,
        created_by,
        fecha_emision,
        hora_emision,
        moneda,
        tipo_cambio,
        forma_pago,
        porcentaje_igv,
        monto_gravado,
        monto_exonerado,
        monto_inafecto,
        total_igv,
        cliente_tipo_documento,
        cliente_numero_documento,
        cliente_denominacion,
        cliente_direccion,
        estado_sunat
    ) VALUES (
        v_empresa,
        v_id_sucursal_emision,
        v_id_caja,
        v_remesa.id_remesa,
        v_id_cliente_final,
        p_id_tipo_comprobante,
        v_num.serie,
        v_correlativo_fmt,
        v_monto_total,
        'EMITIDO',
        v_empleado,
        CURRENT_DATE,
        CURRENT_TIME,
        v_moneda,
        v_tipo_cambio_final,
        'CONTADO',
        v_porcentaje_igv_final,
        v_monto_gravado,
        v_monto_exonerado,
        v_monto_inafecto,
        v_total_igv,
        v_cli_tipo_doc,
        v_cli_num_doc,
        v_cli_denominacion,
        v_cli_direccion,
        v_estado_sunat
    )
    RETURNING id_comprobante INTO v_id_comprobante_nuevo;

    -- 10. Insertar detalle de comprobante (concepto único: comisión por envío de remesa — RN-FAC-02)
    INSERT INTO comprobantes_detalle (
        id_comprobante,
        cantidad,
        unidad_medida,
        descripcion,
        valor_unitario,
        precio_unitario,
        monto_igv,
        subtotal,
        tipo_afectacion_igv
    ) VALUES (
        v_id_comprobante_nuevo,
        1.00,
        'ZZ',
        'SERVICIO DE ENVIO DE REMESA - CODIGO ' || v_remesa.codigo_remesa,
        v_valor_unitario,
        v_monto_total,
        v_total_igv,
        v_subtotal_item,
        v_afectacion_final
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Comprobante ' || v_num.serie || '-' || v_correlativo_fmt || ' emitido correctamente.',
        'id_comprobante', v_id_comprobante_nuevo,
        'serie', v_num.serie,
        'correlativo', v_correlativo_fmt,
        'numero_completo', v_num.serie || '-' || v_correlativo_fmt,
        'codigo_sunat', COALESCE(v_tipo.codigo_sunat, '00'),
        'tipo_nombre', v_tipo.nombre,
        'moneda', v_moneda,
        'monto_total', v_monto_total,
        'monto_gravado', v_monto_gravado,
        'total_igv', v_total_igv,
        'cliente_WasObservado', (v_estado_cli_empresa = 'OBSERVADO')
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_emitir_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_emitir_comprobante(UUID, BIGINT, BIGINT, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO anon;

-- ============================================================================
-- sp_emitir_nota_credito_debito (Anulación fiscal vía NC 07 o ajuste ND 08 — Fase F2)
-- Reglas: RN-AUD-01, RN-AUD-02, RN-FAC-18, RN-FAC-19, RN-FAC-20, RN-FAC-21, RN-FAC-23
-- ============================================================================
DROP FUNCTION IF EXISTS sp_emitir_nota_credito_debito(UUID, BIGINT, BIGINT, BIGINT, TEXT, VARCHAR, VARCHAR);
CREATE OR REPLACE FUNCTION sp_emitir_nota_credito_debito(
    p_token UUID,
    p_id_comprobante_referencia BIGINT,
    p_id_tipo_comprobante BIGINT,
    p_id_numeracion BIGINT,
    p_motivo TEXT,
    p_codigo_pin VARCHAR DEFAULT NULL,
    p_correlativo_manual VARCHAR DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_ref comprobantes%ROWTYPE;
    v_tipo_ref tipo_comprobante%ROWTYPE;
    v_tipo_nota tipo_comprobante%ROWTYPE;
    v_num numeracion_comprobantes%ROWTYPE;
    v_det_ref comprobantes_detalle%ROWTYPE;
    v_id_sucursal_op BIGINT;
    v_id_caja BIGINT;
    v_pin_res JSON;
    v_corr_int INT;
    v_correlativo_fmt VARCHAR(8);
    v_id_nota_nueva BIGINT;
    v_motivo_clean TEXT;
BEGIN
    -- 1. Validar sesión y contexto (RN-LOG-02)
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    v_motivo_clean := TRIM(COALESCE(p_motivo, ''));
    IF LENGTH(v_motivo_clean) < 5 THEN
        RAISE EXCEPTION 'Debe ingresar un motivo válido (mínimo 5 caracteres) para emitir la Nota de Crédito/Débito (RN-AUD-02).';
    END IF;

    -- 2. Bloquear y validar comprobante de referencia (RN-FAC-19)
    SELECT * INTO v_ref
    FROM comprobantes
    WHERE id_comprobante = p_id_comprobante_referencia
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF v_ref.id_comprobante IS NULL THEN
        RAISE EXCEPTION 'El comprobante de referencia no existe o no pertenece a su empresa.';
    END IF;

    IF v_ref.estado <> 'EMITIDO' THEN
        RAISE EXCEPTION 'El comprobante %-% ya se encuentra ANULADO.', v_ref.serie, v_ref.correlativo;
    END IF;

    SELECT * INTO v_tipo_ref
    FROM tipo_comprobante
    WHERE id_tipo_comprobante = v_ref.id_tipo_comprobante;

    IF COALESCE(v_tipo_ref.codigo_sunat, '00') NOT IN ('01', '03') THEN
        RAISE EXCEPTION 'Las Notas de Crédito/Débito solo pueden emitirse sobre una Factura (01) o Boleta de Venta (03) vigente (RN-FAC-19).';
    END IF;

    -- 3. Validar tipo de comprobante de la nota ('07' o '08')
    SELECT * INTO v_tipo_nota
    FROM tipo_comprobante
    WHERE id_tipo_comprobante = p_id_tipo_comprobante
      AND id_empresa = v_empresa;

    IF v_tipo_nota.id_tipo_comprobante IS NULL OR NOT COALESCE(v_tipo_nota.activo, false) THEN
        RAISE EXCEPTION 'El tipo de Nota seleccionado no existe o está inactivo.';
    END IF;

    IF COALESCE(v_tipo_nota.codigo_sunat, '00') NOT IN ('07', '08') THEN
        RAISE EXCEPTION 'El tipo de comprobante seleccionado debe tener código SUNAT 07 (Nota de Crédito) o 08 (Nota de Débito).';
    END IF;

    -- 4. Validar sucursal, caja abierta y PIN de autorización si es CAJERO (RN-FAC-16, RN-FAC-21, RN-FAC-23)
    v_id_sucursal_op := COALESCE(v_ref.id_sucursal, v_sucursal_token);

    SELECT c.id_caja INTO v_id_caja
    FROM cajas c
    WHERE c.id_empresa = v_empresa
      AND c.id_sucursal = v_id_sucursal_op
      AND c.estado = 'ABIERTA'
      AND c.fecha_apertura::date = CURRENT_DATE
    ORDER BY (CASE WHEN c.id_empleado = v_empleado THEN 0 ELSE 1 END), c.id_caja DESC
    LIMIT 1;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        IF v_id_sucursal_op IS DISTINCT FROM v_sucursal_token THEN
            RAISE EXCEPTION 'Acceso denegado: como operador solo puede emitir notas sobre comprobantes de su sucursal activa (RN-FAC-16).';
        END IF;

        IF v_id_caja IS NULL THEN
            RAISE EXCEPTION 'Operación rechazada: debe contar con una caja ABIERTA hoy en su sucursal para emitir Notas de Crédito/Débito (RN-FAC-23).';
        END IF;

        v_pin_res := fn_validar_y_consumir_pin(
            p_token,
            p_codigo_pin,
            'ANULACION_COMPROBANTE',
            v_id_caja,
            'NC/ND REF ' || v_ref.serie || '-' || v_ref.correlativo
        );

        IF COALESCE((v_pin_res->>'exito')::BOOLEAN, false) = false THEN
            RAISE EXCEPTION '%', COALESCE(v_pin_res->>'mensaje', 'Código PIN de autorización inválido (RN-FAC-21).');
        END IF;
    END IF;

    -- 5. Bloquear serie y generar correlativo de la Nota (RN-FAC-18)
    SELECT * INTO v_num
    FROM numeracion_comprobantes
    WHERE id_numeracion = p_id_numeracion
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF v_num.id_numeracion IS NULL OR NOT COALESCE(v_num.activo, true) THEN
        RAISE EXCEPTION 'La serie seleccionada para la Nota no existe o se encuentra inactiva.';
    END IF;

    IF v_num.id_tipo_comprobante <> p_id_tipo_comprobante THEN
        RAISE EXCEPTION 'La serie % no pertenece al tipo de Nota seleccionado.', v_num.serie;
    END IF;

    IF v_num.id_sucursal <> v_id_sucursal_op THEN
        RAISE EXCEPTION 'La serie % no pertenece a la sucursal del comprobante de referencia (RN-FAC-16).', v_num.serie;
    END IF;

    IF COALESCE(v_num.es_contingencia, false) THEN
        IF TRIM(COALESCE(p_correlativo_manual, '')) !~ '^[0-9]{1,8}$' THEN
            RAISE EXCEPTION 'Las series de contingencia requieren ingresar manualmente el número correlativo físico (1 a 8 dígitos) (RN-FAC-18).';
        END IF;

        v_corr_int := TRIM(p_correlativo_manual)::INT;
        IF v_corr_int <= 0 THEN
            RAISE EXCEPTION 'El correlativo manual debe ser mayor a 0.';
        END IF;

        v_correlativo_fmt := LPAD(v_corr_int::TEXT, 8, '0');

        IF EXISTS (
            SELECT 1
            FROM comprobantes c
            WHERE c.id_empresa = v_empresa
              AND c.id_tipo_comprobante = p_id_tipo_comprobante
              AND c.serie = v_num.serie
              AND c.correlativo = v_correlativo_fmt
        ) THEN
            RAISE EXCEPTION 'El número de nota %-% ya fue registrado anteriormente.', v_num.serie, v_correlativo_fmt;
        END IF;

        UPDATE numeracion_comprobantes
        SET correlativo_actual = GREATEST(COALESCE(correlativo_actual, 0), v_corr_int),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = v_num.id_numeracion;
    ELSE
        v_corr_int := COALESCE(v_num.correlativo_actual, 0) + 1;
        v_correlativo_fmt := LPAD(v_corr_int::TEXT, 8, '0');

        UPDATE numeracion_comprobantes
        SET correlativo_actual = v_corr_int,
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_numeracion = v_num.id_numeracion;
    END IF;

    -- 6. Insertar cabecera de la Nota de Crédito / Débito
    INSERT INTO comprobantes (
        id_empresa,
        id_sucursal,
        id_caja,
        id_remesa,
        id_comprobante_referencia,
        id_cliente,
        id_tipo_comprobante,
        serie,
        correlativo,
        monto_total,
        estado,
        created_by,
        fecha_emision,
        hora_emision,
        moneda,
        tipo_cambio,
        forma_pago,
        porcentaje_igv,
        monto_gravado,
        monto_exonerado,
        monto_inafecto,
        total_igv,
        cliente_tipo_documento,
        cliente_numero_documento,
        cliente_denominacion,
        cliente_direccion,
        motivo_anulacion,
        estado_sunat
    ) VALUES (
        v_empresa,
        v_id_sucursal_op,
        v_id_caja,
        v_ref.id_remesa,
        v_ref.id_comprobante,
        v_ref.id_cliente,
        p_id_tipo_comprobante,
        v_num.serie,
        v_correlativo_fmt,
        v_ref.monto_total,
        'EMITIDO',
        v_empleado,
        CURRENT_DATE,
        CURRENT_TIME,
        v_ref.moneda,
        v_ref.tipo_cambio,
        'CONTADO',
        COALESCE(v_ref.porcentaje_igv, 18.00),
        v_ref.monto_gravado,
        v_ref.monto_exonerado,
        v_ref.monto_inafecto,
        v_ref.total_igv,
        v_ref.cliente_tipo_documento,
        v_ref.cliente_numero_documento,
        v_ref.cliente_denominacion,
        v_ref.cliente_direccion,
        v_motivo_clean,
        'PENDIENTE'::public.estado_cpe_sunat
    )
    RETURNING id_comprobante INTO v_id_nota_nueva;

    -- Obtener detalle original para replicar importes exactos
    SELECT * INTO v_det_ref
    FROM comprobantes_detalle
    WHERE id_comprobante = v_ref.id_comprobante
    ORDER BY id_detalle ASC
    LIMIT 1;

    INSERT INTO comprobantes_detalle (
        id_comprobante,
        cantidad,
        unidad_medida,
        descripcion,
        valor_unitario,
        precio_unitario,
        monto_igv,
        subtotal,
        tipo_afectacion_igv
    ) VALUES (
        v_id_nota_nueva,
        1.00,
        COALESCE(v_det_ref.unidad_medida, 'ZZ'),
        (CASE WHEN v_tipo_nota.codigo_sunat = '07' THEN 'NOTA DE CREDITO (ANULACION) REF. ' ELSE 'NOTA DE DEBITO REF. ' END)
            || v_ref.serie || '-' || v_ref.correlativo || ' — MOTIVO: ' || v_motivo_clean,
        COALESCE(v_det_ref.valor_unitario, v_ref.monto_total),
        v_ref.monto_total,
        v_ref.total_igv,
        COALESCE(v_det_ref.subtotal, v_ref.monto_total),
        COALESCE(v_det_ref.tipo_afectacion_igv, '10')
    );

    -- 7. Si es Nota de Crédito ('07'), marcar el comprobante referenciado como ANULADO (RN-FAC-19, RN-FAC-20)
    IF v_tipo_nota.codigo_sunat = '07' THEN
        UPDATE comprobantes
        SET estado = 'ANULADO',
            estado_sunat = 'ANULADO',
            motivo_anulacion = 'Anulado mediante Nota de Crédito ' || v_num.serie || '-' || v_correlativo_fmt || ': ' || v_motivo_clean,
            anulado_por = v_empleado,
            fecha_anulacion = NOW(),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_comprobante = v_ref.id_comprobante;
    END IF;

    RETURN json_build_object(
        'exito', true,
        'mensaje', v_tipo_nota.nombre || ' ' || v_num.serie || '-' || v_correlativo_fmt || ' emitida correctamente.',
        'id_comprobante', v_id_nota_nueva,
        'serie', v_num.serie,
        'correlativo', v_correlativo_fmt,
        'numero_completo', v_num.serie || '-' || v_correlativo_fmt,
        'comprobante_referencia', v_ref.serie || '-' || v_ref.correlativo
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_emitir_nota_credito_debito(UUID, BIGINT, BIGINT, BIGINT, TEXT, VARCHAR, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_emitir_nota_credito_debito(UUID, BIGINT, BIGINT, BIGINT, TEXT, VARCHAR, VARCHAR) TO anon;

-- ============================================================================
-- sp_anular_comprobante_interno (Anulación directa el mismo día para Ticket 00 — Fase F2)
-- Reglas: RN-AUD-01, RN-AUD-02, RN-FAC-19, RN-FAC-20, RN-FAC-21, RN-FAC-23
-- ============================================================================
DROP FUNCTION IF EXISTS sp_anular_comprobante_interno(UUID, BIGINT, TEXT, VARCHAR);
CREATE OR REPLACE FUNCTION sp_anular_comprobante_interno(
    p_token UUID,
    p_id_comprobante BIGINT,
    p_motivo TEXT,
    p_codigo_pin VARCHAR DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_comp comprobantes%ROWTYPE;
    v_tipo tipo_comprobante%ROWTYPE;
    v_id_sucursal_op BIGINT;
    v_id_caja BIGINT;
    v_pin_res JSON;
    v_motivo_clean TEXT;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    v_motivo_clean := TRIM(COALESCE(p_motivo, ''));
    IF LENGTH(v_motivo_clean) < 5 THEN
        RAISE EXCEPTION 'Debe indicar un motivo de anulación válido (mínimo 5 caracteres) (RN-AUD-02).';
    END IF;

    SELECT * INTO v_comp
    FROM comprobantes
    WHERE id_comprobante = p_id_comprobante
      AND id_empresa = v_empresa
    FOR UPDATE;

    IF v_comp.id_comprobante IS NULL THEN
        RAISE EXCEPTION 'El comprobante seleccionado no existe o no pertenece a su empresa.';
    END IF;

    IF v_comp.estado = 'ANULADO' THEN
        RAISE EXCEPTION 'El comprobante %-% ya se encuentra ANULADO.', v_comp.serie, v_comp.correlativo;
    END IF;

    SELECT * INTO v_tipo
    FROM tipo_comprobante
    WHERE id_tipo_comprobante = v_comp.id_tipo_comprobante;

    IF COALESCE(v_tipo.es_fiscal, false) OR COALESCE(v_tipo.codigo_sunat, '00') <> '00' THEN
        RAISE EXCEPTION 'Los comprobantes fiscales (Factura/Boleta) no admiten anulación directa. Debe emitir una Nota de Crédito (07) (RN-FAC-19).';
    END IF;

    -- Restricción temporal: solo el mismo día de su emisión (RN-FAC-20)
    IF v_comp.fecha_emision <> CURRENT_DATE THEN
        RAISE EXCEPTION 'Los tickets o notas de venta internas solo pueden anularse directamente el mismo día de su emisión (%) (RN-FAC-20).', to_char(v_comp.fecha_emision, 'DD/MM/YYYY');
    END IF;

    v_id_sucursal_op := COALESCE(v_comp.id_sucursal, v_sucursal_token);

    SELECT c.id_caja INTO v_id_caja
    FROM cajas c
    WHERE c.id_empresa = v_empresa
      AND c.id_sucursal = v_id_sucursal_op
      AND c.estado = 'ABIERTA'
      AND c.fecha_apertura::date = CURRENT_DATE
    ORDER BY (CASE WHEN c.id_empleado = v_empleado THEN 0 ELSE 1 END), c.id_caja DESC
    LIMIT 1;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        IF v_id_sucursal_op IS DISTINCT FROM v_sucursal_token THEN
            RAISE EXCEPTION 'Acceso denegado: como operador solo puede anular tickets de su sucursal activa (RN-FAC-16).';
        END IF;

        IF v_id_caja IS NULL THEN
            RAISE EXCEPTION 'Operación rechazada: debe contar con una caja ABIERTA hoy en su sucursal para anular un ticket interno (RN-FAC-23).';
        END IF;

        v_pin_res := fn_validar_y_consumir_pin(
            p_token,
            p_codigo_pin,
            'ANULACION_COMPROBANTE',
            v_id_caja,
            'ANULACION TICKET ' || v_comp.serie || '-' || v_comp.correlativo
        );

        IF COALESCE((v_pin_res->>'exito')::BOOLEAN, false) = false THEN
            RAISE EXCEPTION '%', COALESCE(v_pin_res->>'mensaje', 'Código PIN de autorización inválido (RN-FAC-21).');
        END IF;
    END IF;

    UPDATE comprobantes
    SET estado = 'ANULADO',
        estado_sunat = 'ANULADO',
        motivo_anulacion = v_motivo_clean,
        anulado_por = v_empleado,
        fecha_anulacion = NOW(),
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_comprobante = v_comp.id_comprobante;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Ticket interno ' || v_comp.serie || '-' || v_comp.correlativo || ' anulado correctamente.',
        'id_comprobante', v_comp.id_comprobante
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_comprobante_interno(UUID, BIGINT, TEXT, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_anular_comprobante_interno(UUID, BIGINT, TEXT, VARCHAR) TO anon;

-- ============================================================================
-- sp_listar_comprobantes (Historial Operativo y Registro de Ventas — Fase F2)
-- Reglas: RN-LOG-02, RN-FIN-01, RN-FAC-24, RN-FAC-26
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_comprobantes(UUID, BIGINT, BIGINT, VARCHAR, VARCHAR, DATE, DATE, VARCHAR);
CREATE OR REPLACE FUNCTION sp_listar_comprobantes(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_id_tipo_comprobante BIGINT DEFAULT NULL,
    p_estado VARCHAR DEFAULT NULL,
    p_moneda VARCHAR DEFAULT NULL,
    p_fecha_desde DATE DEFAULT NULL,
    p_fecha_hasta DATE DEFAULT NULL,
    p_busqueda VARCHAR DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_busqueda VARCHAR;
    v_datos JSON;
    v_resumen JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    v_busqueda := NULLIF(TRIM(COALESCE(p_busqueda, '')), '');

    WITH filtrados AS (
        SELECT
            c.id_comprobante,
            c.id_empresa,
            COALESCE(c.id_sucursal, r.id_sucursal_origen) AS id_sucursal,
            s.nombre AS sucursal_nombre,
            c.id_caja,
            c.id_remesa,
            r.codigo_remesa,
            r.estado AS remesa_estado,
            c.id_comprobante_referencia,
            (ref.serie || '-' || ref.correlativo) AS comprobante_referencia_numero,
            tc_ref.codigo_sunat AS comprobante_referencia_codigo_sunat,
            c.id_tipo_comprobante,
            COALESCE(tc.codigo_sunat, '00') AS codigo_sunat,
            tc.nombre AS tipo_comprobante_nombre,
            tc.es_fiscal,
            c.serie,
            c.correlativo,
            (c.serie || '-' || c.correlativo) AS numero_completo,
            c.fecha_emision,
            to_char(c.hora_emision, 'HH24:MI:SS') AS hora_emision,
            c.moneda,
            c.tipo_cambio,
            c.forma_pago::VARCHAR AS forma_pago,
            ROUND(COALESCE(c.porcentaje_igv, 18.00), 2) AS porcentaje_igv,
            ROUND(c.monto_gravado, 2) AS monto_gravado,
            ROUND(c.monto_exonerado, 2) AS monto_exonerado,
            ROUND(c.monto_inafecto, 2) AS monto_inafecto,
            ROUND(c.total_igv, 2) AS total_igv,
            ROUND(c.monto_total, 2) AS monto_total,
            c.estado::VARCHAR AS estado,
            c.estado_sunat::VARCHAR AS estado_sunat,
            c.id_cliente,
            COALESCE(c.cliente_tipo_documento, cli.tipo_documento::VARCHAR, '') AS cliente_tipo_documento,
            COALESCE(c.cliente_numero_documento, cli.numero_documento, '') AS cliente_numero_documento,
            COALESCE(
                NULLIF(c.cliente_denominacion, ''),
                NULLIF(TRIM(cli.razon_social), ''),
                TRIM(COALESCE(cli.nombres, '') || ' ' || COALESCE(cli.apellidos, ''))
            ) AS cliente_denominacion,
            COALESCE(c.cliente_direccion, cli.direccion_fiscal, '') AS cliente_direccion,
            COALESCE(cli.telefono_fijo, '') AS cliente_telefono,
            c.motivo_anulacion,
            c.fecha_anulacion,
            c.created_by,
            TRIM(COALESCE(emp_emi.nombres, '') || ' ' || COALESCE(emp_emi.apellidos, '')) AS emitido_por_nombre,
            c.anulado_por,
            TRIM(COALESCE(emp_anu.nombres, '') || ' ' || COALESCE(emp_anu.apellidos, '')) AS anulado_por_nombre,
            c.created_at
        FROM comprobantes c
        JOIN tipo_comprobante tc ON tc.id_tipo_comprobante = c.id_tipo_comprobante
        LEFT JOIN remesas r ON r.id_remesa = c.id_remesa
        LEFT JOIN sucursales s ON s.id_sucursal = COALESCE(c.id_sucursal, r.id_sucursal_origen)
        LEFT JOIN clientes cli ON cli.id_cliente = c.id_cliente
        LEFT JOIN comprobantes ref ON ref.id_comprobante = c.id_comprobante_referencia
        LEFT JOIN tipo_comprobante tc_ref ON tc_ref.id_tipo_comprobante = ref.id_tipo_comprobante
        LEFT JOIN empleados emp_emi ON emp_emi.id_empleado = c.created_by
        LEFT JOIN empleados emp_anu ON emp_anu.id_empleado = c.anulado_por
        WHERE c.id_empresa = v_empresa
          AND (
              (v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND COALESCE(c.id_sucursal, r.id_sucursal_origen) = v_sucursal_token)
              OR (v_rol IN ('ADMIN', 'SUPERVISOR') AND (p_id_sucursal IS NULL OR p_id_sucursal = 0 OR COALESCE(c.id_sucursal, r.id_sucursal_origen) = p_id_sucursal))
          )
          AND (p_id_tipo_comprobante IS NULL OR p_id_tipo_comprobante = 0 OR c.id_tipo_comprobante = p_id_tipo_comprobante)
          AND (p_estado IS NULL OR TRIM(p_estado) = '' OR c.estado::VARCHAR = UPPER(TRIM(p_estado)))
          AND (p_moneda IS NULL OR TRIM(p_moneda) = '' OR c.moneda = UPPER(TRIM(p_moneda)))
          AND (p_fecha_desde IS NULL OR c.fecha_emision >= p_fecha_desde)
          AND (p_fecha_hasta IS NULL OR c.fecha_emision <= p_fecha_hasta)
          AND (
              v_busqueda IS NULL
              OR (c.serie || '-' || c.correlativo) ILIKE '%' || v_busqueda || '%'
              OR c.correlativo ILIKE '%' || v_busqueda || '%'
              OR COALESCE(r.codigo_remesa, '') ILIKE '%' || v_busqueda || '%'
              OR COALESCE(c.cliente_numero_documento, cli.numero_documento, '') ILIKE '%' || v_busqueda || '%'
              OR COALESCE(c.cliente_denominacion, cli.razon_social, '') ILIKE '%' || v_busqueda || '%'
          )
        ORDER BY c.fecha_emision DESC, c.id_comprobante DESC
        LIMIT 500
    )
    SELECT
        COALESCE((SELECT json_agg(f) FROM filtrados f), '[]'::json),
        json_build_object(
            'cantidad_total', COALESCE((SELECT COUNT(*)::INT FROM filtrados), 0),
            'cantidad_emitidos', COALESCE((SELECT COUNT(*)::INT FROM filtrados WHERE estado = 'EMITIDO'), 0),
            'cantidad_anulados', COALESCE((SELECT COUNT(*)::INT FROM filtrados WHERE estado = 'ANULADO'), 0),
            'pen_gravado', COALESCE((SELECT ROUND(SUM(CASE WHEN codigo_sunat = '07' THEN -monto_gravado ELSE monto_gravado END), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'PEN' AND codigo_sunat <> '07'), 0.00),
            'pen_exonerado', COALESCE((SELECT ROUND(SUM(monto_exonerado), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'PEN' AND codigo_sunat <> '07'), 0.00),
            'pen_inafecto', COALESCE((SELECT ROUND(SUM(monto_inafecto), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'PEN' AND codigo_sunat <> '07'), 0.00),
            'pen_igv', COALESCE((SELECT ROUND(SUM(total_igv), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'PEN' AND codigo_sunat <> '07'), 0.00),
            'pen_total', COALESCE((SELECT ROUND(SUM(monto_total), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'PEN' AND codigo_sunat <> '07'), 0.00),
            'usd_gravado', COALESCE((SELECT ROUND(SUM(monto_gravado), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'USD' AND codigo_sunat <> '07'), 0.00),
            'usd_exonerado', COALESCE((SELECT ROUND(SUM(monto_exonerado), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'USD' AND codigo_sunat <> '07'), 0.00),
            'usd_inafecto', COALESCE((SELECT ROUND(SUM(monto_inafecto), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'USD' AND codigo_sunat <> '07'), 0.00),
            'usd_igv', COALESCE((SELECT ROUND(SUM(total_igv), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'USD' AND codigo_sunat <> '07'), 0.00),
            'usd_total', COALESCE((SELECT ROUND(SUM(monto_total), 2) FROM filtrados WHERE estado = 'EMITIDO' AND moneda = 'USD' AND codigo_sunat <> '07'), 0.00)
        )
    INTO v_datos, v_resumen;

    RETURN json_build_object(
        'exito', true,
        'rol', v_rol,
        'datos', v_datos,
        'resumen', v_resumen
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_comprobantes(UUID, BIGINT, BIGINT, VARCHAR, VARCHAR, DATE, DATE, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_comprobantes(UUID, BIGINT, BIGINT, VARCHAR, VARCHAR, DATE, DATE, VARCHAR) TO anon;

-- ============================================================================
-- sp_obtener_comprobante_detalle (Detalle completo + plantilla de impresión — RN-FAC-25)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_comprobante_detalle(UUID, BIGINT);
CREATE OR REPLACE FUNCTION sp_obtener_comprobante_detalle(
    p_token UUID,
    p_id_comprobante BIGINT
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_token BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_cabecera JSON;
    v_detalles JSON;
    v_empresa_json JSON;
    v_id_suc_comp BIGINT;
    v_id_tipo_comp BIGINT;
    v_ticket_cfg JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa
    INTO v_empleado, v_sucursal_token, v_empresa
    FROM fn_validar_token(p_token) f;

    SELECT e.rol, COALESCE(v_empresa, e.id_empresa)
    INTO v_rol, v_empresa
    FROM empleados e
    WHERE e.id_empleado = v_empleado;

    SELECT
        COALESCE(c.id_sucursal, r.id_sucursal_origen),
        c.id_tipo_comprobante,
        row_to_json(t)
    INTO v_id_suc_comp, v_id_tipo_comp, v_cabecera
    FROM comprobantes c
    LEFT JOIN remesas r ON r.id_remesa = c.id_remesa
    CROSS JOIN LATERAL (
        SELECT
            c.id_comprobante,
            c.id_empresa,
            COALESCE(c.id_sucursal, r.id_sucursal_origen) AS id_sucursal,
            s.nombre AS sucursal_nombre,
            s.direccion AS sucursal_direccion,
            s.telefono AS sucursal_telefono,
            c.id_caja,
            c.id_remesa,
            r.codigo_remesa,
            ROUND(COALESCE(r.monto, 0), 2) AS remesa_monto,
            ROUND(COALESCE(r.comision, 0), 2) AS remesa_comision,
            c.id_comprobante_referencia,
            (ref.serie || '-' || ref.correlativo) AS comprobante_referencia_numero,
            ref.fecha_emision AS comprobante_referencia_fecha,
            tc_ref.nombre AS comprobante_referencia_tipo_nombre,
            tc_ref.codigo_sunat AS comprobante_referencia_codigo_sunat,
            c.id_tipo_comprobante,
            COALESCE(tc.codigo_sunat, '00') AS codigo_sunat,
            tc.nombre AS tipo_comprobante_nombre,
            tc.es_fiscal,
            c.serie,
            c.correlativo,
            (c.serie || '-' || c.correlativo) AS numero_completo,
            c.fecha_emision,
            to_char(c.hora_emision, 'HH24:MI:SS') AS hora_emision,
            c.moneda,
            c.tipo_cambio,
            c.forma_pago::VARCHAR AS forma_pago,
            ROUND(COALESCE(c.porcentaje_igv, 18.00), 2) AS porcentaje_igv,
            ROUND(c.monto_gravado, 2) AS monto_gravado,
            ROUND(c.monto_exonerado, 2) AS monto_exonerado,
            ROUND(c.monto_inafecto, 2) AS monto_inafecto,
            ROUND(c.total_igv, 2) AS total_igv,
            ROUND(c.monto_total, 2) AS monto_total,
            c.estado::VARCHAR AS estado,
            c.estado_sunat::VARCHAR AS estado_sunat,
            c.hash_cpe,
            c.id_cliente,
            COALESCE(c.cliente_tipo_documento, cli.tipo_documento::VARCHAR, '') AS cliente_tipo_documento,
            COALESCE(c.cliente_numero_documento, cli.numero_documento, '') AS cliente_numero_documento,
            COALESCE(
                NULLIF(c.cliente_denominacion, ''),
                NULLIF(TRIM(cli.razon_social), ''),
                TRIM(COALESCE(cli.nombres, '') || ' ' || COALESCE(cli.apellidos, ''))
            ) AS cliente_denominacion,
            COALESCE(c.cliente_direccion, cli.direccion_fiscal, '') AS cliente_direccion,
            COALESCE(cli.telefono_fijo, '') AS cliente_telefono,
            COALESCE(cli.correo, '') AS cliente_correo,
            c.motivo_anulacion,
            c.fecha_anulacion,
            TRIM(COALESCE(emp_emi.nombres, '') || ' ' || COALESCE(emp_emi.apellidos, '')) AS emitido_por_nombre,
            TRIM(COALESCE(emp_anu.nombres, '') || ' ' || COALESCE(emp_anu.apellidos, '')) AS anulado_por_nombre,
            c.created_at
        FROM tipo_comprobante tc
        LEFT JOIN sucursales s ON s.id_sucursal = COALESCE(c.id_sucursal, r.id_sucursal_origen)
        LEFT JOIN clientes cli ON cli.id_cliente = c.id_cliente
        LEFT JOIN comprobantes ref ON ref.id_comprobante = c.id_comprobante_referencia
        LEFT JOIN tipo_comprobante tc_ref ON tc_ref.id_tipo_comprobante = ref.id_tipo_comprobante
        LEFT JOIN empleados emp_emi ON emp_emi.id_empleado = c.created_by
        LEFT JOIN empleados emp_anu ON emp_anu.id_empleado = c.anulado_por
        WHERE tc.id_tipo_comprobante = c.id_tipo_comprobante
    ) t
    WHERE c.id_comprobante = p_id_comprobante
      AND c.id_empresa = v_empresa;

    IF v_cabecera IS NULL THEN
        RAISE EXCEPTION 'El comprobante solicitado no existe o no pertenece a su empresa.';
    END IF;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') AND v_id_suc_comp IS DISTINCT FROM v_sucursal_token THEN
        RAISE EXCEPTION 'Acceso denegado: como operador solo puede consultar comprobantes de su sucursal activa (RN-FAC-24).';
    END IF;

    SELECT COALESCE(json_agg(d ORDER BY d.id_detalle), '[]'::json) INTO v_detalles
    FROM (
        SELECT
            id_detalle,
            id_comprobante,
            ROUND(cantidad, 2) AS cantidad,
            unidad_medida,
            descripcion,
            ROUND(valor_unitario, 4) AS valor_unitario,
            ROUND(precio_unitario, 4) AS precio_unitario,
            ROUND(monto_igv, 2) AS monto_igv,
            ROUND(subtotal, 2) AS subtotal,
            tipo_afectacion_igv
        FROM comprobantes_detalle
        WHERE id_comprobante = p_id_comprobante
    ) d;

    SELECT row_to_json(em) INTO v_empresa_json
    FROM (
        SELECT
            id_empresa,
            razon_social,
            ruc,
            direccion,
            telefono,
            email,
            logo_url,
            COALESCE(tipo_afectacion_igv, '10') AS tipo_afectacion_igv,
            ROUND(COALESCE(porcentaje_igv, 18.00), 2) AS porcentaje_igv
        FROM empresas
        WHERE id_empresa = v_empresa
    ) em;

    v_ticket_cfg := sp_obtener_configuracion_ticket(p_token, v_empresa, v_id_suc_comp, v_id_tipo_comp);

    RETURN json_build_object(
        'exito', true,
        'comprobante', v_cabecera,
        'detalles', v_detalles,
        'empresa', v_empresa_json,
        'plantilla_ticket', v_ticket_cfg
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_comprobante_detalle(UUID, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_obtener_comprobante_detalle(UUID, BIGINT) TO anon;

