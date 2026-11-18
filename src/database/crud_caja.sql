-- ============================================================================
-- crud_caja.sql
-- Módulo: Control de Caja (Apertura, Movimientos, Arqueo y Cierre Diario)
-- Códigos de Módulo: MOD-06, MOD-07, MOD-08
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_aperturar_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Stored Procedure: Aperturar Caja (Turno)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_aperturar_caja(
    p_token UUID,
    p_saldo_inicial_efectivo NUMERIC(12,2),
    p_diferencia NUMERIC(12,2),
    p_detalles JSONB, -- Ejemplo: [{"denominacion": 200, "cantidad": 1, "subtotal": 200}, ...]
    p_codigo_supervisor VARCHAR DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_id_caja BIGINT;
    v_id_arqueo BIGINT;
    v_estado_caja VARCHAR;
    v_fecha_caja TIMESTAMP WITH TIME ZONE;
    v_detalle JSONB;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    -- 2. Validar que no exista ya una caja abierta en esta sucursal específica
    SELECT estado, fecha_apertura INTO v_estado_caja, v_fecha_caja 
    FROM cajas 
    WHERE id_sucursal = v_sucursal
      AND id_empresa = v_empresa
      AND estado = 'ABIERTA' 
    ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC
    LIMIT 1;

    IF FOUND THEN
        IF v_fecha_caja::date < CURRENT_DATE THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Existe una caja abierta pendiente de cierre de una fecha anterior en esta sucursal. Debe realizar el cierre antes de aperturar un nuevo turno.');
        ELSE
            RETURN json_build_object('exito', false, 'mensaje', 'Ya existe una caja abierta en esta sucursal hoy.');
        END IF;
    END IF;

    -- 2.1 Validar regla de 1 sola apertura/cierre por día en la sucursal (RN-CAJA-13)
    SELECT estado, fecha_apertura INTO v_estado_caja, v_fecha_caja
    FROM cajas
    WHERE id_sucursal = v_sucursal
      AND id_empresa = v_empresa
      AND estado = 'CERRADA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY fecha_cierre DESC NULLS LAST, fecha_apertura DESC
    LIMIT 1;

    IF FOUND THEN
        RETURN json_build_object(
            'exito', false,
            'mensaje', 'La caja de esta sucursal ya fue cerrada el día de hoy. Solo se permite una apertura y cierre por día.'
        );
    END IF;

    -- 2.5 Validar Código de Supervisor si hay descuadre
    IF p_diferencia != 0 THEN
        IF p_codigo_supervisor IS NULL OR TRIM(p_codigo_supervisor) = '' THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Código de supervisor obligatorio para aperturar con descuadre.');
        END IF;

        -- Validar y consumir vía sistema de autorizaciones
        BEGIN
            DECLARE
                v_res_pin JSON;
            BEGIN
                v_res_pin := fn_validar_y_consumir_pin(
                    p_token,
                    p_codigo_supervisor,
                    'APERTURA_CAJA',
                    NULL,
                    'Descuadre de apertura S/ ' || p_diferencia
                );

                IF (v_res_pin->>'exito')::BOOLEAN != true THEN
                    RETURN v_res_pin;
                END IF;
            END;
        EXCEPTION WHEN undefined_function THEN
            -- Fallback de contingencia si la función aún no se compila en el motor
            IF p_codigo_supervisor != '1234' THEN
                RETURN json_build_object('exito', false, 'mensaje', 'Código de supervisor inválido o no reconocido.');
            END IF;
        END;
    END IF;

    -- 3. Crear la Caja (Turno)
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by)
    VALUES (v_empresa, v_sucursal, v_empleado, p_saldo_inicial_efectivo, 0.00, 'ABIERTA', v_empleado)
    RETURNING id_caja INTO v_id_caja;

    -- 4. Registrar la Cabecera del Arqueo (usando APERTURA_TURNO)
    INSERT INTO arqueo_caja (id_caja, tipo, moneda, monto_fisico_contado, diferencia, created_by)
    VALUES (v_id_caja, 'APERTURA_TURNO', 'PEN', p_saldo_inicial_efectivo, p_diferencia, v_empleado)
    RETURNING id_arqueo INTO v_id_arqueo;

    -- 5. Registrar el Detalle del Arqueo (Billetes y Monedas)
    IF p_detalles IS NOT NULL AND jsonb_array_length(p_detalles) > 0 THEN
        FOR v_detalle IN SELECT * FROM jsonb_array_elements(p_detalles)
        LOOP
            IF (v_detalle->>'cantidad')::INTEGER > 0 THEN
                INSERT INTO detalle_arqueo (id_arqueo, denominacion, cantidad, subtotal, created_by)
                VALUES (
                    v_id_arqueo, 
                    (v_detalle->>'denominacion')::NUMERIC(12,2), 
                    (v_detalle->>'cantidad')::INTEGER, 
                    (v_detalle->>'subtotal')::NUMERIC(12,2),
                    v_empleado
                );
            END IF;
        END LOOP;
    END IF;

    RETURN json_build_object('exito', true, 'mensaje', 'Caja aperturada exitosamente en esta sucursal.', 'id_caja', v_id_caja);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_aperturar_caja(UUID, NUMERIC, NUMERIC, JSONB, VARCHAR, BIGINT) TO anon, authenticated;

-- ============================================================================
-- fn_obtener_ultimo_saldo_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para obtener el saldo anterior de la Caja en la sucursal activa
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_obtener_ultimo_saldo_caja(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS NUMERIC(12,2) AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_saldo NUMERIC(12,2);
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    -- Traemos el saldo_final_efectivo de la última caja cerrada por este empleado en esta sucursal
    SELECT saldo_final_efectivo INTO v_saldo
    FROM cajas
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal AND estado = 'CERRADA'
    ORDER BY fecha_cierre DESC
    LIMIT 1;

    RETURN COALESCE(v_saldo, 0.00);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_obtener_ultimo_saldo_caja(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- Asegurar columna 'id_caja' en vouchers y permitir id_remesa nulo para cierres de caja
-- ============================================================================
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'vouchers' AND column_name = 'id_caja'
    ) THEN
        ALTER TABLE vouchers ADD COLUMN id_caja BIGINT REFERENCES cajas(id_caja);
    END IF;

    -- Permitir que id_remesa sea NULL cuando el voucher pertenece a un cierre de caja (id_caja)
    ALTER TABLE vouchers ALTER COLUMN id_remesa DROP NOT NULL;
END $$;

-- ============================================================================
-- sp_obtener_resumen_caja_activa
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_resumen_caja_activa(UUID, BIGINT, BIGINT);
DROP FUNCTION IF EXISTS sp_obtener_resumen_caja_activa(UUID, BIGINT, BIGINT, DATE);

CREATE OR REPLACE FUNCTION sp_obtener_resumen_caja_activa(
    p_token UUID,
    p_id_caja BIGINT DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_fecha DATE DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_empleado_objetivo BIGINT;
    v_caja cajas%ROWTYPE;
    v_nombre_cajero VARCHAR;
    v_nombre_sucursal VARCHAR;
    v_ingresos_movimientos NUMERIC(12,2) := 0;
    v_ingresos_remesas NUMERIC(12,2) := 0;
    v_ingresos NUMERIC(12,2) := 0;
    v_egresos NUMERIC(12,2) := 0;
    v_saldo_sistema NUMERIC(12,2) := 0;
    v_diferencia NUMERIC(12,2) := 0;
    v_tipo_diferencia VARCHAR := NULL;
    v_voucher_url VARCHAR := NULL;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    v_empleado_objetivo := v_empleado;

    IF p_id_caja IS NOT NULL THEN
        -- Si viene un id_caja específico (ej. auditoría por Admin/Supervisor o cierre de turno puntual)
        IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_caja = p_id_caja AND id_empresa = v_empresa 
            LIMIT 1;
        ELSE
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_caja = p_id_caja AND id_empleado = v_empleado AND id_empresa = v_empresa
            LIMIT 1;
        END IF;

        -- Si además se especificó una fecha distinta a la de esa caja, buscar la caja de ese mismo cajero en esa fecha
        IF v_caja.id_caja IS NOT NULL AND p_fecha IS NOT NULL AND v_caja.fecha_apertura::date != p_fecha THEN
            v_empleado_objetivo := v_caja.id_empleado;
            SELECT * INTO v_caja
            FROM cajas
            WHERE id_empleado = v_empleado_objetivo
              AND id_sucursal = v_sucursal
              AND id_empresa = v_empresa
              AND fecha_apertura::date = p_fecha
            ORDER BY (estado = 'ABIERTA') DESC, fecha_apertura DESC
            LIMIT 1;
        END IF;
    ELSIF p_fecha IS NOT NULL AND p_fecha != CURRENT_DATE THEN
        -- Consulta histórica por fecha específica
        IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_sucursal = v_sucursal 
              AND id_empresa = v_empresa 
              AND fecha_apertura::date = p_fecha
            ORDER BY (estado = 'ABIERTA') DESC, fecha_apertura DESC 
            LIMIT 1;
        ELSE
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_empleado = v_empleado 
              AND id_sucursal = v_sucursal 
              AND id_empresa = v_empresa 
              AND fecha_apertura::date = p_fecha
            ORDER BY (estado = 'ABIERTA') DESC, fecha_apertura DESC 
            LIMIT 1;
        END IF;
    ELSE
        -- 1. Buscar primero la caja ABIERTA del empleado en la sucursal activa
        SELECT * INTO v_caja 
        FROM cajas 
        WHERE id_empleado = v_empleado 
          AND id_sucursal = v_sucursal 
          AND id_empresa = v_empresa 
          AND estado = 'ABIERTA' 
        ORDER BY fecha_apertura DESC 
        LIMIT 1;

        -- Si es ADMIN o SUPERVISOR y no tiene caja propia abierta, buscar la caja ABIERTA de la sucursal
        IF (v_caja.id_caja IS NULL) AND (v_rol IN ('ADMIN', 'SUPERVISOR')) THEN
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_sucursal = v_sucursal 
              AND id_empresa = v_empresa 
              AND estado = 'ABIERTA' 
            ORDER BY fecha_apertura DESC 
            LIMIT 1;
        END IF;

        -- 2. Si no hay caja ABIERTA, buscar la última caja CERRADA de hoy / fecha consultada
        IF v_caja.id_caja IS NULL THEN
            IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
                SELECT * INTO v_caja 
                FROM cajas 
                WHERE id_sucursal = v_sucursal 
                  AND id_empresa = v_empresa 
                  AND fecha_apertura::date = COALESCE(p_fecha, CURRENT_DATE)
                ORDER BY fecha_apertura DESC 
                LIMIT 1;
            ELSE
                SELECT * INTO v_caja 
                FROM cajas 
                WHERE id_empleado = v_empleado 
                  AND id_sucursal = v_sucursal 
                  AND id_empresa = v_empresa 
                  AND fecha_apertura::date = COALESCE(p_fecha, CURRENT_DATE)
                ORDER BY fecha_apertura DESC 
                LIMIT 1;
            END IF;
        END IF;
    END IF;

    IF v_caja.id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No hay caja abierta ni cerrada en la fecha consultada para esta sucursal.');
    END IF;

    -- Obtener nombre del cajero titular y nombre de la sucursal
    SELECT (e.nombres || ' ' || e.apellidos) INTO v_nombre_cajero 
    FROM empleados e WHERE e.id_empleado = v_caja.id_empleado;

    SELECT s.nombre INTO v_nombre_sucursal 
    FROM sucursales s WHERE s.id_sucursal = v_caja.id_sucursal;

    -- Calcular ingresos y egresos de movimientos_caja (EFECTIVO)
    SELECT COALESCE(SUM(monto_ingreso), 0) INTO v_ingresos_movimientos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    -- Calcular ingresos por remesas recibidas en el día en la sucursal (RN-FIN-03: monto + comision + otros_gastos)
    SELECT COALESCE(SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)), 0)
    INTO v_ingresos_remesas
    FROM remesas r
    WHERE r.id_empresa = v_caja.id_empresa
      AND r.id_sucursal_origen = v_caja.id_sucursal
      AND r.fecha_creacion::date = v_caja.fecha_apertura::date
      AND r.estado != 'ANULADA';

    v_ingresos := v_ingresos_movimientos + v_ingresos_remesas;

    SELECT COALESCE(SUM(monto_salida), 0) INTO v_egresos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    v_saldo_sistema := v_caja.saldo_inicial_efectivo + v_ingresos - v_egresos;

    IF v_caja.estado = 'CERRADA' THEN
        v_diferencia := COALESCE(v_caja.saldo_final_efectivo, 0) - v_saldo_sistema;
        v_tipo_diferencia := CASE 
            WHEN v_diferencia = 0 THEN 'CUADRADO'
            WHEN v_diferencia > 0 THEN 'SOBRANTE'
            ELSE 'FALTANTE'
        END;
    END IF;

    SELECT v.imagen_url INTO v_voucher_url
    FROM vouchers v
    WHERE v.id_caja = v_caja.id_caja
      AND v.estado = 'ACTIVO'
    ORDER BY v.created_at DESC
    LIMIT 1;

    RETURN json_build_object(
        'exito', true,
        'id_caja', v_caja.id_caja,
        'id_sucursal', v_caja.id_sucursal,
        'nombre_sucursal', v_nombre_sucursal,
        'id_empleado', v_caja.id_empleado,
        'nombre_cajero', v_nombre_cajero,
        'es_mi_caja', (v_caja.id_empleado = v_empleado),
        'fecha_apertura', v_caja.fecha_apertura,
        'fecha_cierre', v_caja.fecha_cierre,
        'es_caja_hoy', (v_caja.fecha_apertura::date = CURRENT_DATE),
        'estado', v_caja.estado,
        'saldo_inicial', v_caja.saldo_inicial_efectivo,
        'ingresos_movimientos', v_ingresos_movimientos,
        'ingresos_remesas', v_ingresos_remesas,
        'ingresos', v_ingresos,
        'egresos', v_egresos,
        'saldo_sistema', v_saldo_sistema,
        'saldo_actual', v_saldo_sistema,
        'saldo_final', v_caja.saldo_final_efectivo,
        'diferencia', v_diferencia,
        'tipo_diferencia', v_tipo_diferencia,
        'voucher_url', v_voucher_url
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_resumen_caja_activa(UUID, BIGINT, BIGINT, DATE) TO anon, authenticated;

-- ============================================================================
-- sp_registrar_movimiento_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_registrar_movimiento_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_registrar_movimiento_caja(
    p_token UUID,
    p_monto NUMERIC(12,2),
    p_id_concepto BIGINT,
    p_descripcion TEXT,
    p_responsable VARCHAR,
    p_id_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_id_caja BIGINT;
    v_fecha_apertura TIMESTAMP WITH TIME ZONE;
    v_naturaleza VARCHAR;
    v_monto_ingreso NUMERIC(12,2) := NULL;
    v_monto_salida NUMERIC(12,2) := NULL;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    SELECT id_caja, fecha_apertura INTO v_id_caja, v_fecha_apertura 
    FROM cajas 
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal AND estado = 'ABIERTA' 
    LIMIT 1;

    IF v_id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes aperturar la caja en esta sucursal primero.');
    END IF;

    -- Validar que la caja corresponda estrictamente a la fecha actual (RN-CAJA-10)
    IF v_fecha_apertura::date != CURRENT_DATE THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'No se permite registrar movimientos en una caja con fecha distinta al día de hoy. Debe realizar el cierre respectivo.'
        );
    END IF;

    -- Obtener la naturaleza del concepto
    SELECT naturaleza INTO v_naturaleza FROM conceptos WHERE id_concepto = p_id_concepto;
    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Concepto no válido.');
    END IF;

    IF v_naturaleza = 'INGRESO' THEN
        v_monto_ingreso := p_monto;
    ELSE
        v_monto_salida := p_monto;
    END IF;

    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by)
    VALUES (v_id_caja, p_id_concepto, 'EFECTIVO', v_monto_ingreso, v_monto_salida, p_descripcion, p_responsable, v_empleado);

    RETURN json_build_object('exito', true, 'mensaje', 'Movimiento registrado correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_movimiento_caja(UUID, NUMERIC, BIGINT, TEXT, VARCHAR, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_anular_movimiento_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_anular_movimiento_caja (Anulación Directa con Auditoría)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_anular_movimiento_caja(
    p_token UUID,
    p_id_movimiento BIGINT,
    p_motivo VARCHAR DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_mov RECORD;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.rol, e.id_empresa INTO v_rol, v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    SELECT m.*, c.id_sucursal as caja_sucursal, c.id_empresa as caja_empresa, c.id_empleado as caja_empleado, c.estado as caja_estado
    INTO v_mov 
    FROM movimientos_caja m
    JOIN cajas c ON c.id_caja = m.id_caja
    WHERE m.id_movimiento_caja = p_id_movimiento;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Movimiento no encontrado.');
    END IF;

    IF v_mov.caja_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento no pertenece a tu empresa.');
    END IF;

    -- Validar que no sea un traslado entre sucursales ni a agente
    IF v_mov.id_movimiento_vinculado IS NOT NULL THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'Este registro corresponde a un traslado entre sucursales. Utilice el procedimiento específico sp_anular_traslado_efectivo_sucursales.'
        );
    END IF;

    IF v_mov.id_transaccion_agente IS NOT NULL THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'Este registro corresponde a un traslado a agente bancario. Utilice el procedimiento específico sp_anular_traslado_efectivo_agente.'
        );
    END IF;

    -- Si no es ADMIN o SUPERVISOR, solo puede anular movimientos de su propia caja
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        IF v_mov.caja_empleado != v_empleado THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Solo puedes anular movimientos de tu propia caja.');
        END IF;
    END IF;

    IF DATE(v_mov.created_at) != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se pueden anular movimientos del día actual.');
    END IF;

    IF v_mov.estado = 'ANULADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este movimiento ya se encuentra anulado.');
    END IF;

    -- Si el movimiento corresponde a un traslado a cuenta de empresa/asociado
    IF v_mov.id_transaccion_cuenta IS NOT NULL THEN
        -- 1. Revertir saldo en cuentas_empresa (descontando el ingreso que se había acreditado)
        UPDATE cuentas_empresa ce
        SET saldo_actual = saldo_actual - COALESCE(v_mov.monto_salida, 0),
            updated_at = NOW(),
            updated_by = v_empleado
        FROM transacciones_cuenta_empresa tce
        WHERE tce.id_transaccion_cuenta = v_mov.id_transaccion_cuenta
          AND ce.id_cuenta_empresa = tce.id_cuenta_empresa;

        -- 2. Anular la transacción bancaria asociada
        UPDATE transacciones_cuenta_empresa
        SET estado = 'ANULADO',
            observacion = CASE 
                WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
                THEN SUBSTRING(COALESCE(observacion, '') || ' [ANULADO EN CADENA: ' || TRIM(p_motivo) || ']' FROM 1 FOR 100)
                ELSE SUBSTRING(COALESCE(observacion, '') || ' [ANULADO EN CADENA (TRASLADO CAJA)]' FROM 1 FOR 100)
            END,
            updated_by = v_empleado,
            updated_at = NOW()
        WHERE id_transaccion_cuenta = v_mov.id_transaccion_cuenta
          AND estado != 'ANULADO';
    END IF;

    -- Anulación directa cambiando el estado y registrando motivo de auditoría
    UPDATE movimientos_caja 
    SET estado = 'ANULADO',
        descripcion = CASE 
            WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
            THEN COALESCE(descripcion, '') || ' [ANULADO: ' || TRIM(p_motivo) || ']'
            ELSE descripcion
        END
    WHERE id_movimiento_caja = p_id_movimiento;

    RETURN json_build_object('exito', true, 'mensaje', 'Movimiento de caja anulado correctamente.');
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_movimiento_caja(UUID, BIGINT, VARCHAR) TO anon, authenticated;

