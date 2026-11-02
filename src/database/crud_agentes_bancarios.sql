-- ============================================================================
-- crud_agentes_bancarios.sql
-- Módulo: Agentes Bancarios (Administración, Turnos, Operaciones y Asignaciones)
-- Códigos de Módulo: MOD-10, MOD-11
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_listar_agentes_bancarios (Fuente: actualizar_fn_agentes_bancarios_logo.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_agentes_bancarios
-- Lista los agentes bancarios saltando RLS mediante validación de token
-- ============================================================================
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
    banco_logo_url TEXT,
    numero_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
BEGIN
    -- Validar sesión y contexto corporativo activo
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
        b.logo_url AS banco_logo_url,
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

GRANT EXECUTE ON FUNCTION sp_listar_agentes_bancarios(UUID) TO anon, authenticated;

-- ============================================================================
-- sp_guardar_agente_bancario (Fuente: fase_agentes_bancarios_multitenant.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_listar_agentes_sucursal_turno (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 2) sp_listar_agentes_sucursal_turno
-- Lista los agentes bancarios asignados a la sucursal activa de la sesión,
-- adjuntando su estado de turno (ABIERTA / SIN_TURNO) y saldos en tiempo real.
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
    v_rol VARCHAR;
BEGIN
    -- Validar sesión y sucursal
    SELECT f.id_empleado, f.id_sucursal, f.rol 
    INTO v_empleado, v_sucursal, v_rol 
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
        a.cci_cuenta::VARCHAR,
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
    ORDER BY a.nombre_agente ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_agentes_sucursal_turno(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_agentes_sucursal_turno(UUID) TO anon;

-- ============================================================================
-- sp_aperturar_turno_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 3) sp_aperturar_turno_agente
-- Abre un nuevo turno para el agente bancario registrando saldos iniciales
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_aperturar_turno_agente(
    p_token UUID,
    p_id_agente BIGINT,
    p_saldo_cuenta_inicial NUMERIC(12,2),
    p_saldo_efectivo_inicial NUMERIC(12,2)
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_turno_abierto BIGINT;
    v_id_turno BIGINT;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT a.id_empresa INTO v_empresa FROM agentes_bancarios a WHERE a.id_agente = p_id_agente;

    -- Validar que el agente no tenga ya un turno abierto
    SELECT id_turno_agente INTO v_turno_abierto
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    LIMIT 1;

    IF FOUND THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'El agente bancario ya tiene un turno abierto actualmente (ID: ' || v_turno_abierto || ').'
        );
    END IF;

    -- Insertar turno
    INSERT INTO turnos_agente (
        id_agente,
        id_empleado,
        fecha_apertura,
        saldo_cuenta_inicial,
        saldo_efectivo_inicial,
        saldo_cuenta_actual,
        saldo_efectivo_actual,
        estado,
        created_by
    ) VALUES (
        p_id_agente,
        v_empleado,
        now(),
        p_saldo_cuenta_inicial,
        p_saldo_efectivo_inicial,
        p_saldo_cuenta_inicial,
        p_saldo_efectivo_inicial,
        'ABIERTA',
        v_empleado
    ) RETURNING id_turno_agente INTO v_id_turno;

    -- Sincronizar los saldos permanentes del agente
    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = p_saldo_cuenta_inicial,
        saldo_efectivo_actual = p_saldo_efectivo_inicial,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = p_id_agente;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Turno de agente aperturado correctamente.',
        'id_turno_agente', v_id_turno,
        'saldo_cuenta_actual', p_saldo_cuenta_inicial,
        'saldo_efectivo_actual', p_saldo_efectivo_inicial
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_aperturar_turno_agente(UUID, BIGINT, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_aperturar_turno_agente(UUID, BIGINT, NUMERIC, NUMERIC) TO anon;

-- ============================================================================
-- sp_cerrar_turno_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 4) sp_cerrar_turno_agente
-- Realiza el arqueo final y cierre del turno del agente bancario
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_cerrar_turno_agente(
    p_token UUID,
    p_id_turno_agente BIGINT,
    p_saldo_cuenta_final NUMERIC(12,2),
    p_saldo_efectivo_final NUMERIC(12,2),
    p_observaciones VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_id_agente BIGINT;
    v_estado VARCHAR;
    v_cuenta_esperada NUMERIC(12,2);
    v_efectivo_esperado NUMERIC(12,2);
    v_dif_cuenta NUMERIC(12,2);
    v_dif_efectivo NUMERIC(12,2);
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- Obtener turno
    SELECT 
        id_agente, estado::VARCHAR, saldo_cuenta_actual, saldo_efectivo_actual
    INTO 
        v_id_agente, v_estado, v_cuenta_esperada, v_efectivo_esperado
    FROM turnos_agente
    WHERE id_turno_agente = p_id_turno_agente;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Turno no encontrado.');
    END IF;

    IF v_estado != 'ABIERTA' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El turno no se encuentra abierto.');
    END IF;

    -- Calcular diferencias
    v_dif_cuenta := p_saldo_cuenta_final - v_cuenta_esperada;
    v_dif_efectivo := p_saldo_efectivo_final - v_efectivo_esperado;

    -- Cerrar turno
    UPDATE turnos_agente
    SET saldo_cuenta_final = p_saldo_cuenta_final,
        saldo_efectivo_final = p_saldo_efectivo_final,
        fecha_cierre = now(),
        estado = 'CERRADA',
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_turno_agente = p_id_turno_agente;

    -- Sincronizar saldos finales en el agente
    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = p_saldo_cuenta_final,
        saldo_efectivo_actual = p_saldo_efectivo_final,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = v_id_agente;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Turno cerrado exitosamente.',
        'id_turno_agente', p_id_turno_agente,
        'cuenta_esperada', v_cuenta_esperada,
        'cuenta_contada', p_saldo_cuenta_final,
        'diferencia_cuenta', v_dif_cuenta,
        'efectivo_esperado', v_efectivo_esperado,
        'efectivo_contado', p_saldo_efectivo_final,
        'diferencia_efectivo', v_dif_efectivo
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_cerrar_turno_agente(UUID, BIGINT, NUMERIC, NUMERIC, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_cerrar_turno_agente(UUID, BIGINT, NUMERIC, NUMERIC, VARCHAR) TO anon;

-- ============================================================================
-- sp_listar_tipos_transaccion_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 5) sp_listar_tipos_transaccion_agente
-- Lista los tipos de transacción aplicables a cuentas de agentes (AGENTE y AMBOS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_tipos_transaccion_agente(p_token UUID)
RETURNS TABLE (
    id_tipo_transaccion BIGINT,
    nombre VARCHAR,
    modulo_aplica VARCHAR,
    naturaleza VARCHAR,
    impacto_saldo VARCHAR,
    modo_cuenta VARCHAR,
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        t.id_tipo_transaccion,
        t.nombre,
        t.modulo_aplica::VARCHAR,
        t.naturaleza::VARCHAR,
        t.impacto_saldo::VARCHAR,
        t.modo_cuenta::VARCHAR,
        t.activo
    FROM tipos_transaccion t
    WHERE t.activo = TRUE
      AND t.modo_cuenta IN ('AGENTE', 'AMBOS')
    ORDER BY t.nombre ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_agente(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_tipos_transaccion_agente(UUID) TO anon;

-- ============================================================================
-- sp_registrar_movimiento_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 6) sp_registrar_movimiento_agente
-- Registra una operación sobre el agente con doble impacto en Cuenta y Efectivo
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_agente(
    p_token UUID,
    p_id_agente BIGINT,
    p_id_tipo_transaccion BIGINT,
    p_monto NUMERIC(12,2),
    p_nro_operacion VARCHAR DEFAULT NULL,
    p_observacion VARCHAR DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_id_turno BIGINT;
    v_nombre_tipo VARCHAR;
    v_naturaleza_tipo VARCHAR;
    v_impacto_saldo VARCHAR;
    v_naturaleza naturaleza_movimiento;

    v_cuenta_ing NUMERIC(12,2) := 0.00;
    v_cuenta_sal NUMERIC(12,2) := 0.00;
    v_efectivo_ing NUMERIC(12,2) := 0.00;
    v_efectivo_sal NUMERIC(12,2) := 0.00;

    v_nuevo_saldo_cuenta NUMERIC(12,2);
    v_nuevo_saldo_efectivo NUMERIC(12,2);
    v_id_transaccion BIGINT;
    v_agente_nombre VARCHAR;
    v_banco_nombre VARCHAR;
    v_numero_cuenta VARCHAR;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto debe ser un valor numérico positivo mayor a cero.');
    END IF;

    -- 2. Validar agente y obtener empresa
    SELECT a.id_empresa, a.nombre_agente, b.nombre, a.numero_cuenta
    INTO v_empresa, v_agente_nombre, v_banco_nombre, v_numero_cuenta
    FROM agentes_bancarios a
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE a.id_agente = p_id_agente;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Agente bancario no encontrado.');
    END IF;

    -- 3. Validar que exista turno abierto
    SELECT id_turno_agente, saldo_cuenta_actual, saldo_efectivo_actual
    INTO v_id_turno, v_nuevo_saldo_cuenta, v_nuevo_saldo_efectivo
    FROM turnos_agente
    WHERE id_agente = p_id_agente AND estado = 'ABIERTA'
    ORDER BY fecha_apertura DESC
    LIMIT 1;

    IF v_id_turno IS NULL THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'El agente seleccionado no tiene un turno abierto actualmente. Debe aperturar el turno antes de registrar movimientos.'
        );
    END IF;

    -- 4. Validar anti-duplicados de Nro. de Operación si se suministra
    IF p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN
        IF EXISTS (
            SELECT 1 FROM transacciones_agente
            WHERE id_agente = p_id_agente
              AND TRIM(nro_operacion) = TRIM(p_nro_operacion)
              AND estado = 'ACTIVO'
        ) THEN
            RETURN json_build_object(
                'exito', false,
                'mensaje', 'El número de operación "' || TRIM(p_nro_operacion) || '" ya fue registrado previamente para este agente.'
            );
        END IF;
    END IF;

    -- 5. Obtener características del tipo de transacción
    SELECT nombre, naturaleza::VARCHAR, impacto_saldo::VARCHAR
    INTO v_nombre_tipo, v_naturaleza_tipo, v_impacto_saldo
    FROM tipos_transaccion
    WHERE id_tipo_transaccion = p_id_tipo_transaccion;

    -- 6. Calcular Doble Impacto:
    -- Regla acordada:
    -- A) Depósitos y Pagos de Servicios: Ingresa efectivo al cajero (+Efectivo) y se debita cuenta POS (-Cuenta)
    -- B) Retiros: Abona a la cuenta POS (+Cuenta) y se entrega efectivo al cliente (-Efectivo)
    -- C) Ajustes/Comisiones: Según impacto_saldo de tipos_transaccion
    IF v_nombre_tipo ILIKE '%DEPOSITO%' OR v_nombre_tipo ILIKE '%PAGO%' OR v_nombre_tipo ILIKE '%RECARGA%' THEN
        v_efectivo_ing := p_monto;
        v_cuenta_sal := p_monto;
        v_naturaleza := 'EGRESO'; -- Para la cuenta bancaria
    ELSIF v_nombre_tipo ILIKE '%RETIRO%' THEN
        v_cuenta_ing := p_monto;
        v_efectivo_sal := p_monto;
        v_naturaleza := 'INGRESO'; -- Para la cuenta bancaria
    ELSIF v_impacto_saldo = 'CUENTA' THEN
        IF v_naturaleza_tipo = 'INGRESO' THEN
            v_cuenta_ing := p_monto;
            v_naturaleza := 'INGRESO';
        ELSE
            v_cuenta_sal := p_monto;
            v_naturaleza := 'EGRESO';
        END IF;
    ELSIF v_impacto_saldo = 'EFECTIVO' THEN
        IF v_naturaleza_tipo = 'INGRESO' THEN
            v_efectivo_ing := p_monto;
            v_naturaleza := 'INGRESO';
        ELSE
            v_efectivo_sal := p_monto;
            v_naturaleza := 'EGRESO';
        END IF;
    ELSE
        -- Fallback estándar
        IF v_naturaleza_tipo = 'INGRESO' THEN
            v_cuenta_ing := p_monto;
            v_naturaleza := 'INGRESO';
        ELSE
            v_cuenta_sal := p_monto;
            v_naturaleza := 'EGRESO';
        END IF;
    END IF;

    -- 7. Registrar transacción
    INSERT INTO transacciones_agente (
        id_turno_agente,
        id_agente,
        id_tipo_transaccion,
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
        v_id_turno,
        p_id_agente,
        p_id_tipo_transaccion,
        now(),
        v_numero_cuenta,
        NULLIF(TRIM(p_nro_operacion), ''),
        v_naturaleza,
        v_cuenta_ing,
        v_cuenta_sal,
        v_cuenta_ing,
        v_cuenta_sal,
        v_efectivo_ing,
        v_efectivo_sal,
        NULLIF(TRIM(p_observacion), ''),
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion;

    -- 8. Actualizar saldos en tiempo real en turnos_agente
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual + v_cuenta_ing - v_cuenta_sal,
        saldo_efectivo_actual = saldo_efectivo_actual + v_efectivo_ing - v_efectivo_sal,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_turno_agente = v_id_turno
    RETURNING saldo_cuenta_actual, saldo_efectivo_actual 
    INTO v_nuevo_saldo_cuenta, v_nuevo_saldo_efectivo;

    -- 9. Actualizar saldos permanentes en agentes_bancarios
    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual + v_cuenta_ing - v_cuenta_sal,
        saldo_efectivo_actual = saldo_efectivo_actual + v_efectivo_ing - v_efectivo_sal,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = p_id_agente;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Movimiento registrado exitosamente.',
        'id_transaccion_agente', v_id_transaccion,
        'id_turno_agente', v_id_turno,
        'id_agente', p_id_agente,
        'nombre_agente', v_agente_nombre,
        'banco_nombre', v_banco_nombre,
        'numero_cuenta', v_numero_cuenta,
        'tipo_transaccion', v_nombre_tipo,
        'nro_operacion', p_nro_operacion,
        'monto', p_monto,
        'monto_cuenta_ing', v_cuenta_ing,
        'monto_cuenta_sal', v_cuenta_sal,
        'monto_efectivo_ing', v_efectivo_ing,
        'monto_efectivo_sal', v_efectivo_sal,
        'saldo_cuenta_actual', v_nuevo_saldo_cuenta,
        'saldo_efectivo_actual', v_nuevo_saldo_efectivo,
        'fecha_tran', to_char(now(), 'YYYY-MM-DD HH24:MI:SS')
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_agente(UUID, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_agente(UUID, BIGINT, BIGINT, NUMERIC, VARCHAR, VARCHAR) TO anon;

-- ============================================================================
-- sp_listar_movimientos_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 7) sp_listar_movimientos_agente
-- Lista las transacciones detalladas de un agente filtradas por fecha o turno
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_listar_movimientos_agente(
    p_token UUID,
    p_id_agente BIGINT,
    p_fecha DATE DEFAULT NULL,
    p_id_turno BIGINT DEFAULT NULL
) RETURNS TABLE (
    id_transaccion_agente BIGINT,
    id_turno_agente BIGINT,
    fecha_tran TIMESTAMP,
    id_tipo_transaccion BIGINT,
    tipo_transaccion_nombre VARCHAR,
    naturaleza VARCHAR,
    nro_operacion VARCHAR,
    monto_cuenta_ing NUMERIC(12,2),
    monto_cuenta_sal NUMERIC(12,2),
    monto_efectivo_ing NUMERIC(12,2),
    monto_efectivo_sal NUMERIC(12,2),
    observacion VARCHAR,
    estado VARCHAR,
    created_by BIGINT,
    empleado_nombre VARCHAR
) AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        ta.id_transaccion_agente,
        ta.id_turno_agente,
        ta.fecha_tran,
        ta.id_tipo_transaccion,
        tt.nombre AS tipo_transaccion_nombre,
        ta.naturaleza::VARCHAR,
        ta.nro_operacion,
        -- Cuenta POS Ingreso
        (CASE 
            WHEN tt.nombre ILIKE '%RETIRO%' THEN COALESCE(ta.monto_ing, ta.monto_sal, 0.00)
            WHEN tt.nombre ILIKE '%DEPOSITO%' OR tt.nombre ILIKE '%PAGO%' OR tt.nombre ILIKE '%RECARGA%' THEN 0.00
            WHEN COALESCE(ta.impacto_saldo::VARCHAR, tt.impacto_saldo::VARCHAR, 'EFECTIVO') = 'CUENTA' THEN COALESCE(ta.monto_ing, 0.00)
            ELSE 0.00
        END)::NUMERIC(12,2) AS monto_cuenta_ing,
        -- Cuenta POS Salida
        (CASE 
            WHEN tt.nombre ILIKE '%DEPOSITO%' OR tt.nombre ILIKE '%PAGO%' OR tt.nombre ILIKE '%RECARGA%' THEN COALESCE(ta.monto_sal, ta.monto_ing, 0.00)
            WHEN tt.nombre ILIKE '%RETIRO%' THEN 0.00
            WHEN COALESCE(ta.impacto_saldo::VARCHAR, tt.impacto_saldo::VARCHAR, 'EFECTIVO') = 'CUENTA' THEN COALESCE(ta.monto_sal, 0.00)
            ELSE 0.00
        END)::NUMERIC(12,2) AS monto_cuenta_sal,
        -- Efectivo Cajón Ingreso
        (CASE 
            WHEN tt.nombre ILIKE '%DEPOSITO%' OR tt.nombre ILIKE '%PAGO%' OR tt.nombre ILIKE '%RECARGA%' THEN COALESCE(ta.monto_sal, ta.monto_ing, 0.00)
            WHEN tt.nombre ILIKE '%RETIRO%' THEN 0.00
            WHEN COALESCE(ta.impacto_saldo::VARCHAR, tt.impacto_saldo::VARCHAR, 'EFECTIVO') = 'EFECTIVO' THEN COALESCE(ta.monto_ing, 0.00)
            ELSE 0.00
        END)::NUMERIC(12,2) AS monto_efectivo_ing,
        -- Efectivo Cajón Salida
        (CASE 
            WHEN tt.nombre ILIKE '%RETIRO%' THEN COALESCE(ta.monto_ing, ta.monto_sal, 0.00)
            WHEN tt.nombre ILIKE '%DEPOSITO%' OR tt.nombre ILIKE '%PAGO%' OR tt.nombre ILIKE '%RECARGA%' THEN 0.00
            WHEN COALESCE(ta.impacto_saldo::VARCHAR, tt.impacto_saldo::VARCHAR, 'EFECTIVO') = 'EFECTIVO' THEN COALESCE(ta.monto_sal, 0.00)
            ELSE 0.00
        END)::NUMERIC(12,2) AS monto_efectivo_sal,
        ta.observacion,
        ta.estado::VARCHAR,
        ta.created_by,
        (e.nombres || ' ' || e.apellidos)::VARCHAR AS empleado_nombre
    FROM transacciones_agente ta
    JOIN tipos_transaccion tt ON ta.id_tipo_transaccion = tt.id_tipo_transaccion
    LEFT JOIN empleados e ON ta.created_by = e.id_empleado
    WHERE ta.id_agente = p_id_agente
      AND ta.id_empresa = v_empresa
      AND (
          p_id_turno IS NOT NULL AND ta.id_turno_agente = p_id_turno
          OR (p_id_turno IS NULL AND (p_fecha IS NULL OR (ta.fecha_tran AT TIME ZONE 'America/Lima')::DATE = p_fecha))
      )
    ORDER BY ta.fecha_tran DESC, ta.id_transaccion_agente DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION sp_listar_movimientos_agente(UUID, BIGINT, DATE, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_listar_movimientos_agente(UUID, BIGINT, DATE, BIGINT) TO anon;

-- ============================================================================
-- sp_anular_movimiento_agente (Fuente: sp_operaciones_cuentas_agente.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 8) sp_anular_movimiento_agente
-- Anula una transacción activa por Supervisor o Administrador y revierte saldos
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_anular_movimiento_agente(
    p_token UUID,
    p_id_transaccion_agente BIGINT,
    p_motivo VARCHAR
) RETURNS JSON AS $$
DECLARE
    v_empleado BIGINT;
    v_rol VARCHAR;
    v_transaccion RECORD;
BEGIN
    -- Validar token y rol
    SELECT f.id_empleado, f.rol INTO v_empleado, v_rol FROM fn_validar_token(p_token) f;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'Permiso denegado. Solo Supervisores o Administradores pueden anular transacciones de agente.'
        );
    END IF;

    IF p_motivo IS NULL OR TRIM(p_motivo) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El motivo de anulación es obligatorio.');
    END IF;

    -- Obtener la transacción
    SELECT * INTO v_transaccion
    FROM transacciones_agente
    WHERE id_transaccion_agente = p_id_transaccion_agente;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Transacción no encontrada.');
    END IF;

    IF v_transaccion.estado = 'ANULADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Esta transacción ya fue anulada previamente.');
    END IF;

    -- Validar que el turno en el que se originó la transacción siga ABIERTO
    IF EXISTS (
        SELECT 1 FROM turnos_agente 
        WHERE id_turno_agente = v_transaccion.id_turno_agente AND estado = 'CERRADA'
    ) THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'No se puede anular un movimiento de un turno que ya fue cerrado. Para corregir saldos, registre un movimiento de ajuste en el turno activo actual.'
        );
    END IF;

    -- Revertir saldos en turnos_agente
    UPDATE turnos_agente
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_transaccion.monto_cuenta_ing + v_transaccion.monto_cuenta_sal,
        saldo_efectivo_actual = saldo_efectivo_actual - v_transaccion.monto_efectivo_ing + v_transaccion.monto_efectivo_sal,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_turno_agente = v_transaccion.id_turno_agente;

    -- Revertir saldos permanentes en agentes_bancarios
    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual - v_transaccion.monto_cuenta_ing + v_transaccion.monto_cuenta_sal,
        saldo_efectivo_actual = saldo_efectivo_actual - v_transaccion.monto_efectivo_ing + v_transaccion.monto_efectivo_sal,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = v_transaccion.id_agente;

    -- Marcar transacción como ANULADA con auditoría
    UPDATE transacciones_agente
    SET estado = 'ANULADO',
        observacion = CASE 
            WHEN observacion IS NULL OR observacion = '' THEN '[ANULADO: ' || TRIM(p_motivo) || ']'
            ELSE observacion || ' [ANULADO: ' || TRIM(p_motivo) || ']'
        END,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_transaccion_agente = p_id_transaccion_agente;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Movimiento anulado correctamente y saldos revertidos.',
        'id_transaccion_agente', p_id_transaccion_agente
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_movimiento_agente(UUID, BIGINT, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION sp_anular_movimiento_agente(UUID, BIGINT, VARCHAR) TO anon;

-- ============================================================================
-- fn_obtener_ultimo_saldo_agente (Fuente: funciones_remesas.sql)
-- ============================================================================
-- Función para obtener el último saldo del Agente Bancario
CREATE OR REPLACE FUNCTION fn_obtener_ultimo_saldo_agente(p_token UUID, p_id_agente BIGINT)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_empleado_auth BIGINT;
    v_sucursal_auth BIGINT;
    v_saldo NUMERIC(12,2);
BEGIN
    -- Validar token
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado_auth, v_sucursal_auth FROM fn_validar_token(p_token) f;

    -- Buscamos el saldo final del turno más reciente de este agente
    SELECT saldo_final INTO v_saldo
    FROM turnos_agente
    WHERE id_agente = p_id_agente
    ORDER BY fecha_apertura DESC
    LIMIT 1;

    -- Si es la primera vez que se abre (no hay turno previo), COALESCE retorna 0.00
    RETURN COALESCE(v_saldo, 0.00);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_listar_asignaciones_agentes_sucursal (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_listar_asignaciones_agentes_sucursal
-- Lista los agentes asignados a una sucursal específica
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_asignaciones_agentes_sucursal(
    p_token UUID,
    v_sucursal bigint
)
RETURNS TABLE (
    id_asignacion_agente bigint,
    id_agente bigint,
    nombre_agente VARCHAR,
    id_banco bigint,
    banco_nombre VARCHAR,
    numero_cuenta VARCHAR,
    estado VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
BEGIN
    -- Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY
    SELECT 
        aas.id_asignacion_agente,
        a.id_agente,
        a.nombre_agente,
        b.id_banco,
        b.nombre AS banco_nombre,
        a.numero_cuenta,
        aas.estado::VARCHAR
    FROM asignacion_agentes_sucursales aas
    JOIN agentes_bancarios a ON aas.id_agente = a.id_agente
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE aas.id_sucursal = v_sucursal
      AND aas.estado = 'ACTIVO';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_asignaciones_agentes_sucursal (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_guardar_asignaciones_agentes_sucursal
-- Asigna múltiples agentes a una sucursal (sincronización completa)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_guardar_asignaciones_agentes_sucursal(
    p_token UUID,
    v_sucursal bigint,
    p_agentes JSON -- Arreglo de objetos con al menos "id_agente"
)
RETURNS JSON AS $$
DECLARE
    v_empleado bigint;
    v_agente JSON;
    v_id_agente bigint;
    v_ids_enviados bigint[] := '{}';
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    -- 2. Recorrer el JSON y guardar o actualizar
    IF p_agentes IS NOT NULL AND json_array_length(p_agentes) > 0 THEN
        FOR v_agente IN SELECT * FROM json_array_elements(p_agentes)
        LOOP
            v_id_agente := (v_agente->>'id_agente')::bigint;
            v_ids_enviados := array_append(v_ids_enviados, v_id_agente);
            
            -- Desactivar de cualquier otra sucursal para mantener exclusividad
            UPDATE asignacion_agentes_sucursales
            SET estado = 'INACTIVO', updated_by = v_empleado
            WHERE id_agente = v_id_agente AND id_sucursal != v_sucursal AND estado = 'ACTIVO';
            
            IF EXISTS (SELECT 1 FROM asignacion_agentes_sucursales WHERE id_agente = v_id_agente AND id_sucursal = v_sucursal) THEN
                UPDATE asignacion_agentes_sucursales
                SET estado = 'ACTIVO', updated_by = v_empleado
                WHERE id_agente = v_id_agente AND id_sucursal = v_sucursal;
            ELSE
                INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by, updated_by)
                VALUES (v_id_agente, v_sucursal, 'ACTIVO', v_empleado, v_empleado);
            END IF;
        END LOOP;
    END IF;

    -- 3. Desactivar los que no vinieron en la lista
    IF array_length(v_ids_enviados, 1) > 0 THEN
        UPDATE asignacion_agentes_sucursales
        SET estado = 'INACTIVO', updated_by = v_empleado
        WHERE id_sucursal = v_sucursal
          AND id_agente != ALL(v_ids_enviados);
    ELSE
        -- Si el arreglo viene vacío, se desactivan todos los de esa sucursal
        UPDATE asignacion_agentes_sucursales
        SET estado = 'INACTIVO', updated_by = v_empleado
        WHERE id_sucursal = v_sucursal;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Asignaciones guardadas correctamente');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
