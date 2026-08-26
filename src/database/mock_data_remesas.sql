-- ============================================================================
-- mock_data_remesas.sql
-- Datos de prueba para el módulo de remesas y cajas (Minimo 5 filas por tabla)
-- ============================================================================

-- NOTA: Se asume que existen registros en empresas, sucursales y empleados.
-- Usaremos variables en un bloque anónimo para obtener los IDs existentes.

DO $$
DECLARE
    v_id_empresa uuid;
    v_id_sucursal_1 uuid;
    v_id_sucursal_2 uuid;
    v_id_empleado_1 uuid;
    v_id_empleado_2 uuid;
    
    -- Variables para IDs
    v_banco_1 uuid; v_banco_2 uuid; v_banco_3 uuid; v_banco_4 uuid; v_banco_5 uuid;
    v_cliente_1 uuid; v_cliente_2 uuid; v_cliente_3 uuid; v_cliente_4 uuid; v_cliente_5 uuid;
    v_tipo_tx_1 uuid; v_tipo_tx_2 uuid; v_tipo_tx_3 uuid; v_tipo_tx_4 uuid; v_tipo_tx_5 uuid;
    v_caja_1 uuid; v_caja_2 uuid; v_caja_3 uuid; v_caja_4 uuid; v_caja_5 uuid;
    v_cuenta_emp_1 uuid; v_cuenta_emp_2 uuid; v_cuenta_emp_3 uuid; v_cuenta_emp_4 uuid; v_cuenta_emp_5 uuid;
    v_turno_cta_1 uuid; v_turno_cta_2 uuid; v_turno_cta_3 uuid; v_turno_cta_4 uuid; v_turno_cta_5 uuid;
    v_agente_1 uuid; v_agente_2 uuid; v_agente_3 uuid; v_agente_4 uuid; v_agente_5 uuid;
    v_turno_agente_1 uuid; v_turno_agente_2 uuid; v_turno_agente_3 uuid; v_turno_agente_4 uuid; v_turno_agente_5 uuid;
    v_id_remesa uuid;