-- ============================================================================
-- sp_anular_traslado_efectivo_sucursales (Traslado Sucursal a Sucursal)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_anular_traslado_efectivo_sucursales(
    p_token UUID,
    p_id_movimiento BIGINT,
    p_motivo VARCHAR DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_mov RECORD;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.rol, e.id_empresa INTO v_rol, v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT m.*, c.id_sucursal as caja_sucursal, c.id_empresa as caja_empresa, c.id_empleado as caja_empleado, c.estado as caja_estado
    INTO v_mov 
    FROM movimientos_caja m
    JOIN cajas c ON c.id_caja = m.id_caja
    WHERE m.id_movimiento_caja = p_id_movimiento;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Movimiento no encontrado.');
    END IF;

    IF v_mov.caja_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento no pertenece a tu empresa.');
    END IF;

    IF v_mov.id_movimiento_vinculado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento seleccionado no corresponde a un traslado entre sucursales.');
    END IF;

    -- Si no es ADMIN o SUPERVISOR, solo puede anular movimientos de su propia caja
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        IF v_mov.caja_empleado != v_empleado THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Solo puedes anular movimientos de tu propia caja.');
        END IF;
    END IF;

    IF DATE(v_mov.created_at) != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se pueden anular traslados del día actual.');
    END IF;

    IF v_mov.estado = 'ANULADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este traslado ya se encuentra anulado.');
    END IF;

    -- 1. Anular el movimiento actual
    UPDATE movimientos_caja 
    SET estado = 'ANULADO',
        descripcion = CASE 
            WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
            THEN COALESCE(descripcion, '') || ' [ANULADO (TRASLADO SUCURSAL): ' || TRIM(p_motivo) || ']'
            ELSE COALESCE(descripcion, '') || ' [ANULADO (TRASLADO SUCURSAL)]'
        END
    WHERE id_movimiento_caja = p_id_movimiento;

    -- 2. Anular el movimiento contraparte vinculado en la otra sucursal
    UPDATE movimientos_caja 
    SET estado = 'ANULADO',
        descripcion = CASE 
            WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
            THEN COALESCE(descripcion, '') || ' [ANULADO EN CADENA (TRASLADO SUCURSAL): ' || TRIM(p_motivo) || ']'
            ELSE COALESCE(descripcion, '') || ' [ANULADO EN CADENA (TRASLADO)]'
        END
    WHERE id_movimiento_caja = v_mov.id_movimiento_vinculado 
      AND estado != 'ANULADO';

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Traslado entre sucursales anulado correctamente en ambas cajas (origen y destino).'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_traslado_efectivo_sucursales(UUID, BIGINT, VARCHAR) TO anon, authenticated;

