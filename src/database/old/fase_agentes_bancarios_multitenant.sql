-- ============================================================================
-- FASE: Blindaje Multi-Tenant de Agentes Bancarios y Resolución de Asignaciones
-- Reglas de Negocio: RN-NAT-06 (Infraestructura y Corresponsales Propios por Empresa)
--                    Unicidad Compuesta (id_empresa, id_banco, numero_cuenta)
--                    Opción A: Soporte de Agente "Sin Sucursal" (Inventario de Empresa)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Saneamiento DDL de agentes_bancarios y Limpieza previa de sobrecargas
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    r RECORD;
BEGIN
    -- 0.1) Asegurar columnas operativas en agentes_bancarios
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'agentes_bancarios' AND column_name = 'saldo_cuenta_actual'
    ) THEN
        ALTER TABLE agentes_bancarios ADD COLUMN saldo_cuenta_actual NUMERIC(12,2) NOT NULL DEFAULT 0.00;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'agentes_bancarios' AND column_name = 'saldo_efectivo_actual'
    ) THEN
        ALTER TABLE agentes_bancarios ADD COLUMN saldo_efectivo_actual NUMERIC(12,2) NOT NULL DEFAULT 0.00;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'agentes_bancarios' AND column_name = 'cci_cuenta'
    ) THEN
        ALTER TABLE agentes_bancarios ADD COLUMN cci_cuenta VARCHAR(50) DEFAULT '-';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'agentes_bancarios' AND column_name = 'tipo_cuenta'
    ) THEN
        ALTER TABLE agentes_bancarios ADD COLUMN tipo_cuenta VARCHAR(20) DEFAULT 'AHORROS';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'agentes_bancarios' AND column_name = 'moneda'
    ) THEN
        ALTER TABLE agentes_bancarios ADD COLUMN moneda VARCHAR(10) DEFAULT 'PEN';
    END IF;

    -- 0.2) Limpieza previa y dinámica de sobrecargas en PostgreSQL
    FOR r IN (
        SELECT p.proname, pg_get_function_identity_arguments(p.oid) as args
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' 
          AND p.proname IN (
              'sp_listar_agentes_bancarios',
              'sp_guardar_agente_bancario',
              'sp_listar_agentes_sucursal_turno'
          )
    ) LOOP
        EXECUTE 'DROP FUNCTION public.' || quote_ident(r.proname) || '(' || r.args || ') CASCADE;';
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 1. SP_LISTAR_AGENTES_BANCARIOS (Aislamiento Estricto por Empresa de la Sesión)
-- Compatible con AgentesBancariosAdmin.jsx y agenteBancarioService.js
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_agentes_bancarios(p_token UUID)
RETURNS TABLE (
    id_agente bigint,
    nombre_agente VARCHAR,
    id_empresa bigint,
    empresa_razon_social VARCHAR,
    id_sucursal bigint,
    sucursal_nombre VARCHAR,
    id_banco bigint,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    numero_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    -- Validar sesión y obtener empresa activa estrictamente del token
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        a.id_agente, 
        a.nombre_agente,
        a.id_empresa, 
        e.razon_social AS empresa_razon_social,
        aas.id_sucursal, 
        s.nombre AS sucursal_nombre,
        a.id_banco, 
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        a.numero_cuenta, 
        a.activo
    FROM agentes_bancarios a
    JOIN empresas e ON a.id_empresa = e.id_empresa
    LEFT JOIN asignacion_agentes_sucursales aas ON a.id_agente = aas.id_agente AND aas.estado = 'ACTIVO'
    LEFT JOIN sucursales s ON aas.id_sucursal = s.id_sucursal AND s.id_empresa = v_empresa
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE a.id_empresa = v_empresa
    ORDER BY a.activo DESC, a.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 2. SP_GUARDAR_AGENTE_BANCARIO (CRUD con Unicidad Compuesta y Asignación Flexible)
-- Compatible con agenteBancarioService.js:
-- (p_token, p_id_agente, p_nombre_agente, p_id_empresa, p_id_banco, p_numero_cuenta, p_activo, p_id_sucursal)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_guardar_agente_bancario(
    p_token UUID,
    p_id_agente BIGINT,
    p_nombre_agente VARCHAR,
    p_id_empresa BIGINT,
    p_id_banco BIGINT,
    p_numero_cuenta VARCHAR,
    p_activo BOOLEAN,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_id_agente_resultado BIGINT;
BEGIN
    -- 1. Validar sesión y contexto corporativo activo
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    -- 2. Validaciones básicas de campos
    IF TRIM(COALESCE(p_nombre_agente, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del agente bancario es obligatorio.';
    END IF;

    IF p_id_banco IS NULL OR NOT EXISTS (SELECT 1 FROM bancos WHERE id_banco = p_id_banco) THEN
        RAISE EXCEPTION 'El banco seleccionado no es válido.';
    END IF;

    IF TRIM(COALESCE(p_numero_cuenta, '')) = '' THEN
        RAISE EXCEPTION 'El número de cuenta / terminal es obligatorio.';
    END IF;

    -- 3. Validación de Unicidad Compuesta: (id_empresa, id_banco, numero_cuenta)
    IF EXISTS (
        SELECT 1 FROM agentes_bancarios a
        WHERE a.id_empresa = v_empresa
          AND a.id_banco = p_id_banco
          AND TRIM(a.numero_cuenta) = TRIM(p_numero_cuenta)
          AND (p_id_agente IS NULL OR a.id_agente <> p_id_agente)
    ) THEN
        RAISE EXCEPTION 'Ya existe un agente bancario registrado con la cuenta "%" en este banco para su empresa.', TRIM(p_numero_cuenta);
    END IF;

    -- 4. Validación de Sucursal (si se especifica, debe pertenecer a la empresa activa)
    IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
        IF NOT EXISTS (
            SELECT 1 FROM sucursales s
            WHERE s.id_sucursal = p_id_sucursal 
              AND s.id_empresa = v_empresa 
              AND s.activo = true
        ) THEN
            RAISE EXCEPTION 'La sucursal seleccionada no pertenece a la empresa de su sesión o se encuentra inactiva.';
        END IF;
    END IF;

    -- 5. Insertar o Actualizar el Agente Bancario
    IF p_id_agente IS NULL THEN
        -- INSERT (siempre ligado a v_empresa de la sesión)
        INSERT INTO agentes_bancarios (
            nombre_agente, 
            id_empresa, 
            id_banco, 
            numero_cuenta, 
            activo, 
            created_by, 
            updated_by
        ) VALUES (
            TRIM(p_nombre_agente), 
            v_empresa, 
            p_id_banco, 
            TRIM(p_numero_cuenta), 
            COALESCE(p_activo, true), 
            v_empleado, 
            v_empleado
        ) RETURNING id_agente INTO v_id_agente_resultado;
    ELSE
        -- UPDATE (con validación estricta de pertenencia a v_empresa)
        UPDATE agentes_bancarios
        SET nombre_agente = TRIM(p_nombre_agente),
            id_banco = p_id_banco,
            numero_cuenta = TRIM(p_numero_cuenta),
            activo = COALESCE(p_activo, true),
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_agente = p_id_agente 
          AND id_empresa = v_empresa;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'El agente bancario no existe o no pertenece a la empresa de su sesión.';
        END IF;

        v_id_agente_resultado := p_id_agente;
    END IF;

    -- 6. Gestión de Asignación de Sucursal (Opción A: flexible)
    -- Desactivar asignación previa activa para este agente
    UPDATE asignacion_agentes_sucursales
    SET estado = 'INACTIVO', 
        updated_by = v_empleado,
        updated_at = NOW()
    WHERE id_agente = v_id_agente_resultado 
      AND estado = 'ACTIVO';

    -- Si se seleccionó una sucursal válida, activar o crear la relación
    IF p_id_sucursal IS NOT NULL AND p_id_sucursal > 0 THEN
        IF EXISTS (
            SELECT 1 FROM asignacion_agentes_sucursales 
            WHERE id_agente = v_id_agente_resultado AND id_sucursal = p_id_sucursal
        ) THEN
            UPDATE asignacion_agentes_sucursales
            SET estado = 'ACTIVO', 
                updated_by = v_empleado,
                updated_at = NOW()
            WHERE id_agente = v_id_agente_resultado AND id_sucursal = p_id_sucursal;
        ELSE
            INSERT INTO asignacion_agentes_sucursales (
                id_agente, id_sucursal, estado, created_by, updated_by
            ) VALUES (
                v_id_agente_resultado, p_id_sucursal, 'ACTIVO', v_empleado, v_empleado
            );
        END IF;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Agente bancario guardado correctamente.', 
        'id_agente', v_id_agente_resultado
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 3. SP_LISTAR_AGENTES_SUCURSAL_TURNO (Corrección de Bug y Blindaje Multi-Tenant)
-- Corrige el error "column f.rol does not exist" y asegura aislamiento
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_agentes_sucursal_turno(p_token UUID)
RETURNS TABLE (
    id_agente BIGINT,
    nombre_agente VARCHAR,
    id_empresa BIGINT,
    id_sucursal BIGINT,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    numero_cuenta VARCHAR,
    cci_cuenta VARCHAR,
    tipo_cuenta VARCHAR,
    moneda VARCHAR,
    saldo_cuenta_actual_agente NUMERIC(12,2),
    saldo_efectivo_actual_agente NUMERIC(12,2),
    id_turno_agente BIGINT,
    estado_turno VARCHAR,
    fecha_apertura TIMESTAMP,
    saldo_cuenta_inicial NUMERIC(12,2),
    saldo_efectivo_inicial NUMERIC(12,2),
    saldo_cuenta_actual NUMERIC(12,2),
    saldo_efectivo_actual NUMERIC(12,2),
    id_empleado_turno BIGINT,
    empleado_turno_nombre VARCHAR,
    sugiere_saldo_cuenta NUMERIC(12,2),
    sugiere_saldo_efectivo NUMERIC(12,2)
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa  BIGINT;
BEGIN
    -- Validar sesión y sucursal desde fn_validar_token
    SELECT f.id_empleado, f.id_sucursal, f.id_empresa 
    INTO v_empleado, v_sucursal, v_empresa 
    FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        a.id_agente,
        a.nombre_agente,
        a.id_empresa,
        aas.id_sucursal,
        b.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        a.numero_cuenta,
        COALESCE(a.cci_cuenta::VARCHAR, '-'),
        a.tipo_cuenta::VARCHAR,
        a.moneda::VARCHAR,
        COALESCE(a.saldo_cuenta_actual, 0.00) AS saldo_cuenta_actual_agente,
        COALESCE(a.saldo_efectivo_actual, 0.00) AS saldo_efectivo_actual_agente,
        
        -- Datos del Turno Activo (si existe)
        t_act.id_turno_agente,
        COALESCE(t_act.estado::VARCHAR, 'SIN_TURNO') AS estado_turno,
        t_act.fecha_apertura,
        COALESCE(t_act.saldo_cuenta_inicial, 0.00) AS saldo_cuenta_inicial,
        COALESCE(t_act.saldo_efectivo_inicial, 0.00) AS saldo_efectivo_inicial,
        COALESCE(t_act.saldo_cuenta_actual, a.saldo_cuenta_actual, 0.00) AS saldo_cuenta_actual,
        COALESCE(t_act.saldo_efectivo_actual, a.saldo_efectivo_actual, 0.00) AS saldo_efectivo_actual,
        t_act.id_empleado AS id_empleado_turno,
        (emp.nombres || ' ' || emp.apellidos)::VARCHAR AS empleado_turno_nombre,
        
        -- Sugerencias de saldos (arrastre del último turno cerrado o actual)
        COALESCE(t_ult.saldo_cuenta_final, a.saldo_cuenta_actual, 0.00) AS sugiere_saldo_cuenta,
        COALESCE(t_ult.saldo_efectivo_final, a.saldo_efectivo_actual, 0.00) AS sugiere_saldo_efectivo
    FROM asignacion_agentes_sucursales aas
    JOIN agentes_bancarios a ON aas.id_agente = a.id_agente AND a.activo = TRUE
    JOIN bancos b ON a.id_banco = b.id_banco
    
    -- Turno actualmente abierto
    LEFT JOIN LATERAL (
        SELECT ta.*
        FROM turnos_agente ta
        WHERE ta.id_agente = a.id_agente 
          AND ta.estado = 'ABIERTA'
        ORDER BY ta.fecha_apertura DESC
        LIMIT 1
    ) t_act ON TRUE
    LEFT JOIN empleados emp ON t_act.id_empleado = emp.id_empleado

    -- Último turno cerrado para sugerir saldos
    LEFT JOIN LATERAL (
        SELECT tu.saldo_cuenta_final, tu.saldo_efectivo_final
        FROM turnos_agente tu
        WHERE tu.id_agente = a.id_agente 
          AND tu.estado = 'CERRADA'
        ORDER BY tu.fecha_cierre DESC NULLS LAST, tu.fecha_apertura DESC
        LIMIT 1
    ) t_ult ON TRUE

    WHERE aas.id_sucursal = v_sucursal
      AND aas.estado = 'ACTIVO'
      AND a.id_empresa = v_empresa
    ORDER BY a.nombre_agente ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 4. Permisos (GRANTs) y Recarga de Esquema PostgREST
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION sp_listar_agentes_bancarios(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_guardar_agente_bancario(UUID, BIGINT, VARCHAR, BIGINT, BIGINT, VARCHAR, BOOLEAN, BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_agentes_sucursal_turno(UUID) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