BEGIN
    -- 0. Obtener IDs base (asumiendo que existen)
    SELECT id_empresa INTO v_id_empresa FROM empresas LIMIT 1;
    SELECT id_sucursal INTO v_id_sucursal_1 FROM sucursales LIMIT 1;
    SELECT id_sucursal INTO v_id_sucursal_2 FROM sucursales WHERE id_sucursal != v_id_sucursal_1 LIMIT 1;
    IF v_id_sucursal_2 IS NULL THEN v_id_sucursal_2 := v_id_sucursal_1; END IF;
    SELECT id_empleado INTO v_id_empleado_1 FROM empleados LIMIT 1;
    SELECT id_empleado INTO v_id_empleado_2 FROM empleados WHERE id_empleado != v_id_empleado_1 LIMIT 1;
    IF v_id_empleado_2 IS NULL THEN v_id_empleado_2 := v_id_empleado_1; END IF;

    IF v_id_empresa IS NULL THEN
        RAISE NOTICE 'No hay empresas registradas. No se pueden generar datos.';
        RETURN;
    END IF;

    -- 1. Bancos (5 filas)
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Banco de Crédito del Perú', 'BCP', true, v_id_empleado_1) RETURNING id_banco INTO v_banco_1;
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('BBVA Continental', 'BBVA', true, v_id_empleado_1) RETURNING id_banco INTO v_banco_2;
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Interbank', 'IBK', true, v_id_empleado_1) RETURNING id_banco INTO v_banco_3;
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Scotiabank', 'SCOTIA', true, v_id_empleado_1) RETURNING id_banco INTO v_banco_4;
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Banco de la Nación', 'BN', true, v_id_empleado_1) RETURNING id_banco INTO v_banco_5;

    -- 2. Clientes (5 filas)
    INSERT INTO clientes (tipo_documento, numero_documento, nombres, apellidos, telefono, created_by) VALUES ('DNI', '11111111', 'Juan', 'Pérez García', '999888777', v_id_empleado_1) RETURNING id_cliente INTO v_cliente_1;
    INSERT INTO clientes (tipo_documento, numero_documento, nombres, apellidos, telefono, created_by) VALUES ('DNI', '22222222', 'María', 'López Castro', '988777666', v_id_empleado_1) RETURNING id_cliente INTO v_cliente_2;
    INSERT INTO clientes (tipo_documento, numero_documento, nombres, apellidos, telefono, created_by) VALUES ('CE', '000123456', 'Carlos', 'Ruiz', '977666555', v_id_empleado_1) RETURNING id_cliente INTO v_cliente_3;
    INSERT INTO clientes (tipo_documento, numero_documento, nombres, apellidos, telefono, created_by) VALUES ('DNI', '33333333', 'Ana', 'Gómez', '966555444', v_id_empleado_1) RETURNING id_cliente INTO v_cliente_4;
    INSERT INTO clientes (tipo_documento, numero_documento, nombres, apellidos, telefono, created_by) VALUES ('PASAPORTE', 'P1234567', 'John', 'Doe', '955444333', v_id_empleado_1) RETURNING id_cliente INTO v_cliente_5;

    -- 3. Cuentas de Cliente (5 filas)
    INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by) VALUES (v_cliente_1, v_banco_1, '191-11111111-0-00', v_id_empleado_1);
    INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by) VALUES (v_cliente_2, v_banco_2, '0011-0222-0200222222', v_id_empleado_1);
    INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by) VALUES (v_cliente_3, v_banco_3, '200-3000000000', v_id_empleado_1);
    INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by) VALUES (v_cliente_4, v_banco_4, '009-170-0000000000', v_id_empleado_1);
    INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by) VALUES (v_cliente_5, v_banco_5, '04-000-000000', v_id_empleado_1);

    -- 4. Billeteras Digitales (5 filas)
    INSERT INTO billeteras_digitales (id_cliente, id_banco, numero_telefono, created_by) VALUES (v_cliente_1, v_banco_1, '999888777', v_id_empleado_1);
    INSERT INTO billeteras_digitales (id_cliente, id_banco, numero_telefono, created_by) VALUES (v_cliente_2, v_banco_1, '988777666', v_id_empleado_1);
    INSERT INTO billeteras_digitales (id_cliente, id_banco, numero_telefono, created_by) VALUES (v_cliente_3, v_banco_3, '977666555', v_id_empleado_1);
    INSERT INTO billeteras_digitales (id_cliente, id_banco, numero_telefono, created_by) VALUES (v_cliente_4, v_banco_3, '966555444', v_id_empleado_1);
    INSERT INTO billeteras_digitales (id_cliente, id_banco, numero_telefono, created_by) VALUES (v_cliente_5, v_banco_1, '955444333', v_id_empleado_1);

    -- 5. Tipos de Transacción (5 filas)
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES ('Envío de Remesa (Efectivo)', 'AMBOS', 'INGRESO', 'EFECTIVO', true, v_id_empleado_1) RETURNING id_tipo_transaccion INTO v_tipo_tx_1;
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES ('Pago de Remesa (Efectivo)', 'AMBOS', 'EGRESO', 'EFECTIVO', true, v_id_empleado_1) RETURNING id_tipo_transaccion INTO v_tipo_tx_2;
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES ('Envío de Remesa (Cuenta)', 'AMBOS', 'INGRESO', 'CUENTA', true, v_id_empleado_1) RETURNING id_tipo_transaccion INTO v_tipo_tx_3;
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES ('Pago de Remesa (Cuenta)', 'AMBOS', 'EGRESO', 'CUENTA', true, v_id_empleado_1) RETURNING id_tipo_transaccion INTO v_tipo_tx_4;
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES ('Anulación Remesa (Devolución)', 'AMBOS', 'EGRESO', 'EFECTIVO', true, v_id_empleado_1) RETURNING id_tipo_transaccion INTO v_tipo_tx_5;

    -- 6. Caja Diaria (5 filas)
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_id_empleado_1, 1000.00, 0, 'ABIERTA', v_id_empleado_1) RETURNING id_caja INTO v_caja_1;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_id_empleado_2, 500.00, 0, 'ABIERTA', v_id_empleado_1) RETURNING id_caja INTO v_caja_2;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by) VALUES (v_id_empresa, v_id_sucursal_2, v_id_empleado_1, 1200.00, 0, 'ABIERTA', v_id_empleado_1) RETURNING id_caja INTO v_caja_3;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by) VALUES (v_id_empresa, v_id_sucursal_2, v_id_empleado_2, 800.00, 0, 'ABIERTA', v_id_empleado_1) RETURNING id_caja INTO v_caja_4;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, saldo_inicial_efectivo, saldo_inicial_cuenta, estado, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_id_empleado_1, 2000.00, 0, 'CERRADA', v_id_empleado_1) RETURNING id_caja INTO v_caja_5;

    -- 7. Movimientos de Caja (5 filas)
    INSERT INTO movimientos_caja (id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by) VALUES (v_caja_1, v_tipo_tx_1, 'INGRESO', 'EFECTIVO', 500.00, 'Remesa', 'Remesa 1', 'Juan', v_id_empleado_1);
    INSERT INTO movimientos_caja (id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by) VALUES (v_caja_1, v_tipo_tx_2, 'EGRESO', 'EFECTIVO', 100.00, 'Pago', 'Pago Remesa', 'Juan', v_id_empleado_1);
    INSERT INTO movimientos_caja (id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by) VALUES (v_caja_2, v_tipo_tx_1, 'INGRESO', 'EFECTIVO', 200.00, 'Remesa', 'Remesa 2', 'María', v_id_empleado_1);
    INSERT INTO movimientos_caja (id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by) VALUES (v_caja_3, v_tipo_tx_1, 'INGRESO', 'EFECTIVO', 300.00, 'Remesa', 'Remesa 3', 'Carlos', v_id_empleado_1);
    INSERT INTO movimientos_caja (id_caja, id_tipo_transaccion, naturaleza, medio, monto, categoria, descripcion, responsable, created_by) VALUES (v_caja_4, v_tipo_tx_5, 'EGRESO', 'EFECTIVO', 50.00, 'Devolución', 'Anulación', 'Ana', v_id_empleado_1);

    -- 8. Cuentas Empresa (5 filas)
    INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_banco_1, '191-EMPRESA-0-01', true, v_id_empleado_1) RETURNING id_cuenta_empresa INTO v_cuenta_emp_1;
    INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_banco_2, '0011-EMPRESA-0-02', true, v_id_empleado_1) RETURNING id_cuenta_empresa INTO v_cuenta_emp_2;
    INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_banco_3, '200-EMPRESA-0-03', true, v_id_empleado_1) RETURNING id_cuenta_empresa INTO v_cuenta_emp_3;
    INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_banco_4, '009-EMPRESA-0-04', true, v_id_empleado_1) RETURNING id_cuenta_empresa INTO v_cuenta_emp_4;
    INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_banco_5, '04-EMPRESA-0-05', true, v_id_empleado_1) RETURNING id_cuenta_empresa INTO v_cuenta_emp_5;

    -- 9. Asignación Cuenta Empleado (5 filas)
    INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by) VALUES (v_cuenta_emp_1, v_id_empleado_1, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by) VALUES (v_cuenta_emp_2, v_id_empleado_1, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by) VALUES (v_cuenta_emp_3, v_id_empleado_2, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by) VALUES (v_cuenta_emp_4, v_id_empleado_2, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by) VALUES (v_cuenta_emp_5, v_id_empleado_1, 'ACTIVO', v_id_empleado_1);

    -- 10. Turnos Cuenta Empresa (5 filas)
    INSERT INTO turnos_cuenta_empresa (id_cuenta_empresa, id_empleado_asociado, saldo_inicial, estado, created_by) VALUES (v_cuenta_emp_1, v_id_empleado_1, 5000.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_cuenta INTO v_turno_cta_1;
    INSERT INTO turnos_cuenta_empresa (id_cuenta_empresa, id_empleado_asociado, saldo_inicial, estado, created_by) VALUES (v_cuenta_emp_2, v_id_empleado_1, 3000.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_cuenta INTO v_turno_cta_2;
    INSERT INTO turnos_cuenta_empresa (id_cuenta_empresa, id_empleado_asociado, saldo_inicial, estado, created_by) VALUES (v_cuenta_emp_3, v_id_empleado_2, 1000.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_cuenta INTO v_turno_cta_3;
    INSERT INTO turnos_cuenta_empresa (id_cuenta_empresa, id_empleado_asociado, saldo_inicial, estado, created_by) VALUES (v_cuenta_emp_4, v_id_empleado_2, 2500.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_cuenta INTO v_turno_cta_4;
    INSERT INTO turnos_cuenta_empresa (id_cuenta_empresa, id_empleado_asociado, saldo_inicial, estado, created_by) VALUES (v_cuenta_emp_5, v_id_empleado_1, 8000.00, 'CERRADA', v_id_empleado_1) RETURNING id_turno_cuenta INTO v_turno_cta_5;

    -- 11. Movimientos Cuenta Empresa (5 filas)
    INSERT INTO movimientos_cuenta_empresa (id_turno_cuenta, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_cta_1, v_tipo_tx_3, 'INGRESO', 1500.00, 'Depósito clte 1', v_id_empleado_1);
    INSERT INTO movimientos_cuenta_empresa (id_turno_cuenta, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_cta_1, v_tipo_tx_4, 'EGRESO', 200.00, 'Transf clte 2', v_id_empleado_1);
    INSERT INTO movimientos_cuenta_empresa (id_turno_cuenta, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_cta_2, v_tipo_tx_3, 'INGRESO', 800.00, 'Depósito clte 3', v_id_empleado_1);
    INSERT INTO movimientos_cuenta_empresa (id_turno_cuenta, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_cta_3, v_tipo_tx_3, 'INGRESO', 500.00, 'Depósito clte 4', v_id_empleado_1);
    INSERT INTO movimientos_cuenta_empresa (id_turno_cuenta, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_cta_4, v_tipo_tx_4, 'EGRESO', 100.00, 'Transf clte 5', v_id_empleado_1);

    -- 12. Agentes Bancarios (5 filas)
    INSERT INTO agentes_bancarios (id_empresa, id_sucursal, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_banco_1, '191-AGENTE-0-01', true, v_id_empleado_1) RETURNING id_agente INTO v_agente_1;
    INSERT INTO agentes_bancarios (id_empresa, id_sucursal, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_banco_2, '0011-AGENTE-0-02', true, v_id_empleado_1) RETURNING id_agente INTO v_agente_2;
    INSERT INTO agentes_bancarios (id_empresa, id_sucursal, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_id_sucursal_2, v_banco_3, '200-AGENTE-0-03', true, v_id_empleado_1) RETURNING id_agente INTO v_agente_3;
    INSERT INTO agentes_bancarios (id_empresa, id_sucursal, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_id_sucursal_2, v_banco_4, '009-AGENTE-0-04', true, v_id_empleado_1) RETURNING id_agente INTO v_agente_4;
    INSERT INTO agentes_bancarios (id_empresa, id_sucursal, id_banco, numero_cuenta, activo, created_by) VALUES (v_id_empresa, v_id_sucursal_1, v_banco_5, '04-AGENTE-0-05', true, v_id_empleado_1) RETURNING id_agente INTO v_agente_5;

    -- 13. Asignación Agentes Sucursales (5 filas)
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES (v_agente_1, v_id_sucursal_1, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES (v_agente_2, v_id_sucursal_1, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES (v_agente_3, v_id_sucursal_2, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES (v_agente_4, v_id_sucursal_2, 'ACTIVO', v_id_empleado_1);
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES (v_agente_5, v_id_sucursal_1, 'ACTIVO', v_id_empleado_1);

    -- 14. Turnos Agente (5 filas)
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by) VALUES (v_agente_1, v_id_empleado_1, 2000.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_agente INTO v_turno_agente_1;
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by) VALUES (v_agente_2, v_id_empleado_1, 1500.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_agente INTO v_turno_agente_2;
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by) VALUES (v_agente_3, v_id_empleado_2, 3000.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_agente INTO v_turno_agente_3;
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by) VALUES (v_agente_4, v_id_empleado_2, 1200.00, 'ABIERTA', v_id_empleado_1) RETURNING id_turno_agente INTO v_turno_agente_4;
    INSERT INTO turnos_agente (id_agente, id_empleado, saldo_inicial, estado, created_by) VALUES (v_agente_5, v_id_empleado_1, 5000.00, 'CERRADA', v_id_empleado_1) RETURNING id_turno_agente INTO v_turno_agente_5;

    -- 15. Transacciones Agente (5 filas)
    INSERT INTO transacciones_agente (id_turno_agente, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_agente_1, v_tipo_tx_1, 'INGRESO', 100.00, 'Depósito', v_id_empleado_1);
    INSERT INTO transacciones_agente (id_turno_agente, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_agente_1, v_tipo_tx_2, 'EGRESO', 200.00, 'Retiro', v_id_empleado_1);
    INSERT INTO transacciones_agente (id_turno_agente, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_agente_2, v_tipo_tx_1, 'INGRESO', 300.00, 'Pago Servicio', v_id_empleado_1);
    INSERT INTO transacciones_agente (id_turno_agente, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_agente_3, v_tipo_tx_2, 'EGRESO', 50.00, 'Retiro', v_id_empleado_1);
    INSERT INTO transacciones_agente (id_turno_agente, id_tipo_transaccion, naturaleza, monto, referencia, created_by) VALUES (v_turno_agente_4, v_tipo_tx_1, 'INGRESO', 80.00, 'Depósito', v_id_empleado_1);

    -- 16. Numeración Comprobantes (5 filas)
    INSERT INTO numeracion_comprobantes (id_empresa, id_sucursal, tipo_comprobante, serie, correlativo_actual, created_by) VALUES (v_id_empresa, v_id_sucursal_1, 'BOLETA', 'B001', 0, v_id_empleado_1) ON CONFLICT DO NOTHING;
    INSERT INTO numeracion_comprobantes (id_empresa, id_sucursal, tipo_comprobante, serie, correlativo_actual, created_by) VALUES (v_id_empresa, v_id_sucursal_1, 'FACTURA', 'F001', 0, v_id_empleado_1) ON CONFLICT DO NOTHING;
    INSERT INTO numeracion_comprobantes (id_empresa, id_sucursal, tipo_comprobante, serie, correlativo_actual, created_by) VALUES (v_id_empresa, v_id_sucursal_2, 'BOLETA', 'B002', 0, v_id_empleado_1) ON CONFLICT DO NOTHING;
    INSERT INTO numeracion_comprobantes (id_empresa, id_sucursal, tipo_comprobante, serie, correlativo_actual, created_by) VALUES (v_id_empresa, v_id_sucursal_2, 'FACTURA', 'F002', 0, v_id_empleado_1) ON CONFLICT DO NOTHING;
    INSERT INTO numeracion_comprobantes (id_empresa, id_sucursal, tipo_comprobante, serie, correlativo_actual, created_by) VALUES (v_id_empresa, v_id_sucursal_1, 'RECIBO', 'R001', 0, v_id_empleado_1) ON CONFLICT DO NOTHING;

    -- 17. Remesas y Comprobantes (20 de prueba)
    FOR i IN 1..20 LOOP
        INSERT INTO remesas (id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, moneda, estado, modo_entrega, observacion, created_by)
        VALUES (
            v_id_empresa, 
            v_cliente_1, 
            v_cliente_2, 
            v_id_sucursal_1, 
            v_id_sucursal_2, 
            (i * 50.00), 
            'PEN', 
            CAST(CASE WHEN i % 3 = 0 THEN 'REGISTRADA' WHEN i % 5 = 0 THEN 'REGISTRADA' ELSE 'REGISTRADA' END AS estado_remesa),
            'EFECTIVO', 
            'Remesa de prueba ' || i, 
            v_id_empleado_1
        ) RETURNING id_remesa INTO v_id_remesa;

        UPDATE numeracion_comprobantes SET correlativo_actual = correlativo_actual + 1 WHERE id_empresa = v_id_empresa AND id_sucursal = v_id_sucursal_1 AND tipo_comprobante = 'BOLETA' AND serie = 'B001';

        INSERT INTO comprobantes (id_empresa, id_remesa, id_cliente, tipo, serie, correlativo, monto_total, estado, created_by)
        VALUES (
            v_id_empresa,
            v_id_remesa,
            v_cliente_1,
            'BOLETA',
            'B001',
            LPAD(i::text, 8, '0'),
            (i * 50.00),
            'EMITIDO',
            v_id_empleado_1
        );
    END LOOP;

END $$;