-- ============================================================================
-- sp_anular_traslado_efectivo_agente (Traslado Sucursal a Agente)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_anular_traslado_efectivo_agente(
    p_token UUID,
    p_id_movimiento BIGINT,
    p_motivo VARCHAR DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_mov RECORD;
    v_trans_agente RECORD;
    v_monto_revertir NUMERIC(12,2);
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.rol, e.id_empresa INTO v_rol, v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT m.*, c.id_sucursal as caja_sucursal, c.id_empresa as caja_empresa, c.id_empleado as caja_empleado, c.estado as caja_estado
    INTO v_mov 
    FROM movimientos_caja m
    JOIN cajas c ON c.id_caja = m.id_caja
    WHERE m.id_movimiento_caja = p_id_movimiento;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Movimiento no encontrado.');
    END IF;

    IF v_mov.caja_empresa != v_empresa THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento no pertenece a tu empresa.');
    END IF;

    IF v_mov.id_transaccion_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El movimiento seleccionado no corresponde a un traslado a agente bancario.');
    END IF;

    -- Si no es ADMIN o SUPERVISOR, solo puede anular movimientos de su propia caja
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        IF v_mov.caja_empleado != v_empleado THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Solo puedes anular movimientos de tu propia caja.');
        END IF;
    END IF;

    IF DATE(v_mov.created_at) != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se pueden anular traslados del día actual.');
    END IF;

    IF v_mov.estado = 'ANULADO' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Este traslado ya se encuentra anulado.');
    END IF;

    -- 1. Obtener la transacción del agente asociada
    SELECT * INTO v_trans_agente 
    FROM transacciones_agente 
    WHERE id_transaccion_agente = v_mov.id_transaccion_agente;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se encontró la transacción de agente asociada al traslado.');
    END IF;

    v_monto_revertir := COALESCE(v_trans_agente.monto_ing, v_mov.monto_salida);

    -- 2. Anular el movimiento de egreso en caja
    UPDATE movimientos_caja 
    SET estado = 'ANULADO',
        descripcion = CASE 
            WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
            THEN COALESCE(descripcion, '') || ' [ANULADO (TRASLADO AGENTE): ' || TRIM(p_motivo) || ']'
            ELSE COALESCE(descripcion, '') || ' [ANULADO (TRASLADO AGENTE)]'
        END
    WHERE id_movimiento_caja = p_id_movimiento;

    -- 3. Anular la transacción en el agente bancario
    UPDATE transacciones_agente 
    SET estado = 'ANULADO',
        observacion = CASE 
            WHEN p_motivo IS NOT NULL AND TRIM(p_motivo) != '' 
            THEN SUBSTRING(COALESCE(observacion, '') || ' [ANULADO EN CADENA: ' || TRIM(p_motivo) || ']' FROM 1 FOR 100)
            ELSE SUBSTRING(COALESCE(observacion, '') || ' [ANULADO EN CADENA (TRASLADO CAJA)]' FROM 1 FOR 100)
        END,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_transaccion_agente = v_mov.id_transaccion_agente 
      AND estado != 'ANULADO';

    -- 4. Descontar directamente el efectivo o saldo de cuenta según el impacto del traslado
    IF v_trans_agente.impacto_saldo = 'CUENTA' THEN
        IF v_trans_agente.id_turno_agente IS NOT NULL THEN
            UPDATE turnos_agente 
            SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_revertir,
                updated_by = v_empleado,
                updated_at = now()
            WHERE id_turno_agente = v_trans_agente.id_turno_agente;
        END IF;

        UPDATE agentes_bancarios 
        SET saldo_cuenta_actual = saldo_cuenta_actual - v_monto_revertir,
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_agente = v_trans_agente.id_agente;
    ELSE
        IF v_trans_agente.id_turno_agente IS NOT NULL THEN
            UPDATE turnos_agente 
            SET saldo_efectivo_actual = saldo_efectivo_actual - v_monto_revertir,
                updated_by = v_empleado,
                updated_at = now()
            WHERE id_turno_agente = v_trans_agente.id_turno_agente;
        END IF;

        UPDATE agentes_bancarios 
        SET saldo_efectivo_actual = saldo_efectivo_actual - v_monto_revertir,
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_agente = v_trans_agente.id_agente;
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Traslado a agente bancario anulado correctamente. Se reversó la transacción y se descontó el saldo correspondiente del agente.'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_anular_traslado_efectivo_agente(UUID, BIGINT, VARCHAR) TO anon, authenticated;

-- ============================================================================
-- sp_obtener_movimientos_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_movimientos_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_movimientos_caja(p_token UUID, p_id_caja BIGINT)
RETURNS SETOF movimientos_caja AS $function$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY 
    SELECT m.* 
    FROM movimientos_caja m
    WHERE m.id_caja = p_id_caja
    ORDER BY m.created_at DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_obtener_remesas_recibidas_caja (Remesas recibidas en el día del turno)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_obtener_remesas_recibidas_caja(UUID, BIGINT);

CREATE OR REPLACE FUNCTION sp_obtener_remesas_recibidas_caja(
    p_token UUID,
    p_id_caja BIGINT
)
RETURNS TABLE (
    id_remesa BIGINT,
    codigo VARCHAR,
    destino VARCHAR,
    fecha_registro TIMESTAMP,
    beneficiario VARCHAR,
    remitente VARCHAR,
    monto NUMERIC(12,2),
    comision NUMERIC(12,2),
    otros_gastos NUMERIC(12,2),
    monto_total NUMERIC(12,2),
    moneda VARCHAR,
    estado VARCHAR,
    creado_por_nombre VARCHAR,
    creado_por_rol VARCHAR
) AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_caja cajas%ROWTYPE;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN;
    END IF;

    IF v_empresa IS NULL THEN
        SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    END IF;

    SELECT * INTO v_caja
    FROM cajas c
    WHERE c.id_caja = p_id_caja
      AND c.id_empresa = v_empresa
    LIMIT 1;

    IF NOT FOUND OR v_caja.id_caja IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        r.id_remesa,
        r.codigo_remesa::VARCHAR AS codigo,
        s_des.nombre::VARCHAR AS destino,
        r.fecha_creacion AS fecha_registro,
        COALESCE(
            NULLIF(TRIM(COALESCE(c_ben.nombres, '') || ' ' || COALESCE(c_ben.apellidos, '')), ''),
            c_ben.razon_social,
            '-'
        )::VARCHAR AS beneficiario,
        COALESCE(
            NULLIF(TRIM(COALESCE(c_rem.nombres, '') || ' ' || COALESCE(c_rem.apellidos, '')), ''),
            c_rem.razon_social,
            '-'
        )::VARCHAR AS remitente,
        COALESCE(r.monto, 0.00)::NUMERIC(12,2) AS monto,
        COALESCE(r.comision, 0.00)::NUMERIC(12,2) AS comision,
        COALESCE(r.otros_gastos, 0.00)::NUMERIC(12,2) AS otros_gastos,
        (COALESCE(r.monto, 0.00) + COALESCE(r.comision, 0.00) + COALESCE(r.otros_gastos, 0.00))::NUMERIC(12,2) AS monto_total,
        COALESCE(r.moneda, 'PEN')::VARCHAR AS moneda,
        r.estado::VARCHAR AS estado,
        COALESCE(
            NULLIF(TRIM(COALESCE(e_creador.nombres, '') || ' ' || COALESCE(e_creador.apellidos, '')), ''),
            '-'
        )::VARCHAR AS creado_por_nombre,
        COALESCE(e_creador.rol::VARCHAR, 'EMPLEADO')::VARCHAR AS creado_por_rol
    FROM remesas r
    JOIN sucursales s_des ON r.id_sucursal_destino = s_des.id_sucursal
    JOIN clientes c_ben ON r.id_beneficiario = c_ben.id_cliente
    JOIN clientes c_rem ON r.id_remitente = c_rem.id_cliente
    LEFT JOIN empleados e_creador ON r.creado_por = e_creador.id_empleado
    WHERE r.id_empresa = v_caja.id_empresa
      AND r.id_sucursal_origen = v_caja.id_sucursal
      AND r.fecha_creacion::date = v_caja.fecha_apertura::date
    ORDER BY r.fecha_creacion DESC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_remesas_recibidas_caja(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_obtener_conceptos_caja (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- sp_obtener_conceptos_caja
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_conceptos_caja(p_token UUID)
RETURNS SETOF conceptos AS $function$
DECLARE
    v_empleado BIGINT;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;

    RETURN QUERY 
    SELECT c.* 
    FROM conceptos c
    WHERE c.activo = true AND c.visible = true
    ORDER BY c.nombre ASC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_verificar_caja_abierta (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- Función para verificar si el empleado ya tiene una caja abierta en la sucursal activa
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_verificar_caja_abierta(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS BOOLEAN AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_existe BOOLEAN;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM cajas
        WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal AND estado = 'ABIERTA'
    ) INTO v_existe;

    RETURN v_existe;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_verificar_caja_abierta(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- fn_verificar_estado_caja (Fuente: fase4_control_caja_postlogin.sql)
-- ============================================================================
-- ============================================================================
-- FASE 4: Control Estricto de Caja Post-Login (RN-LOG-10)
-- Verifica si el operador tiene caja pendiente de cierre o debe aperturar turno en la sucursal activa
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_verificar_estado_caja(
    p_token       UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_empleado         BIGINT;
    v_empresa          BIGINT;
    v_sucursal         BIGINT;
    v_rol              rol_empleado;
    v_caja_previa      RECORD;
    v_caja_hoy         RECORD;
    v_caja_cerrada_hoy RECORD;
BEGIN
    -- Validar sesión y obtener contexto
    SELECT s.id_empleado, s.id_empresa, COALESCE(p_id_sucursal, s.id_sucursal), e.rol
    INTO v_empleado, v_empresa, v_sucursal, v_rol
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RETURN json_build_object(
            'exito', false,
            'estado_caja', 'SESION_INVALIDA',
            'mensaje', 'Sesión no válida o expirada.'
        );
    END IF;

    -- Si es ADMIN sin sucursal seleccionada aún (nivel 0), no restringe el login global
    IF v_rol = 'ADMIN' AND (v_sucursal IS NULL OR v_sucursal = 0) THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'ABIERTA_HOY',
            'mensaje', 'Acceso administrativo sin restricción de caja de ventanilla.'
        );
    END IF;

    -- 1. Verificar si hay alguna caja abierta de fechas anteriores en ESTA sucursal (aplica a todos los roles)
    SELECT * INTO v_caja_previa
    FROM cajas
    WHERE id_empresa = v_empresa
      AND id_sucursal = v_sucursal
      AND estado = 'ABIERTA'
      AND fecha_apertura::date < CURRENT_DATE
    ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC
    LIMIT 1;

    IF v_caja_previa.id_caja IS NOT NULL THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'PENDIENTE_CIERRE',
            'id_caja', v_caja_previa.id_caja,
            'fecha_apertura', v_caja_previa.fecha_apertura,
            'id_sucursal', v_caja_previa.id_sucursal,
            'mensaje', 'Existe una caja pendiente de cierre del día anterior en esta sucursal. Debe realizar el arqueo y cierre antes de continuar.'
        );
    END IF;

    -- 2. Verificar si existe una caja ABIERTA HOY en la sucursal activa (aplica a todos los roles)
    SELECT * INTO v_caja_hoy
    FROM cajas
    WHERE id_empresa = v_empresa
      AND id_sucursal = v_sucursal
      AND estado = 'ABIERTA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC
    LIMIT 1;

    IF v_caja_hoy.id_caja IS NOT NULL THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'ABIERTA_HOY',
            'id_caja', v_caja_hoy.id_caja,
            'fecha_apertura', v_caja_hoy.fecha_apertura,
            'id_sucursal', v_caja_hoy.id_sucursal,
            'mensaje', 'Caja del día activa y operativa en esta sucursal.'
        );
    END IF;

    -- 3. Verificar si la caja de HOY en esta sucursal ya fue CERRADA (1 sola apertura/cierre por día)
    SELECT * INTO v_caja_cerrada_hoy
    FROM cajas
    WHERE id_empresa = v_empresa
      AND id_sucursal = v_sucursal
      AND estado = 'CERRADA'
      AND fecha_apertura::date = CURRENT_DATE
    ORDER BY (id_empleado = v_empleado) DESC, fecha_cierre DESC NULLS LAST, fecha_apertura DESC
    LIMIT 1;

    IF v_caja_cerrada_hoy.id_caja IS NOT NULL THEN
        RETURN json_build_object(
            'exito', true,
            'estado_caja', 'CERRADA_HOY',
            'id_caja', v_caja_cerrada_hoy.id_caja,
            'fecha_apertura', v_caja_cerrada_hoy.fecha_apertura,
            'fecha_cierre', v_caja_cerrada_hoy.fecha_cierre,
            'id_sucursal', v_caja_cerrada_hoy.id_sucursal,
            'mensaje', 'La caja de esta sucursal ya fue cerrada el día de hoy. No se permite registrar, editar, anular ni pagar remesas.'
        );
    END IF;

    -- 4. No tiene caja abierta ni cerrada hoy: debe aperturar turno
    RETURN json_build_object(
        'exito', true,
        'estado_caja', 'SIN_CAJA_HOY',
        'id_sucursal', v_sucursal,
        'mensaje', 'No existe una caja abierta para la jornada de hoy en esta sucursal. Debe realizar la apertura de turno antes de operar.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_verificar_estado_caja IS 'Verifica si el operador tiene caja de días anteriores pendiente de cierre o debe aperturar caja hoy (RN-LOG-10).';

GRANT EXECUTE ON FUNCTION fn_verificar_estado_caja(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- Asegurar columna 'observaciones' en arqueo_caja
-- ============================================================================
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'arqueo_caja' AND column_name = 'observaciones'
    ) THEN
        ALTER TABLE arqueo_caja ADD COLUMN observaciones TEXT;
    END IF;
END $$;

-- ============================================================================
-- sp_cerrar_caja (MOD-08: Arqueo Ciego y Cierre de Turno de Caja)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_cerrar_caja(
    p_token UUID,
    p_monto_fisico_contado NUMERIC(12,2),
    p_detalles JSONB, -- Ejemplo: [{"denominacion": 200, "cantidad": 2, "subtotal": 400}, ...]
    p_id_caja BIGINT DEFAULT NULL,
    p_observaciones TEXT DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_caja cajas%ROWTYPE;
    v_id_caja BIGINT;
    v_id_arqueo BIGINT;
    v_ingresos_movimientos NUMERIC(12,2) := 0;
    v_ingresos_remesas NUMERIC(12,2) := 0;
    v_ingresos NUMERIC(12,2) := 0;
    v_egresos NUMERIC(12,2) := 0;
    v_saldo_sistema NUMERIC(12,2) := 0;
    v_diferencia NUMERIC(12,2) := 0;
    v_detalle JSONB;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    -- 2. Identificar la caja a cerrar
    IF p_id_caja IS NOT NULL THEN
        IF v_rol IN ('ADMIN', 'SUPERVISOR') THEN
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_caja = p_id_caja 
              AND id_empresa = v_empresa
              AND estado = 'ABIERTA'
            LIMIT 1;
        ELSE
            SELECT * INTO v_caja 
            FROM cajas 
            WHERE id_caja = p_id_caja 
              AND id_empleado = v_empleado 
              AND id_empresa = v_empresa
              AND estado = 'ABIERTA'
            LIMIT 1;
        END IF;
    ELSE
        SELECT * INTO v_caja 
        FROM cajas 
        WHERE (id_empleado = v_empleado OR v_rol IN ('ADMIN', 'SUPERVISOR'))
          AND id_sucursal = v_sucursal
          AND id_empresa = v_empresa 
          AND estado = 'ABIERTA'
        ORDER BY (id_empleado = v_empleado) DESC, fecha_apertura DESC 
        LIMIT 1;
    END IF;

    IF v_caja.id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No se encontró una caja abierta en esta sucursal para cerrar.');
    END IF;

    v_id_caja := v_caja.id_caja;

    -- 3. Calcular ingresos (movimientos + remesas recibidas no anuladas) y egresos en efectivo activos del sistema
    SELECT COALESCE(SUM(monto_ingreso), 0) INTO v_ingresos_movimientos
    FROM movimientos_caja
    WHERE id_caja = v_id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    SELECT COALESCE(SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)), 0)
    INTO v_ingresos_remesas
    FROM remesas r
    WHERE r.id_empresa = v_caja.id_empresa
      AND r.id_sucursal_origen = v_caja.id_sucursal
      AND r.fecha_creacion::date = v_caja.fecha_apertura::date
      AND r.estado != 'ANULADA';

    v_ingresos := v_ingresos_movimientos + v_ingresos_remesas;

    SELECT COALESCE(SUM(monto_salida), 0) INTO v_egresos
    FROM movimientos_caja
    WHERE id_caja = v_id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    v_saldo_sistema := v_caja.saldo_inicial_efectivo + v_ingresos - v_egresos;
    v_diferencia := p_monto_fisico_contado - v_saldo_sistema;

    -- 4. Registrar Cabecera del Arqueo (CIERRE_TURNO)
    INSERT INTO arqueo_caja (
        id_caja, 
        tipo, 
        moneda, 
        monto_fisico_contado, 
        diferencia, 
        observaciones,
        created_by
    ) VALUES (
        v_id_caja, 
        'CIERRE_TURNO', 
        'PEN', 
        p_monto_fisico_contado, 
        v_diferencia, 
        p_observaciones,
        v_empleado
    ) RETURNING id_arqueo INTO v_id_arqueo;

    -- 5. Registrar el Detalle del Arqueo por Denominaciones
    IF p_detalles IS NOT NULL AND jsonb_array_length(p_detalles) > 0 THEN
        FOR v_detalle IN SELECT * FROM jsonb_array_elements(p_detalles)
        LOOP
            IF (v_detalle->>'cantidad')::INTEGER > 0 THEN
                INSERT INTO detalle_arqueo (
                    id_arqueo, 
                    denominacion, 
                    cantidad, 
                    subtotal, 
                    created_by
                ) VALUES (
                    v_id_arqueo, 
                    (v_detalle->>'denominacion')::NUMERIC(12,2), 
                    (v_detalle->>'cantidad')::INTEGER, 
                    (v_detalle->>'subtotal')::NUMERIC(12,2),
                    v_empleado
                );
            END IF;
        END LOOP;
    END IF;

    -- 6. Actualizar y Cerrar la Caja
    UPDATE cajas 
    SET saldo_final_efectivo = p_monto_fisico_contado,
        fecha_cierre = now(),
        estado = 'CERRADA',
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_caja = v_id_caja;

    -- 7. Expirar PINs de autorización pendientes del turno cerrado
    BEGIN
        PERFORM sp_expirar_pins_turno(v_empleado, v_caja.id_sucursal);
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Caja cerrada exitosamente.',
        'id_caja', v_id_caja,
        'id_arqueo', v_id_arqueo,
        'fecha_apertura', v_caja.fecha_apertura,
        'fecha_cierre', now(),
        'saldo_inicial', v_caja.saldo_inicial_efectivo,
        'total_ingresos', v_ingresos,
        'total_egresos', v_egresos,
        'saldo_sistema', v_saldo_sistema,
        'monto_fisico_contado', p_monto_fisico_contado,
        'diferencia', v_diferencia,
        'tipo_diferencia', CASE 
            WHEN v_diferencia = 0 THEN 'CUADRADO' 
            WHEN v_diferencia > 0 THEN 'SOBRANTE' 
            ELSE 'FALTANTE' 
        END
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_cerrar_caja(UUID, NUMERIC, JSONB, BIGINT, TEXT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_listar_cajas_activas_sucursal (Auditoría para Admin / Supervisor)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_cajas_activas_sucursal(
    p_token UUID,
    p_id_sucursal BIGINT DEFAULT NULL
)
RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_resultado JSON;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    -- Validar permisos de auditoría (Admin o Supervisor)
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'No tienes permisos de auditoría para consultar cajas de la sucursal.');
    END IF;

    SELECT json_agg(cajas_info) INTO v_resultado
    FROM (
        SELECT 
            c.id_caja,
            c.id_empleado,
            (e.nombres || ' ' || e.apellidos) AS nombre_cajero,
            e.rol AS rol_cajero,
            c.fecha_apertura,
            c.estado,
            c.saldo_inicial_efectivo,
            COALESCE(
                (c.saldo_inicial_efectivo + 
                 COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0) +
                 COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) FROM remesas r WHERE r.id_empresa = c.id_empresa AND r.id_sucursal_origen = c.id_sucursal AND r.fecha_creacion::date = c.fecha_apertura::date AND r.estado != 'ANULADA'), 0) -
                 COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0)
                ), c.saldo_inicial_efectivo
            ) AS saldo_actual,
            (c.id_empleado = v_empleado) AS es_mi_caja
        FROM cajas c
        JOIN empleados e ON e.id_empleado = c.id_empleado
        WHERE c.id_sucursal = v_sucursal 
          AND c.id_empresa = v_empresa 
          AND c.estado = 'ABIERTA'
        ORDER BY (c.id_empleado = v_empleado) DESC, c.fecha_apertura ASC
    ) cajas_info;

    RETURN json_build_object(
        'exito', true,
        'cajas', COALESCE(v_resultado, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_cajas_activas_sucursal(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- Asegurar columna 'id_movimiento_vinculado' en movimientos_caja
-- ============================================================================
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'movimientos_caja' AND column_name = 'id_movimiento_vinculado'
    ) THEN
        ALTER TABLE movimientos_caja ADD COLUMN id_movimiento_vinculado BIGINT REFERENCES movimientos_caja(id_movimiento_caja);
    END IF;
END $$;

-- ============================================================================
-- sp_registrar_traslado_efectivo_sucursales (Traslado de Efectivo entre Sucursales)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_registrar_traslado_efectivo_sucursales(
    p_token UUID,
    p_id_sucursal_destino BIGINT,
    p_monto NUMERIC(12,2),
    p_responsable VARCHAR,
    p_descripcion TEXT DEFAULT NULL,
    p_id_concepto_egreso BIGINT DEFAULT 7,
    p_id_concepto_ingreso BIGINT DEFAULT 22
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_origen BIGINT;
    v_empresa BIGINT;
    v_nombre_empleado VARCHAR;
    v_nombre_sucursal_origen VARCHAR;
    v_nombre_sucursal_destino VARCHAR;
    v_id_caja_origen BIGINT;
    v_fecha_caja_origen TIMESTAMP WITH TIME ZONE;
    v_id_caja_destino BIGINT;
    v_fecha_caja_destino TIMESTAMP WITH TIME ZONE;
    v_id_concepto_egreso BIGINT;
    v_id_concepto_ingreso BIGINT;
    v_desc_egreso TEXT;
    v_desc_ingreso TEXT;
    v_id_mov_egreso BIGINT;
    v_id_mov_ingreso BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_origen FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, (e.nombres || ' ' || e.apellidos) INTO v_empresa, v_nombre_empleado FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    -- 2. Validaciones básicas de entrada
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto a trasladar debe ser mayor a 0.00.');
    END IF;

    IF p_responsable IS NULL OR TRIM(p_responsable) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El campo Responsable es obligatorio.');
    END IF;

    IF p_id_sucursal_destino IS NULL OR p_id_sucursal_destino = v_sucursal_origen THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe seleccionar una sucursal destino diferente a la sucursal de origen.');
    END IF;

    -- 3. Obtener y validar nombres de sucursales dentro de la misma empresa
    SELECT s.nombre INTO v_nombre_sucursal_origen 
    FROM sucursales s 
    WHERE s.id_sucursal = v_sucursal_origen AND s.id_empresa = v_empresa;

    SELECT s.nombre INTO v_nombre_sucursal_destino 
    FROM sucursales s 
    WHERE s.id_sucursal = p_id_sucursal_destino AND s.id_empresa = v_empresa AND s.activo = true;

    IF v_nombre_sucursal_destino IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La sucursal destino no existe, está inactiva o no pertenece a tu empresa.');
    END IF;

    -- 4. Validar caja abierta en sucursal de origen
    SELECT id_caja, fecha_apertura INTO v_id_caja_origen, v_fecha_caja_origen 
    FROM cajas 
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal_origen AND id_empresa = v_empresa AND estado = 'ABIERTA' 
    LIMIT 1;

    IF v_id_caja_origen IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes tener una caja abierta en la sucursal de origen.');
    END IF;

    IF v_fecha_caja_origen::date != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja origen tiene fecha distinta al día de hoy. Debe realizar el cierre respectivo antes de realizar traslados.');
    END IF;

    -- 5. Validar que exista al menos una caja abierta en la sucursal destino (Opción A)
    SELECT id_caja, fecha_apertura INTO v_id_caja_destino, v_fecha_caja_destino 
    FROM cajas 
    WHERE id_sucursal = p_id_sucursal_destino AND id_empresa = v_empresa AND estado = 'ABIERTA' 
    ORDER BY fecha_apertura DESC 
    LIMIT 1;

    IF v_id_caja_destino IS NULL THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'La sucursal destino (' || v_nombre_sucursal_destino || ') no tiene ninguna caja abierta en este momento para recibir el efectivo.'
        );
    END IF;

    IF v_fecha_caja_destino::date != CURRENT_DATE THEN
        RETURN json_build_object(
            'exito', false, 
            'mensaje', 'La caja receptora en ' || v_nombre_sucursal_destino || ' tiene fecha anterior sin cerrar. Debe regularizarse antes de recibir traslados.'
        );
    END IF;

    -- 6. Resolver IDs de conceptos (con fallback defensivo a 7 y 22 o por nombre)
    v_id_concepto_egreso := p_id_concepto_egreso;
    v_id_concepto_ingreso := p_id_concepto_ingreso;

    IF NOT EXISTS (SELECT 1 FROM conceptos WHERE id_concepto = v_id_concepto_egreso) THEN
        SELECT id_concepto INTO v_id_concepto_egreso FROM conceptos WHERE nombre ILIKE '%TRASLADO%SUCURSAL%' AND naturaleza = 'EGRESO' LIMIT 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM conceptos WHERE id_concepto = v_id_concepto_ingreso) THEN
        SELECT id_concepto INTO v_id_concepto_ingreso FROM conceptos WHERE id_concepto = 22;
        IF v_id_concepto_ingreso IS NULL THEN
            SELECT id_concepto INTO v_id_concepto_ingreso FROM conceptos WHERE naturaleza = 'INGRESO' LIMIT 1;
        END IF;
    END IF;

    -- 7. Construir descripciones concatenadas (Sugerencias solicitadas por el usuario)
    v_desc_egreso := CASE 
        WHEN p_descripcion IS NOT NULL AND TRIM(p_descripcion) != '' 
        THEN TRIM(p_descripcion) || ' [TRASLADO A SUCURSAL: ' || v_nombre_sucursal_destino || ']'
        ELSE 'TRASLADO DE EFECTIVO A SUCURSAL: ' || v_nombre_sucursal_destino
    END;

    v_desc_ingreso := CASE 
        WHEN p_descripcion IS NOT NULL AND TRIM(p_descripcion) != '' 
        THEN TRIM(p_descripcion) || ' [TRASLADO DESDE SUCURSAL: ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')]'
        ELSE 'RECEPCIÓN DE EFECTIVO DESDE SUCURSAL: ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')'
    END;

    -- 8. Registrar movimiento de EGRESO en sucursal origen
    INSERT INTO movimientos_caja (
        id_caja, id_concepto, medio, monto_salida, descripcion, responsable, estado, created_by
    ) VALUES (
        v_id_caja_origen, v_id_concepto_egreso, 'EFECTIVO', p_monto, v_desc_egreso, TRIM(p_responsable), 'ACTIVO', v_empleado
    ) RETURNING id_movimiento_caja INTO v_id_mov_egreso;

    -- 9. Registrar movimiento de INGRESO en sucursal destino (vinculado al egreso)
    INSERT INTO movimientos_caja (
        id_caja, id_concepto, medio, monto_ingreso, descripcion, responsable, estado, created_by, id_movimiento_vinculado
    ) VALUES (
        v_id_caja_destino, v_id_concepto_ingreso, 'EFECTIVO', p_monto, v_desc_ingreso, TRIM(p_responsable), 'ACTIVO', v_empleado, v_id_mov_egreso
    ) RETURNING id_movimiento_caja INTO v_id_mov_ingreso;

    -- 10. Actualizar el egreso con el id vinculado del ingreso
    UPDATE movimientos_caja 
    SET id_movimiento_vinculado = v_id_mov_ingreso 
    WHERE id_movimiento_caja = v_id_mov_egreso;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Traslado de efectivo realizado correctamente a ' || v_nombre_sucursal_destino || '.',
        'id_movimiento_egreso', v_id_mov_egreso,
        'id_movimiento_ingreso', v_id_mov_ingreso,
        'sucursal_origen', v_nombre_sucursal_origen,
        'sucursal_destino', v_nombre_sucursal_destino,
        'monto', p_monto
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_traslado_efectivo_sucursales(UUID, BIGINT, NUMERIC, VARCHAR, TEXT, BIGINT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_listar_agentes_por_sucursal
-- Lista los agentes bancarios asignados a una sucursal específica con su estado de turno
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_agentes_por_sucursal(
    p_token UUID,
    p_id_sucursal BIGINT
)
RETURNS TABLE (
    id_agente BIGINT,
    nombre_agente VARCHAR,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    numero_cuenta VARCHAR,
    id_turno_agente BIGINT,
    estado_turno VARCHAR,
    saldo_efectivo_actual NUMERIC(12,2),
    id_empleado_turno BIGINT,
    empleado_turno_nombre VARCHAR
) AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        a.id_agente,
        a.nombre_agente,
        b.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        a.numero_cuenta,
        t_act.id_turno_agente,
        COALESCE(t_act.estado::VARCHAR, 'SIN_TURNO') AS estado_turno,
        COALESCE(t_act.saldo_efectivo_actual, a.saldo_efectivo_actual, 0.00) AS saldo_efectivo_actual,
        t_act.id_empleado AS id_empleado_turno,
        (emp.nombres || ' ' || emp.apellidos)::VARCHAR AS empleado_turno_nombre
    FROM asignacion_agentes_sucursales aas
    JOIN agentes_bancarios a ON aas.id_agente = a.id_agente AND a.activo = TRUE
    JOIN bancos b ON a.id_banco = b.id_banco
    LEFT JOIN LATERAL (
        SELECT ta.*
        FROM turnos_agente ta
        WHERE ta.id_agente = a.id_agente 
          AND ta.estado = 'ABIERTA'
        ORDER BY ta.fecha_apertura DESC
        LIMIT 1
    ) t_act ON TRUE
    LEFT JOIN empleados emp ON t_act.id_empleado = emp.id_empleado
    WHERE aas.id_sucursal = p_id_sucursal
      AND aas.estado = 'ACTIVO'
      AND a.id_empresa = v_empresa
    ORDER BY a.nombre_agente ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_agentes_por_sucursal(UUID, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_listar_agentes_activos_empresa
-- Retorna todos los agentes activos de la empresa con sus saldos y estado de turno
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_listar_agentes_activos_empresa(p_token UUID)
RETURNS TABLE (
    id_agente BIGINT,
    nombre_agente VARCHAR,
    id_banco BIGINT,
    banco_nombre VARCHAR,
    banco_abreviatura VARCHAR,
    numero_cuenta VARCHAR,
    id_sucursal BIGINT,
    sucursal_nombre VARCHAR,
    saldo_cuenta_actual NUMERIC(12,2),
    saldo_efectivo_actual NUMERIC(12,2),
    id_turno_agente BIGINT,
    estado_turno VARCHAR,
    id_empleado_turno BIGINT,
    empleado_turno_nombre VARCHAR
) AS $$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa 
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        a.id_agente,
        a.nombre_agente,
        b.id_banco,
        b.nombre AS banco_nombre,
        b.abreviatura AS banco_abreviatura,
        a.numero_cuenta,
        s.id_sucursal,
        COALESCE(s.nombre, 'Sin Sucursal')::VARCHAR AS sucursal_nombre,
        COALESCE(a.saldo_cuenta_actual, 0.00) AS saldo_cuenta_actual,
        COALESCE(t_act.saldo_efectivo_actual, a.saldo_efectivo_actual, 0.00) AS saldo_efectivo_actual,
        t_act.id_turno_agente,
        COALESCE(t_act.estado::VARCHAR, 'SIN_TURNO') AS estado_turno,
        t_act.id_empleado AS id_empleado_turno,
        (emp.nombres || ' ' || emp.apellidos)::VARCHAR AS empleado_turno_nombre
    FROM agentes_bancarios a
    JOIN bancos b ON a.id_banco = b.id_banco
    LEFT JOIN asignacion_agentes_sucursales aas ON a.id_agente = aas.id_agente AND aas.estado = 'ACTIVO'
    LEFT JOIN sucursales s ON aas.id_sucursal = s.id_sucursal
    LEFT JOIN LATERAL (
        SELECT ta.*
        FROM turnos_agente ta
        WHERE ta.id_agente = a.id_agente 
          AND ta.estado = 'ABIERTA'
        ORDER BY ta.fecha_apertura DESC
        LIMIT 1
    ) t_act ON TRUE
    LEFT JOIN empleados emp ON t_act.id_empleado = emp.id_empleado
    WHERE a.id_empresa = v_empresa
      AND a.activo = TRUE
    ORDER BY s.nombre ASC NULLS LAST, a.nombre_agente ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_agentes_activos_empresa(UUID) TO anon, authenticated;

-- ============================================================================
-- sp_registrar_traslado_efectivo_agente (Traslado de Efectivo a Agente)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_registrar_traslado_efectivo_agente(
    p_token UUID,
    p_id_sucursal_destino BIGINT DEFAULT NULL,
    p_id_agente_destino BIGINT DEFAULT NULL,
    p_monto NUMERIC(12,2) DEFAULT NULL,
    p_observaciones TEXT DEFAULT NULL,
    p_id_concepto BIGINT DEFAULT 21,
    p_id_tipo_transaccion BIGINT DEFAULT 32
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_origen BIGINT;
    v_empresa BIGINT;
    v_nombre_empleado VARCHAR;
    v_nombre_sucursal_origen VARCHAR;
    v_nombre_sucursal_destino VARCHAR;
    v_id_caja_origen BIGINT;
    v_fecha_caja_origen TIMESTAMP WITH TIME ZONE;
    v_id_turno_agente BIGINT;
    v_nombre_agente VARCHAR;
    v_nombre_banco VARCHAR;
    v_numero_cuenta VARCHAR;
    v_empleado_turno_nombre VARCHAR;
    v_desc_caja TEXT;
    v_desc_agente VARCHAR(100);
    v_id_mov_egreso BIGINT;
    v_id_transaccion_agente BIGINT;
    v_id_concepto_final BIGINT;
    v_id_tipo_tran_final BIGINT;
    v_id_sucursal_destino_final BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_origen FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, (e.nombres || ' ' || e.apellidos) INTO v_empresa, v_nombre_empleado 
    FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    -- 2. Validaciones de entrada
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto a trasladar debe ser mayor a 0.00.');
    END IF;

    IF p_id_agente_destino IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe seleccionar el agente bancario destino.');
    END IF;

    -- 3. Resolver sucursal destino automáticamente si es nula
    v_id_sucursal_destino_final := p_id_sucursal_destino;
    IF v_id_sucursal_destino_final IS NULL THEN
        SELECT aas.id_sucursal INTO v_id_sucursal_destino_final
        FROM asignacion_agentes_sucursales aas
        WHERE aas.id_agente = p_id_agente_destino AND aas.estado = 'ACTIVO'
        LIMIT 1;

        IF v_id_sucursal_destino_final IS NULL THEN
            v_id_sucursal_destino_final := v_sucursal_origen;
        END IF;
    END IF;

    -- 4. Validar nombres de sucursales dentro de la empresa
    SELECT s.nombre INTO v_nombre_sucursal_origen 
    FROM sucursales s 
    WHERE s.id_sucursal = v_sucursal_origen AND s.id_empresa = v_empresa;

    SELECT s.nombre INTO v_nombre_sucursal_destino 
    FROM sucursales s 
    WHERE s.id_sucursal = v_id_sucursal_destino_final AND s.id_empresa = v_empresa;

    IF v_nombre_sucursal_destino IS NULL THEN
        v_nombre_sucursal_destino := 'SUCURSAL PRINCIPAL';
    END IF;

    -- 5. Validar caja abierta en la sucursal de origen del cajero
    SELECT id_caja, fecha_apertura INTO v_id_caja_origen, v_fecha_caja_origen 
    FROM cajas 
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal_origen AND id_empresa = v_empresa AND estado = 'ABIERTA' 
    LIMIT 1;

    IF v_id_caja_origen IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes tener una caja abierta en tu sucursal de origen para realizar traslados.');
    END IF;

    IF v_fecha_caja_origen::date != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja de origen tiene fecha distinta al día de hoy. Debe realizar el cierre respectivo antes de realizar traslados.');
    END IF;

    -- 6. Obtener datos del agente destino
    SELECT a.nombre_agente, b.nombre, a.numero_cuenta
    INTO v_nombre_agente, v_nombre_banco, v_numero_cuenta
    FROM agentes_bancarios a
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE a.id_agente = p_id_agente_destino 
      AND a.id_empresa = v_empresa 
      AND a.activo = true;

    IF v_nombre_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no existe, está inactivo o no pertenece a tu empresa.');
    END IF;

    -- 7. Obtener turno abierto en el agente destino (si existe)
    SELECT ta.id_turno_agente, (e.nombres || ' ' || e.apellidos)
    INTO v_id_turno_agente, v_empleado_turno_nombre
    FROM turnos_agente ta
    JOIN empleados e ON ta.id_empleado = e.id_empleado
    WHERE ta.id_agente = p_id_agente_destino 
      AND ta.estado = 'ABIERTA'
    ORDER BY ta.fecha_apertura DESC 
    LIMIT 1;

    -- 8. Resolver Concepto y Tipo de Transacción
    v_id_concepto_final := COALESCE(p_id_concepto, 21);
    v_id_tipo_tran_final := COALESCE(p_id_tipo_transaccion, 32);

    -- 9. Construir descripciones y observaciones
    v_desc_caja := CASE 
        WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
        THEN TRIM(p_observaciones) || ' [TRASLADO A AGENTE: ' || v_nombre_agente || ' (' || v_nombre_banco || ') - SUCURSAL: ' || v_nombre_sucursal_destino || ']'
        ELSE 'TRASLADO DE EFECTIVO A AGENTE: ' || v_nombre_agente || ' (' || v_nombre_banco || ') - SUCURSAL: ' || v_nombre_sucursal_destino
    END;

    v_desc_agente := SUBSTRING(
        CASE 
            WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
            THEN TRIM(p_observaciones) || ' [RECEPCIÓN EFECTIVO DE CAJA ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')]'
            ELSE 'RECEPCIÓN EFECTIVO DE CAJA: ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')'
        END
        FROM 1 FOR 100
    );

    -- 10. Registrar ingreso de efectivo en transacciones_agente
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
        impacto_saldo,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_id_turno_agente,
        p_id_agente_destino,
        v_id_tipo_tran_final,
        now(),
        v_numero_cuenta,
        NULL,
        'INGRESO',
        p_monto,
        0.00,
        'EFECTIVO',
        v_desc_agente,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 11. Actualizar saldo de efectivo en el turno del agente (si tiene turno) y en el agente permanente
    IF v_id_turno_agente IS NOT NULL THEN
        UPDATE turnos_agente
        SET saldo_efectivo_actual = saldo_efectivo_actual + p_monto,
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_turno_agente = v_id_turno_agente;
    END IF;

    UPDATE agentes_bancarios
    SET saldo_efectivo_actual = saldo_efectivo_actual + p_monto,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = p_id_agente_destino;

    -- 12. Registrar egreso en movimientos_caja (vinculado a id_transaccion_agente)
    INSERT INTO movimientos_caja (
        id_caja,
        id_concepto,
        id_tipo_transaccion,
        id_transaccion_agente,
        medio,
        monto_salida,
        descripcion,
        responsable,
        estado,
        created_by
    ) VALUES (
        v_id_caja_origen,
        v_id_concepto_final,
        v_id_tipo_tran_final,
        v_id_transaccion_agente,
        'EFECTIVO',
        p_monto,
        v_desc_caja,
        v_nombre_empleado,
        'ACTIVO',
        v_empleado
    ) RETURNING id_movimiento_caja INTO v_id_mov_egreso;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Traslado de efectivo realizado correctamente al agente ' || v_nombre_agente || ' (' || v_nombre_sucursal_destino || ').',
        'id_movimiento_caja', v_id_mov_egreso,
        'id_transaccion_agente', v_id_transaccion_agente,
        'agente_destino', v_nombre_agente,
        'sucursal_destino', v_nombre_sucursal_destino,
        'operador_agente', COALESCE(v_empleado_turno_nombre, 'SIN TURNO'),
        'monto', p_monto
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_traslado_efectivo_agente(UUID, BIGINT, BIGINT, NUMERIC, TEXT, BIGINT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_registrar_traslado_cuenta_agente (Traslado de Efectivo en Caja a Cuenta de Agente)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_traslado_cuenta_agente(UUID, BIGINT, NUMERIC, VARCHAR, TEXT, BIGINT, BIGINT);

CREATE OR REPLACE FUNCTION sp_registrar_traslado_cuenta_agente(
    p_token UUID,
    p_id_agente_destino BIGINT DEFAULT NULL,
    p_monto NUMERIC(12,2) DEFAULT NULL,
    p_nro_operacion VARCHAR(50) DEFAULT NULL,
    p_observaciones TEXT DEFAULT NULL,
    p_id_concepto BIGINT DEFAULT 9,
    p_id_tipo_transaccion BIGINT DEFAULT 23
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_origen BIGINT;
    v_empresa BIGINT;
    v_nombre_empleado VARCHAR;
    v_nombre_sucursal_origen VARCHAR;
    v_nombre_sucursal_destino VARCHAR;
    v_id_caja_origen BIGINT;
    v_fecha_caja_origen TIMESTAMP WITH TIME ZONE;
    v_id_turno_agente BIGINT;
    v_nombre_agente VARCHAR;
    v_nombre_banco VARCHAR;
    v_numero_cuenta VARCHAR;
    v_empleado_turno_nombre VARCHAR;
    v_desc_caja TEXT;
    v_desc_agente VARCHAR(100);
    v_id_mov_egreso BIGINT;
    v_id_transaccion_agente BIGINT;
    v_id_concepto_final BIGINT;
    v_id_tipo_tran_final BIGINT;
    v_id_sucursal_destino BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_origen FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, (e.nombres || ' ' || e.apellidos) INTO v_empresa, v_nombre_empleado 
    FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    -- 2. Validaciones de entrada
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto a trasladar debe ser mayor a 0.00.');
    END IF;

    IF p_id_agente_destino IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe seleccionar el agente bancario destino.');
    END IF;

    -- 3. Resolver sucursal del agente destino
    SELECT aas.id_sucursal INTO v_id_sucursal_destino
    FROM asignacion_agentes_sucursales aas
    WHERE aas.id_agente = p_id_agente_destino AND aas.estado = 'ACTIVO'
    LIMIT 1;

    IF v_id_sucursal_destino IS NULL THEN
        v_id_sucursal_destino := v_sucursal_origen;
    END IF;

    -- 4. Validar nombres de sucursales dentro de la empresa
    SELECT s.nombre INTO v_nombre_sucursal_origen 
    FROM sucursales s 
    WHERE s.id_sucursal = v_sucursal_origen AND s.id_empresa = v_empresa;

    SELECT s.nombre INTO v_nombre_sucursal_destino 
    FROM sucursales s 
    WHERE s.id_sucursal = v_id_sucursal_destino AND s.id_empresa = v_empresa;

    IF v_nombre_sucursal_destino IS NULL THEN
        v_nombre_sucursal_destino := 'SUCURSAL PRINCIPAL';
    END IF;

    -- 5. Validar caja abierta en la sucursal de origen del cajero
    SELECT id_caja, fecha_apertura INTO v_id_caja_origen, v_fecha_caja_origen 
    FROM cajas 
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal_origen AND id_empresa = v_empresa AND estado = 'ABIERTA' 
    LIMIT 1;

    IF v_id_caja_origen IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes tener una caja abierta en tu sucursal de origen para realizar traslados.');
    END IF;

    IF v_fecha_caja_origen::date != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja de origen tiene fecha distinta al día de hoy. Debe realizar el cierre respectivo antes de realizar traslados.');
    END IF;

    -- 6. Obtener datos del agente destino
    SELECT a.nombre_agente, b.nombre, a.numero_cuenta
    INTO v_nombre_agente, v_nombre_banco, v_numero_cuenta
    FROM agentes_bancarios a
    JOIN bancos b ON a.id_banco = b.id_banco
    WHERE a.id_agente = p_id_agente_destino 
      AND a.id_empresa = v_empresa 
      AND a.activo = true;

    IF v_nombre_agente IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El agente seleccionado no existe, está inactivo o no pertenece a tu empresa.');
    END IF;

    -- 7. Obtener turno abierto en el agente destino (si existe)
    SELECT ta.id_turno_agente, (e.nombres || ' ' || e.apellidos)
    INTO v_id_turno_agente, v_empleado_turno_nombre
    FROM turnos_agente ta
    JOIN empleados e ON ta.id_empleado = e.id_empleado
    WHERE ta.id_agente = p_id_agente_destino 
      AND ta.estado = 'ABIERTA'
    ORDER BY ta.fecha_apertura DESC 
    LIMIT 1;

    -- 8. Resolver Concepto y Tipo de Transacción
    v_id_concepto_final := COALESCE(p_id_concepto, 9);
    v_id_tipo_tran_final := COALESCE(p_id_tipo_transaccion, 23);

    -- 9. Construir descripciones y observaciones
    v_desc_caja := CASE 
        WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
        THEN TRIM(p_observaciones) || ' [TRASLADO A CUENTA AGENTE: ' || v_nombre_agente || ' (' || v_nombre_banco || ' - Cta: ' || COALESCE(v_numero_cuenta, 'S/N') || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END || ']'
        ELSE 'TRASLADO A CUENTA AGENTE: ' || v_nombre_agente || ' (' || v_nombre_banco || ' - Cta: ' || COALESCE(v_numero_cuenta, 'S/N') || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END
    END;

    v_desc_agente := SUBSTRING(
        CASE 
            WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
            THEN TRIM(p_observaciones) || ' [ABONO A CUENTA DESDE CAJA ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END || ']'
            ELSE 'ABONO A CUENTA DESDE CAJA: ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END
        END
        FROM 1 FOR 100
    );

    -- 10. Registrar ingreso en transacciones_agente (impacto CUENTA)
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
        impacto_saldo,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        v_id_turno_agente,
        p_id_agente_destino,
        v_id_tipo_tran_final,
        now(),
        v_numero_cuenta,
        NULLIF(TRIM(p_nro_operacion), ''),
        'INGRESO',
        p_monto,
        0.00,
        'CUENTA',
        v_desc_agente,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_agente INTO v_id_transaccion_agente;

    -- 11. Actualizar saldo de CUENTA en el turno del agente (si tiene turno) y en el agente permanente
    IF v_id_turno_agente IS NOT NULL THEN
        UPDATE turnos_agente
        SET saldo_cuenta_actual = saldo_cuenta_actual + p_monto,
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_turno_agente = v_id_turno_agente;
    END IF;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = saldo_cuenta_actual + p_monto,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_agente = p_id_agente_destino;

    -- 12. Registrar egreso en movimientos_caja (responsable = 'Sistema')
    INSERT INTO movimientos_caja (
        id_caja,
        id_concepto,
        id_tipo_transaccion,
        id_transaccion_agente,
        medio,
        monto_salida,
        descripcion,
        responsable,
        estado,
        created_by
    ) VALUES (
        v_id_caja_origen,
        v_id_concepto_final,
        v_id_tipo_tran_final,
        v_id_transaccion_agente,
        'EFECTIVO',
        p_monto,
        v_desc_caja,
        'Sistema',
        'ACTIVO',
        v_empleado
    ) RETURNING id_movimiento_caja INTO v_id_mov_egreso;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Traslado a cuenta realizado correctamente al agente ' || v_nombre_agente || ' (' || v_nombre_banco || ').',
        'id_movimiento_caja', v_id_mov_egreso,
        'id_transaccion_agente', v_id_transaccion_agente,
        'agente_destino', v_nombre_agente,
        'banco_destino', v_nombre_banco,
        'numero_cuenta', v_numero_cuenta,
        'nro_operacion', p_nro_operacion,
        'operador_agente', COALESCE(v_empleado_turno_nombre, 'SIN TURNO'),
        'monto', p_monto
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_traslado_cuenta_agente(UUID, BIGINT, NUMERIC, VARCHAR, TEXT, BIGINT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_registrar_traslado_cuenta_empresa (Traslado de Efectivo en Caja a Cuenta de Empresa/Asociado)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_traslado_cuenta_empresa(UUID, BIGINT, NUMERIC, VARCHAR, TEXT, BIGINT, BIGINT);

CREATE OR REPLACE FUNCTION sp_registrar_traslado_cuenta_empresa(
    p_token UUID,
    p_id_cuenta_destino BIGINT DEFAULT NULL,
    p_monto NUMERIC(12,2) DEFAULT NULL,
    p_nro_operacion VARCHAR(50) DEFAULT NULL,
    p_observaciones TEXT DEFAULT NULL,
    p_id_concepto BIGINT DEFAULT 8,
    p_id_tipo_transaccion BIGINT DEFAULT 46
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal_origen BIGINT;
    v_empresa BIGINT;
    v_nombre_empleado VARCHAR;
    v_nombre_sucursal_origen VARCHAR;
    v_id_caja_origen BIGINT;
    v_fecha_caja_origen TIMESTAMP WITH TIME ZONE;
    v_cuenta RECORD;
    v_desc_caja TEXT;
    v_desc_cuenta VARCHAR(100);
    v_id_mov_egreso BIGINT;
    v_id_transaccion_cuenta BIGINT;
    v_id_concepto_final BIGINT;
    v_id_tipo_tran_final BIGINT;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal_origen FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, (e.nombres || ' ' || e.apellidos) INTO v_empresa, v_nombre_empleado 
    FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    -- 2. Validaciones de entrada
    IF p_monto IS NULL OR p_monto <= 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El monto a trasladar debe ser mayor a 0.00.');
    END IF;

    IF p_id_cuenta_destino IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe seleccionar la cuenta corporativa destino.');
    END IF;

    -- 3. Validar caja abierta en la sucursal de origen del cajero
    SELECT id_caja, fecha_apertura INTO v_id_caja_origen, v_fecha_caja_origen 
    FROM cajas 
    WHERE id_empleado = v_empleado AND id_sucursal = v_sucursal_origen AND id_empresa = v_empresa AND estado = 'ABIERTA' 
    LIMIT 1;

    IF v_id_caja_origen IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debes tener una caja abierta en tu sucursal de origen para realizar traslados.');
    END IF;

    IF v_fecha_caja_origen::date != CURRENT_DATE THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja de origen tiene fecha distinta al día de hoy. Debe realizar el cierre respectivo antes de realizar traslados.');
    END IF;

    -- 4. Validar nombres de sucursal origen
    SELECT s.nombre INTO v_nombre_sucursal_origen 
    FROM sucursales s 
    WHERE s.id_sucursal = v_sucursal_origen AND s.id_empresa = v_empresa;

    -- 5. Obtener datos de la cuenta destino y validar que sea de la empresa y en PEN
    SELECT ce.*, b.nombre AS banco_nombre, b.abreviatura AS banco_abreviatura
    INTO v_cuenta
    FROM cuentas_empresa ce
    JOIN bancos b ON ce.id_banco = b.id_banco
    WHERE ce.id_cuenta_empresa = p_id_cuenta_destino 
      AND ce.id_empresa = v_empresa 
      AND ce.activo = true;

    IF v_cuenta.id_cuenta_empresa IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La cuenta bancaria seleccionada no existe, está inactiva o no pertenece a tu empresa.');
    END IF;

    IF v_cuenta.moneda != 'PEN' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Solo se permite realizar traslados en efectivo hacia cuentas corporativas en Soles (PEN).');
    END IF;

    -- 6. Resolver Concepto y Tipo de Transacción
    v_id_concepto_final := COALESCE(p_id_concepto, 8);
    v_id_tipo_tran_final := COALESCE(p_id_tipo_transaccion, 46);

    -- 7. Construir descripciones y observaciones
    v_desc_caja := CASE 
        WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
        THEN TRIM(p_observaciones) || ' [TRASLADO A CUENTA ASOCIADO: ' || COALESCE(v_cuenta.banco_abreviatura, v_cuenta.banco_nombre) || ' - Cta: ' || v_cuenta.numero_cuenta || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END || ']'
        ELSE 'TRASLADO A CUENTA ASOCIADO: ' || COALESCE(v_cuenta.banco_abreviatura, v_cuenta.banco_nombre) || ' - Cta: ' || v_cuenta.numero_cuenta || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END
    END;

    v_desc_cuenta := SUBSTRING(
        CASE 
            WHEN p_observaciones IS NOT NULL AND TRIM(p_observaciones) != '' 
            THEN TRIM(p_observaciones) || ' [ABONO A CUENTA DESDE CAJA ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END || ']'
            ELSE 'ABONO A CUENTA DESDE CAJA: ' || v_nombre_sucursal_origen || ' (Por: ' || v_nombre_empleado || ')' || CASE WHEN p_nro_operacion IS NOT NULL AND TRIM(p_nro_operacion) != '' THEN ' - Op: ' || TRIM(p_nro_operacion) ELSE '' END
        END
        FROM 1 FOR 100
    );

    -- 8. Registrar ingreso en transacciones_cuenta_empresa
    INSERT INTO transacciones_cuenta_empresa (
        id_cuenta_empresa,
        id_tipo_transaccion,
        fecha_tran,
        nro_cuenta,
        nro_cuenta_dest,
        nro_operacion,
        naturaleza,
        monto_ing,
        monto_sal,
        observacion,
        created_by,
        id_empresa,
        estado
    ) VALUES (
        p_id_cuenta_destino,
        v_id_tipo_tran_final,
        now(),
        v_cuenta.numero_cuenta,
        NULL,
        NULLIF(TRIM(p_nro_operacion), ''),
        'INGRESO',
        p_monto,
        0.00,
        v_desc_cuenta,
        v_empleado,
        v_empresa,
        'ACTIVO'
    ) RETURNING id_transaccion_cuenta INTO v_id_transaccion_cuenta;

    -- 9. Actualizar saldo en cuentas_empresa
    UPDATE cuentas_empresa
    SET saldo_actual = saldo_actual + p_monto,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_cuenta_empresa = p_id_cuenta_destino;

    -- 10. Registrar egreso en movimientos_caja (responsable = 'Sistema')
    INSERT INTO movimientos_caja (
        id_caja,
        id_concepto,
        id_tipo_transaccion,
        id_transaccion_cuenta,
        medio,
        monto_salida,
        descripcion,
        responsable,
        estado,
        created_by
    ) VALUES (
        v_id_caja_origen,
        v_id_concepto_final,
        v_id_tipo_tran_final,
        v_id_transaccion_cuenta,
        'EFECTIVO',
        p_monto,
        v_desc_caja,
        'Sistema',
        'ACTIVO',
        v_empleado
    ) RETURNING id_movimiento_caja INTO v_id_mov_egreso;

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Traslado a cuenta de asociado realizado correctamente (' || COALESCE(v_cuenta.banco_abreviatura, v_cuenta.banco_nombre) || ' - Cta: ' || v_cuenta.numero_cuenta || ').',
        'id_movimiento_caja', v_id_mov_egreso,
        'id_transaccion_cuenta', v_id_transaccion_cuenta,
        'banco_destino', COALESCE(v_cuenta.banco_abreviatura, v_cuenta.banco_nombre),
        'numero_cuenta', v_cuenta.numero_cuenta,
        'nro_operacion', p_nro_operacion,
        'monto', p_monto,
        'nuevo_saldo_cuenta', (v_cuenta.saldo_actual + p_monto)
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_traslado_cuenta_empresa(UUID, BIGINT, NUMERIC, VARCHAR, TEXT, BIGINT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- sp_registrar_voucher_caja (Sustento / Miniatura de Cierre de Caja)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_registrar_voucher_caja(UUID, BIGINT, VARCHAR);

CREATE OR REPLACE FUNCTION sp_registrar_voucher_caja(
    p_token UUID,
    p_id_caja BIGINT,
    p_imagen_url VARCHAR
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_caja cajas%ROWTYPE;
BEGIN
    SELECT f.id_empleado, f.id_empresa INTO v_empleado, v_empresa
    FROM fn_validar_token(p_token) f;

    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    IF v_empresa IS NULL THEN
        SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;
    END IF;

    SELECT * INTO v_caja
    FROM cajas c
    WHERE c.id_caja = p_id_caja AND c.id_empresa = v_empresa
    LIMIT 1;

    IF NOT FOUND OR v_caja.id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja especificada no existe o no pertenece a tu empresa.');
    END IF;

    -- Marcar vouchers anteriores de esta misma caja como ANULADO (inmutabilidad RN-AUD-01)
    UPDATE vouchers
    SET estado = 'ANULADO',
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_caja = p_id_caja
      AND estado = 'ACTIVO';

    -- Insertar el nuevo voucher activo
    INSERT INTO vouchers (
        id_caja,
        imagen_url,
        created_by,
        updated_by,
        estado
    ) VALUES (
        p_id_caja,
        p_imagen_url,
        v_empleado,
        v_empleado,
        'ACTIVO'
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Voucher de caja registrado exitosamente.',
        'id_caja', p_id_caja,
        'voucher_url', p_imagen_url
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('exito', false, 'mensaje', SQLERRM);
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_registrar_voucher_caja(UUID, BIGINT, VARCHAR) TO anon, authenticated;

-- ============================================================================
-- sp_listar_resumen_cajas_mes (Lista del primer al último día del mes para COffcanvas)
-- ============================================================================
DROP FUNCTION IF EXISTS sp_listar_resumen_cajas_mes(UUID, DATE, BIGINT, BIGINT);

CREATE OR REPLACE FUNCTION sp_listar_resumen_cajas_mes(
    p_token UUID,
    p_fecha DATE DEFAULT NULL,
    p_id_sucursal BIGINT DEFAULT NULL,
    p_id_caja_referencia BIGINT DEFAULT NULL
)
RETURNS TABLE (
    fecha DATE,
    id_caja BIGINT,
    saldo_inicial NUMERIC(12,2),
    saldo_final NUMERIC(12,2),
    estado VARCHAR,
    voucher_url VARCHAR
) AS $function$
DECLARE
    v_empleado BIGINT;
    v_sucursal BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_empleado_objetivo BIGINT;
    v_fecha_ref DATE;
    v_inicio_mes DATE;
    v_fin_mes DATE;
BEGIN
    SELECT f.id_empleado, f.id_sucursal INTO v_empleado, v_sucursal FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN;
    END IF;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF p_id_sucursal IS NOT NULL THEN
        v_sucursal := p_id_sucursal;
    END IF;

    v_empleado_objetivo := v_empleado;

    -- Si un Admin o Supervisor está auditando la caja de otro cajero, mostrar el resumen mensual de ese cajero
    IF p_id_caja_referencia IS NOT NULL AND v_rol IN ('ADMIN', 'SUPERVISOR') THEN
        SELECT c.id_empleado INTO v_empleado_objetivo
        FROM cajas c
        WHERE c.id_caja = p_id_caja_referencia AND c.id_empresa = v_empresa
        LIMIT 1;
        v_empleado_objetivo := COALESCE(v_empleado_objetivo, v_empleado);
    END IF;

    v_fecha_ref := COALESCE(p_fecha, CURRENT_DATE);
    v_inicio_mes := date_trunc('month', v_fecha_ref)::date;
    v_fin_mes := (date_trunc('month', v_fecha_ref) + interval '1 month - 1 day')::date;

    RETURN QUERY
    SELECT 
        d.dia::DATE AS fecha,
        c_dia.id_caja,
        COALESCE(c_dia.saldo_inicial_efectivo, 0.00)::NUMERIC(12,2) AS saldo_inicial,
        CASE
            WHEN c_dia.id_caja IS NULL THEN 0.00::NUMERIC(12,2)
            WHEN c_dia.estado = 'CERRADA' THEN COALESCE(c_dia.saldo_final_efectivo, 0.00)::NUMERIC(12,2)
            ELSE (
                COALESCE(c_dia.saldo_inicial_efectivo, 0.00) +
                COALESCE((
                    SELECT SUM(m.monto_ingreso)
                    FROM movimientos_caja m
                    WHERE m.id_caja = c_dia.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'
                ), 0.00) +
                COALESCE((
                    SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0))
                    FROM remesas r
                    WHERE r.id_empresa = c_dia.id_empresa
                      AND r.id_sucursal_origen = c_dia.id_sucursal
                      AND r.fecha_creacion::date = c_dia.fecha_apertura::date
                      AND r.estado != 'ANULADA'
                ), 0.00) -
                COALESCE((
                    SELECT SUM(m.monto_salida)
                    FROM movimientos_caja m
                    WHERE m.id_caja = c_dia.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'
                ), 0.00)
            )::NUMERIC(12,2)
        END AS saldo_final,
        COALESCE(c_dia.estado::VARCHAR, 'SIN APERTURA')::VARCHAR AS estado,
        (
            SELECT v.imagen_url::VARCHAR
            FROM vouchers v
            WHERE v.id_caja = c_dia.id_caja
              AND v.estado = 'ACTIVO'
            ORDER BY v.created_at DESC
            LIMIT 1
        ) AS voucher_url
    FROM generate_series(v_inicio_mes, v_fin_mes, '1 day'::interval) AS d(dia)
    LEFT JOIN LATERAL (
        SELECT c.*
        FROM cajas c
        WHERE c.id_empresa = v_empresa
          AND c.id_sucursal = v_sucursal
          AND c.id_empleado = v_empleado_objetivo
          AND c.fecha_apertura::date = d.dia::date
        ORDER BY (c.estado = 'ABIERTA') DESC, c.fecha_apertura DESC
        LIMIT 1
    ) c_dia ON TRUE
    ORDER BY d.dia ASC;
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_listar_resumen_cajas_mes(UUID, DATE, BIGINT, BIGINT) TO anon, authenticated;

-- ============================================================================
-- MÓDULO TORRE DE CONTROL Y SUPERVISIÓN CENTRALIZADA (RN-TOR-01 a RN-TOR-05)
-- ============================================================================

-- 1. Adecuación DDL: Límite de gaveta por sucursal y valores de arqueo
ALTER TABLE sucursales ADD COLUMN IF NOT EXISTS limite_efectivo_gaveta NUMERIC(12,2) DEFAULT 5000.00;
COMMENT ON COLUMN sucursales.limite_efectivo_gaveta IS 'Techo máximo de efectivo permitido en gaveta antes de generar alerta en Torre de Control (RN-TOR-01)';

ALTER TYPE tipo_arqueo ADD VALUE IF NOT EXISTS 'CIERRE_FORZOSO_SISTEMA';
ALTER TYPE tipo_arqueo ADD VALUE IF NOT EXISTS 'CIERRE_FORZOSO_FISICO';

-- ============================================================================
-- sp_actualizar_limite_gaveta_sucursal (RN-TOR-01)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_actualizar_limite_gaveta_sucursal(
    p_token UUID,
    p_id_sucursal BIGINT,
    p_nuevo_limite NUMERIC(12,2)
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden modificar los límites de gaveta.');
    END IF;

    IF p_nuevo_limite IS NULL OR p_nuevo_limite < 0 THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El límite de efectivo debe ser un monto válido mayor o igual a 0.00.');
    END IF;

    UPDATE sucursales
    SET limite_efectivo_gaveta = p_nuevo_limite,
        updated_at = now()
    WHERE id_sucursal = p_id_sucursal AND id_empresa = v_empresa;

    IF NOT FOUND THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La sucursal especificada no existe o no pertenece a tu empresa.');
    END IF;

    RETURN json_build_object(
        'exito', true, 
        'mensaje', 'Límite de efectivo en gaveta actualizado correctamente.',
        'id_sucursal', p_id_sucursal,
        'nuevo_limite', p_nuevo_limite
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_actualizar_limite_gaveta_sucursal(UUID, BIGINT, NUMERIC) TO anon, authenticated;

-- ============================================================================
-- sp_cerrar_caja_forzoso (RN-TOR-02, RN-TOR-03: Cierre Forzoso Administrativo)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_cerrar_caja_forzoso(
    p_token UUID,
    p_id_caja BIGINT,
    p_tipo_cierre VARCHAR,      -- 'CONTABLE_SISTEMA' | 'CONTEO_FISICO'
    p_monto_fisico NUMERIC(12,2) DEFAULT NULL,
    p_detalles JSONB DEFAULT NULL,
    p_motivo TEXT DEFAULT NULL,
    p_voucher_url TEXT DEFAULT NULL
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_admin_nombre VARCHAR;
    v_caja cajas%ROWTYPE;
    v_sucursal sucursales%ROWTYPE;
    v_id_arqueo BIGINT;
    v_ingresos_movimientos NUMERIC(12,2) := 0;
    v_ingresos_remesas NUMERIC(12,2) := 0;
    v_ingresos NUMERIC(12,2) := 0;
    v_egresos NUMERIC(12,2) := 0;
    v_saldo_sistema NUMERIC(12,2) := 0;
    v_monto_fisico_final NUMERIC(12,2) := 0;
    v_diferencia NUMERIC(12,2) := 0;
    v_tipo_arqueo VARCHAR;
    v_detalle JSONB;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol, (e.nombres || ' ' || e.apellidos)
    INTO v_empresa, v_rol, v_admin_nombre
    FROM empleados e 
    WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden ejecutar el cierre forzoso de caja.');
    END IF;

    -- 2. Validar caja
    IF p_id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Debe especificar el identificador de la caja.');
    END IF;

    SELECT * INTO v_caja 
    FROM cajas 
    WHERE id_caja = p_id_caja AND id_empresa = v_empresa AND estado = 'ABIERTA'
    LIMIT 1;

    IF v_caja.id_caja IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'La caja especificada no existe, no está abierta o no pertenece a tu empresa.');
    END IF;

    SELECT * INTO v_sucursal FROM sucursales WHERE id_sucursal = v_caja.id_sucursal;

    -- 3. Validar motivo obligatorio (RN-TOR-02)
    IF p_motivo IS NULL OR TRIM(p_motivo) = '' THEN
        RETURN json_build_object('exito', false, 'mensaje', 'El motivo del cierre forzoso por supervisión es obligatorio.');
    END IF;

    -- 4. Calcular saldo del sistema (RN-CAJ-04 / RN-CAJ-07)
    SELECT COALESCE(SUM(monto_ingreso), 0) INTO v_ingresos_movimientos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    SELECT COALESCE(SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)), 0)
    INTO v_ingresos_remesas
    FROM remesas r
    WHERE r.id_empresa = v_caja.id_empresa
      AND r.id_sucursal_origen = v_caja.id_sucursal
      AND r.fecha_creacion::date = v_caja.fecha_apertura::date
      AND r.estado != 'ANULADA'
      AND r.moneda = 'PEN';

    v_ingresos := v_ingresos_movimientos + v_ingresos_remesas;

    SELECT COALESCE(SUM(monto_salida), 0) INTO v_egresos
    FROM movimientos_caja
    WHERE id_caja = v_caja.id_caja AND medio = 'EFECTIVO' AND estado = 'ACTIVO';

    v_saldo_sistema := v_caja.saldo_inicial_efectivo + v_ingresos - v_egresos;

    -- 5. Determinar montos según modalidad (RN-TOR-03)
    IF p_tipo_cierre = 'CONTABLE_SISTEMA' THEN
        v_monto_fisico_final := v_saldo_sistema;
        v_diferencia := 0.00;
        v_tipo_arqueo := 'CIERRE_FORZOSO_SISTEMA';
    ELSIF p_tipo_cierre = 'CONTEO_FISICO' THEN
        IF p_monto_fisico IS NULL OR p_monto_fisico < 0 THEN
            RETURN json_build_object('exito', false, 'mensaje', 'Debe ingresar el monto físico contado mayor o igual a 0.00.');
        END IF;
        v_monto_fisico_final := p_monto_fisico;
        v_diferencia := v_monto_fisico_final - v_saldo_sistema;
        v_tipo_arqueo := 'CIERRE_FORZOSO_FISICO';
    ELSE
        RETURN json_build_object('exito', false, 'mensaje', 'Tipo de cierre forzoso no reconocido. Debe ser CONTABLE_SISTEMA o CONTEO_FISICO.');
    END IF;

    -- 6. Insertar cabecera de arqueo
    INSERT INTO arqueo_caja (
        id_caja,
        tipo,
        moneda,
        fecha_arqueo,
        monto_fisico_contado,
        diferencia,
        created_by
    ) VALUES (
        v_caja.id_caja,
        v_tipo_arqueo::tipo_arqueo,
        'PEN',
        now(),
        v_monto_fisico_final,
        v_diferencia,
        v_empleado
    ) RETURNING id_arqueo INTO v_id_arqueo;

    -- 7. Si hay desglose de billetes/monedas, insertar en detalle_arqueo
    IF p_tipo_cierre = 'CONTEO_FISICO' AND p_detalles IS NOT NULL AND jsonb_array_length(p_detalles) > 0 THEN
        FOR v_detalle IN SELECT * FROM jsonb_array_elements(p_detalles)
        LOOP
            IF (v_detalle->>'cantidad')::INTEGER > 0 THEN
                INSERT INTO detalle_arqueo (
                    id_arqueo,
                    denominacion,
                    cantidad,
                    subtotal,
                    created_by
                ) VALUES (
                    v_id_arqueo,
                    (v_detalle->>'denominacion')::NUMERIC(12,2),
                    (v_detalle->>'cantidad')::INTEGER,
                    (v_detalle->>'subtotal')::NUMERIC(12,2),
                    v_empleado
                );
            END IF;
        END LOOP;
    END IF;

    -- 8. Actualizar caja a CERRADA
    UPDATE cajas
    SET estado = 'CERRADA',
        fecha_cierre = now(),
        saldo_final_efectivo = v_monto_fisico_final,
        updated_by = v_empleado,
        updated_at = now()
    WHERE id_caja = v_caja.id_caja;

    -- 9. Registrar voucher/acta si se proporcionó URL
    IF p_voucher_url IS NOT NULL AND TRIM(p_voucher_url) != '' THEN
        PERFORM sp_registrar_voucher_caja(p_token, v_caja.id_caja, p_voucher_url);
    END IF;

    -- 10. Expirar PINs de la caja cerrada
    PERFORM sp_expirar_pins_turno(v_caja.id_empleado, v_caja.id_sucursal);

    -- 11. Auditoría inmutable de seguridad
    INSERT INTO auditoria_sesiones (
        id_empleado,
        id_empresa,
        evento,
        ip_address,
        nombre_pc,
        descripcion
    ) VALUES (
        v_empleado,
        v_empresa,
        'CIERRE_FORZOSO_CAJA',
        'TORRE_CONTROL',
        'ADMIN_PANEL',
        'Cierre forzoso de caja #' || v_caja.id_caja || ' en sucursal ' || v_sucursal.nombre || '. Modo: ' || p_tipo_cierre || '. Motivo: ' || p_motivo || '. Saldo Teórico: S/ ' || v_saldo_sistema || ', Saldo Físico: S/ ' || v_monto_fisico_final || ', Dif: S/ ' || v_diferencia || '. Supervisor: ' || v_admin_nombre
    );

    RETURN json_build_object(
        'exito', true,
        'mensaje', 'Caja cerrada exitosamente mediante cierre forzoso administrativo. La sucursal ha quedado desbloqueada.',
        'id_caja', v_caja.id_caja,
        'id_arqueo', v_id_arqueo,
        'tipo_cierre', p_tipo_cierre,
        'saldo_sistema', v_saldo_sistema,
        'monto_fisico', v_monto_fisico_final,
        'diferencia', v_diferencia,
        'id_sucursal', v_caja.id_sucursal,
        'nombre_sucursal', v_sucursal.nombre
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_cerrar_caja_forzoso(UUID, BIGINT, VARCHAR, NUMERIC, JSONB, TEXT, TEXT) TO anon, authenticated;

-- ============================================================================
-- sp_obtener_torre_control_cajas (RN-TOR-01, RN-TOR-05: Monitor Global Central)
-- ============================================================================
CREATE OR REPLACE FUNCTION sp_obtener_torre_control_cajas(
    p_token UUID
) RETURNS JSON AS $function$
DECLARE
    v_empleado BIGINT;
    v_empresa BIGINT;
    v_rol rol_empleado;
    v_kpis JSON;
    v_cajas JSON;
    v_traslados JSON;
    v_total_efectivo_red NUMERIC(12,2) := 0;
    v_total_sucursales INT := 0;
    v_cajas_abiertas INT := 0;
    v_cajas_cerradas INT := 0;
    v_cajas_huerfanas INT := 0;
    v_cajas_alerta_techo INT := 0;
BEGIN
    -- 1. Validar sesión
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    IF v_empleado IS NULL THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Sesión no válida o expirada.');
    END IF;

    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    IF v_rol::TEXT NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RETURN json_build_object('exito', false, 'mensaje', 'Permiso denegado. Solo administradores o supervisores pueden consultar la Torre de Control.');
    END IF;

    -- 2. Monitoreo multi-sucursal en vivo
    WITH resumen_sucursales AS (
        SELECT 
            s.id_sucursal,
            s.nombre AS nombre_sucursal,
            s.direccion,
            COALESCE(s.limite_efectivo_gaveta, 5000.00)::NUMERIC(12,2) AS limite_efectivo_gaveta,
            c.id_caja,
            c.id_empleado,
            TRIM(e.nombres || ' ' || COALESCE(e.apellidos, '')) AS cajero_nombre,
            e.numero_documento AS cajero_documento,
            c.fecha_apertura,
            c.fecha_cierre,
            COALESCE(c.saldo_inicial_efectivo, 0.00)::NUMERIC(12,2) AS saldo_inicial_efectivo,
            COALESCE(c.saldo_final_efectivo, 0.00)::NUMERIC(12,2) AS saldo_final_efectivo,
            CASE
                WHEN c.id_caja IS NULL THEN 'SIN_APERTURA'
                WHEN c.estado = 'ABIERTA' AND c.fecha_apertura::date < CURRENT_DATE THEN 'HUERFANA'
                WHEN c.estado = 'ABIERTA' THEN 'ABIERTA'
                WHEN c.estado = 'CERRADA' THEN 'CERRADA'
                ELSE c.estado::VARCHAR
            END AS estado_operativo,
            (c.estado = 'ABIERTA' AND c.fecha_apertura::date < CURRENT_DATE) AS es_huerfana,
            CASE
                WHEN c.id_caja IS NULL THEN 0.00
                WHEN c.estado = 'CERRADA' THEN COALESCE(c.saldo_final_efectivo, 0.00)
                ELSE ROUND(COALESCE(
                    (c.saldo_inicial_efectivo + 
                     COALESCE((SELECT SUM(m.monto_ingreso) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0.00) +
                     COALESCE((SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0)) 
                               FROM remesas r 
                               WHERE r.id_empresa = c.id_empresa 
                                 AND r.id_sucursal_origen = c.id_sucursal 
                                 AND r.fecha_creacion::date = c.fecha_apertura::date 
                                 AND r.estado != 'ANULADA' 
                                 AND r.moneda = 'PEN'), 0.00) -
                     COALESCE((SELECT SUM(m.monto_salida) FROM movimientos_caja m WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'), 0.00)
                    ), c.saldo_inicial_efectivo
                ), 2)::NUMERIC(12,2)
            END AS saldo_estimado_actual,
            -- Totales desglosados de la caja
            COALESCE((
                SELECT COUNT(*)::INT 
                FROM remesas r 
                WHERE r.id_empresa = c.id_empresa 
                  AND r.id_sucursal_origen = c.id_sucursal 
                  AND r.fecha_creacion::date = c.fecha_apertura::date 
                  AND r.estado != 'ANULADA'
            ), 0) AS total_remesas_count,
            COALESCE((
                SELECT SUM(COALESCE(r.monto, 0) + COALESCE(r.comision, 0) + COALESCE(r.otros_gastos, 0))::NUMERIC(12,2)
                FROM remesas r 
                WHERE r.id_empresa = c.id_empresa 
                  AND r.id_sucursal_origen = c.id_sucursal 
                  AND r.fecha_creacion::date = c.fecha_apertura::date 
                  AND r.estado != 'ANULADA' 
                  AND r.moneda = 'PEN'
            ), 0.00) AS total_remesas_monto,
            COALESCE((
                SELECT SUM(m.monto_ingreso)::NUMERIC(12,2)
                FROM movimientos_caja m 
                WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'
            ), 0.00) AS total_ingresos_movimientos,
            COALESCE((
                SELECT SUM(m.monto_salida)::NUMERIC(12,2)
                FROM movimientos_caja m 
                WHERE m.id_caja = c.id_caja AND m.medio = 'EFECTIVO' AND m.estado = 'ACTIVO'
            ), 0.00) AS total_egresos_movimientos,
            (
                SELECT v.imagen_url
                FROM vouchers v
                WHERE v.id_caja = c.id_caja AND v.estado = 'ACTIVO'
                ORDER BY v.created_at DESC
                LIMIT 1
            ) AS voucher_url
        FROM sucursales s
        LEFT JOIN LATERAL (
            SELECT c_lat.*
            FROM cajas c_lat
            WHERE c_lat.id_sucursal = s.id_sucursal 
              AND c_lat.id_empresa = s.id_empresa
              AND (c_lat.estado = 'ABIERTA' OR c_lat.fecha_apertura::date = CURRENT_DATE)
            ORDER BY (c_lat.estado = 'ABIERTA') DESC, (c_lat.fecha_apertura::date < CURRENT_DATE) DESC, c_lat.fecha_apertura DESC
            LIMIT 1
        ) c ON TRUE
        LEFT JOIN empleados e ON e.id_empleado = c.id_empleado
        WHERE s.id_empresa = v_empresa AND s.activo = true
    ),
    con_semaforo AS (
        SELECT 
            rs.*,
            CASE
                WHEN rs.limite_efectivo_gaveta > 0 
                THEN ROUND((rs.saldo_estimado_actual / rs.limite_efectivo_gaveta) * 100, 1)
                ELSE 0.0
            END AS porcentaje_ocupacion,
            CASE
                WHEN rs.estado_operativo = 'SIN_APERTURA' THEN 'INACTIVO'
                WHEN rs.saldo_estimado_actual >= rs.limite_efectivo_gaveta THEN 'CRITICO'
                WHEN rs.saldo_estimado_actual >= (rs.limite_efectivo_gaveta * 0.70) THEN 'ALERTA'
                ELSE 'NORMAL'
            END AS semaforo_techo
        FROM resumen_sucursales rs
    )
    SELECT 
        json_agg(row_to_json(cs) ORDER BY cs.es_huerfana DESC, (cs.semaforo_techo = 'CRITICO') DESC, cs.nombre_sucursal ASC),
        COUNT(*)::INT,
        COUNT(*) FILTER (WHERE cs.estado_operativo = 'ABIERTA')::INT,
        COUNT(*) FILTER (WHERE cs.estado_operativo = 'CERRADA')::INT,
        COUNT(*) FILTER (WHERE cs.es_huerfana = true)::INT,
        COUNT(*) FILTER (WHERE cs.semaforo_techo = 'CRITICO' AND cs.estado_operativo IN ('ABIERTA', 'HUERFANA'))::INT,
        COALESCE(SUM(cs.saldo_estimado_actual), 0.00)::NUMERIC(12,2)
    INTO 
        v_cajas,
        v_total_sucursales,
        v_cajas_abiertas,
        v_cajas_cerradas,
        v_cajas_huerfanas,
        v_cajas_alerta_techo,
        v_total_efectivo_red
    FROM con_semaforo cs;

    -- 3. Traslados recientes de efectivo del día (sucursal a sucursal y a cuentas)
    SELECT json_agg(t_row) INTO v_traslados
    FROM (
        SELECT 
            m.id_movimiento_caja,
            m.created_at AS fecha_hora,
            m.id_concepto,
            cpt.nombre AS concepto_nombre,
            s_orig.nombre AS sucursal_origen,
            m.monto_salida AS monto,
            m.responsable,
            m.descripcion,
            m.estado::VARCHAR AS estado,
            -- Destino según concepto
            CASE
                WHEN m.id_concepto = 7 THEN (
                    SELECT s_dest.nombre 
                    FROM movimientos_caja m_ing
                    JOIN cajas c_dest ON c_dest.id_caja = m_ing.id_caja
                    JOIN sucursales s_dest ON s_dest.id_sucursal = c_dest.id_sucursal
                    WHERE m_ing.id_concepto = 22 
                      AND m_ing.monto_ingreso = m.monto_salida
                      AND m_ing.created_at::date = m.created_at::date
                      AND m_ing.id_caja != m.id_caja
                    ORDER BY m_ing.created_at DESC LIMIT 1
                )
                WHEN m.id_concepto = 8 THEN (
                    SELECT COALESCE(b.abreviatura, b.nombre) || ' - ' || ce.numero_cuenta
                    FROM transacciones_cuenta_empresa tce
                    JOIN cuentas_empresa ce ON ce.id_cuenta_empresa = tce.id_cuenta_empresa
                    JOIN bancos b ON b.id_banco = ce.id_banco
                    WHERE tce.id_transaccion_cuenta = m.id_transaccion_cuenta
                )
                WHEN m.id_concepto = 9 THEN (
                    SELECT ab.nombre_agente || ' (' || b.abreviatura || ')'
                    FROM transacciones_agente ta
                    JOIN agentes_bancarios ab ON ab.id_agente = ta.id_agente
                    JOIN bancos b ON b.id_banco = ab.id_banco
                    WHERE ta.id_transaccion_agente = m.id_transaccion_agente
                )
                ELSE NULL
            END AS entidad_destino
        FROM movimientos_caja m
        JOIN cajas c ON c.id_caja = m.id_caja
        JOIN sucursales s_orig ON s_orig.id_sucursal = c.id_sucursal
        LEFT JOIN conceptos cpt ON cpt.id_concepto = m.id_concepto
        WHERE c.id_empresa = v_empresa
          AND m.id_concepto IN (7, 8, 9, 21)
          AND m.medio = 'EFECTIVO'
          AND m.monto_salida > 0
          AND m.created_at::date = CURRENT_DATE
        ORDER BY m.created_at DESC
        LIMIT 10
    ) t_row;

    v_kpis := json_build_object(
        'total_efectivo_red', COALESCE(v_total_efectivo_red, 0.00),
        'total_sucursales', COALESCE(v_total_sucursales, 0),
        'cajas_abiertas', COALESCE(v_cajas_abiertas, 0),
        'cajas_cerradas', COALESCE(v_cajas_cerradas, 0),
        'cajas_huerfanas', COALESCE(v_cajas_huerfanas, 0),
        'cajas_alerta_techo', COALESCE(v_cajas_alerta_techo, 0)
    );

    RETURN json_build_object(
        'exito', true,
        'kpis', v_kpis,
        'cajas', COALESCE(v_cajas, '[]'::json),
        'traslados_recientes', COALESCE(v_traslados, '[]'::json)
    );
END;
$function$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_obtener_torre_control_cajas(UUID) TO anon, authenticated;


