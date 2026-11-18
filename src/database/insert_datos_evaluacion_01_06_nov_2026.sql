-- ============================================================================
-- ARCHIVO DE INSERTS: DATOS DE PRUEBA DE EVALUACIÓN (01/11/2026 AL 06/11/2026)
-- Proyecto: Panel Administrativo - Agente Bancario & Remesas
-- ============================================================================
-- Este archivo contiene las sentencias INSERT directas a las tablas evaluadas,
-- adaptadas 100% al esquema base de schema_remesas.sql (sin ALTER TABLE):
--   0. Catálogos y entidades base requeridas (conceptos, tipos_transaccion, etc.)
--   1. cajas (Apertura y Cierre diario de sucursales)
--   2. turnos_agente (Apertura y Cierre de cajeros corresponsales)
--   3. remesas (Proceso de Recepción y Pago de Remesas en PEN y USD)
--   4. remesas_fracciones (Fraccionamiento en cuotas en Soles - RN-REM-10)
--   5. movimientos_caja (Pagos de remesas en efectivo por ventanilla)
--   6. transacciones_cuenta_empresa (Movimientos corporativos y Pagos vía Asociado)
--   7. transacciones_agente (Depósitos, Retiros, Servicios y Pagos vía Agente)
--   8. arqueo_caja y detalle_arqueo (Arqueos ciegos de cierre de caja)
-- ============================================================================

-- ============================================================================
-- 0. CATÁLOGOS BASE REQUERIDOS (Si no existen previamente)
-- ============================================================================

-- 0.1 CONCEPTOS DE CAJA
INSERT INTO conceptos (nombre, naturaleza, activo, visible)
VALUES 
('PAGO DE GIRO', 'EGRESO', true, true),
('TRASLADO DE EFECTIVO-->SUCURSAL', 'EGRESO', true, true),
('PAGO DE SERVICIOS (ESPECIFICAR)', 'EGRESO', true, true),
('ALIMENTOS', 'EGRESO', true, true)
ON CONFLICT (nombre) DO NOTHING;

-- 0.2 TIPOS DE TRANSACCIÓN (Para Cuentas Empresa y Agentes Bancarios)
INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'DEPOSITO CTA ASOCIADO', 'CUENTA_EMPRESA', 'INGRESO', 'CUENTA', 'EMPRESA', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'RETIRO CTA ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'PAGO_GIRO_ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_ASOCIADO');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'DEPOSITO CLIENTES CALLE', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'RETIRO CLIENTES CALLE', 'AGENTE', 'EGRESO', 'EFECTIVO', 'AGENTE', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'PAGO DE SERVICIOS AGENTE', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre = 'PAGO DE SERVICIOS AGENTE');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'VENTA DE RECARGA DEL DIA', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre ILIKE '%RECARGA%' OR nombre = 'VENTA DE RECARGA DEL DIA');

INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
SELECT 'PAGO_GIRO_AGENTE', 'AGENTE', 'EGRESO', 'CUENTA', 'AGENTE', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_AGENTE');

-- 0.3 CLIENTES DE PRUEBA
INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '41223344', 'Juan Carlos', 'Mendoza Quispe', 'jmendoza@gmail.com', '987112233', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '41223344');

INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '42334455', 'María Elena', 'Rojas Castro', 'mrojas@gmail.com', '987223344', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '42334455');

INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '43445566', 'Pedro Luis', 'Flores Huamán', 'pflores@gmail.com', '987334455', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '43445566');

INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '44556677', 'Ana Rosa', 'Gómez Paucar', 'agomez@gmail.com', '987445566', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '44556677');

INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '45667788', 'José Antonio', 'Vargas Díaz', 'jvargas@gmail.com', '987556677', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '45667788');

INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
SELECT 'NATURAL', 'DNI', '46778899', 'Carmen Rosa', 'Torres Benítez', 'ctorres@gmail.com', '987667788', (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE numero_documento = '46778899');

-- 0.4 BANCOS, CUENTAS EMPRESA Y AGENTES BANCARIOS BASE
INSERT INTO bancos (nombre, abreviatura, activo, created_by)
SELECT 'Banco de Crédito del Perú', 'BCP', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM bancos WHERE abreviatura = 'BCP');

INSERT INTO bancos (nombre, abreviatura, activo, created_by)
SELECT 'BBVA Perú', 'BBVA', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM bancos WHERE abreviatura = 'BBVA');

INSERT INTO bancos (nombre, abreviatura, activo, created_by)
SELECT 'Interbank', 'IBK', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM bancos WHERE abreviatura = 'IBK');

INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
SELECT 
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_banco FROM bancos WHERE abreviatura = 'BCP' LIMIT 1),
    '191-99887766-0-11', 'PEN', 'CORRIENTE', 'BCP Operaciones Soles', 50000.00, 'ACTIVO', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM cuentas_empresa WHERE numero_cuenta = '191-99887766-0-11');

INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
SELECT 
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_banco FROM bancos WHERE abreviatura = 'BBVA' LIMIT 1),
    '0011-0234-0100055443', 'PEN', 'AHORROS', 'BBVA Reserva Soles', 20000.00, 'ACTIVO', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM cuentas_empresa WHERE numero_cuenta = '0011-0234-0100055443');

INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
SELECT 
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_banco FROM bancos WHERE abreviatura = 'IBK' LIMIT 1),
    '200-300400500-1', 'USD', 'CORRIENTE', 'Interbank Cuenta Dólares', 15000.00, 'ACTIVO', true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM cuentas_empresa WHERE numero_cuenta = '200-300400500-1');

INSERT INTO agentes_bancarios (nombre_agente, id_empresa, id_banco, numero_cuenta, cci_cuenta, tipo_cuenta, moneda, saldo_cuenta_actual, saldo_efectivo_actual, activo, created_by)
SELECT 
    'Agente BCP Central (Gaveta 1)',
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_banco FROM bancos WHERE abreviatura = 'BCP' LIMIT 1),
    '191-88776655-0-99',
    '002-191-0088776655099-55',
    'CORRIENTE',
    'PEN',
    10000.00, 10000.00, true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM agentes_bancarios WHERE numero_cuenta = '191-88776655-0-99');

INSERT INTO agentes_bancarios (nombre_agente, id_empresa, id_banco, numero_cuenta, cci_cuenta, tipo_cuenta, moneda, saldo_cuenta_actual, saldo_efectivo_actual, activo, created_by)
SELECT 
    'Agente BBVA Norte (Gaveta 2)',
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_banco FROM bancos WHERE abreviatura = 'BBVA' LIMIT 1),
    '0011-0456-0200088991',
    '011-456-000200088991-33',
    'AHORROS',
    'PEN',
    12000.00, 4000.00, true, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM agentes_bancarios WHERE numero_cuenta = '0011-0456-0200088991');

INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by)
SELECT 
    (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '191-88776655-0-99' LIMIT 1),
    (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
    'ACTIVO',
    (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (
    SELECT 1 FROM asignacion_agentes_sucursales 
    WHERE id_agente = (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '191-88776655-0-99' LIMIT 1)
);

INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by)
SELECT 
    (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '0011-0456-0200088991' LIMIT 1),
    COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
    'ACTIVO',
    (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1)
WHERE NOT EXISTS (
    SELECT 1 FROM asignacion_agentes_sucursales 
    WHERE id_agente = (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '0011-0456-0200088991' LIMIT 1)
);

-- ============================================================================
-- 1. TABLA: cajas (Jornadas del 01/11/2026 al 06/11/2026)
-- ============================================================================
-- 01/11 al 05/11: CERRADAS | 06/11: ABIERTAS en Sede Central y Sede Norte
INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
VALUES
-- Día 01/11/2026
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-01 08:30:00', '2026-11-01 18:30:00', 2000.00, 2450.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-01 08:30:00', '2026-11-01 18:30:00', 1500.00, 1920.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 02/11/2026
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-02 08:30:00', '2026-11-02 18:30:00', 2450.00, 3100.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-02 08:30:00', '2026-11-02 18:30:00', 1920.00, 1450.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 03/11/2026
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-03 08:30:00', '2026-11-03 18:30:00', 3100.00, 4200.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-03 08:30:00', '2026-11-03 18:30:00', 1450.00, 1050.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 04/11/2026
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-04 08:30:00', '2026-11-04 18:30:00', 4200.00, 2900.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-04 08:30:00', '2026-11-04 18:30:00', 1050.00, 2150.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 05/11/2026
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-05 08:30:00', '2026-11-05 18:30:00', 2900.00, 3850.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-05 08:30:00', '2026-11-05 18:30:00', 2150.00, 2400.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 06/11/2026 (Jornada Activa de Hoy - ABIERTAS para pruebas en vivo)
((SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-06 08:30:00', NULL, 3850.00, NULL, 'ABIERTA', (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-06 08:30:00', NULL, 2400.00, NULL, 'ABIERTA', (SELECT id_empleado FROM empleados LIMIT 1));

-- ============================================================================
-- 2. TABLA: turnos_agente (Jornadas del 01/11/2026 al 06/11/2026)
-- ============================================================================
INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
VALUES
-- Día 01/11/2026
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-01 08:30:00', '2026-11-01 18:30:00', 10000.00, 9800.00, 10000.00, 10200.00, 9800.00, 10200.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-01 08:30:00', '2026-11-01 18:30:00', 12000.00, 12180.00, 4000.00, 3820.00, 12180.00, 3820.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 02/11/2026
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-02 08:30:00', '2026-11-02 18:30:00', 9800.00, 8000.00, 10200.00, 11400.00, 8000.00, 11400.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-02 08:30:00', '2026-11-02 18:30:00', 12180.00, 13030.00, 3820.00, 2970.00, 13030.00, 2970.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 03/11/2026
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-03 08:30:00', '2026-11-03 18:30:00', 8000.00, 9920.00, 11400.00, 9480.00, 9920.00, 9480.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-03 08:30:00', '2026-11-03 18:30:00', 13030.00, 12430.00, 2970.00, 3570.00, 12430.00, 3570.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 04/11/2026
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-04 08:30:00', '2026-11-04 18:30:00', 9920.00, 8720.00, 9480.00, 10680.00, 8720.00, 10680.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-04 08:30:00', '2026-11-04 18:30:00', 12430.00, 13450.00, 3570.00, 2550.00, 13450.00, 2550.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 05/11/2026
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-05 08:30:00', '2026-11-05 18:30:00', 8720.00, 9820.00, 10680.00, 9580.00, 9820.00, 9580.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-05 08:30:00', '2026-11-05 18:30:00', 13450.00, 13700.00, 2550.00, 2300.00, 13700.00, 2300.00, 'CERRADA', (SELECT id_empleado FROM empleados LIMIT 1)),

-- Día 06/11/2026 (Jornada Activa de Hoy - ABIERTAS para pruebas en vivo)
((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1), (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), '2026-11-06 08:30:00', NULL, 9820.00, NULL, 9580.00, NULL, 10800.00, 9200.00, 'ABIERTA', (SELECT id_empleado FROM empleados LIMIT 1)),
(COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)), (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), '2026-11-06 08:30:00', NULL, 13700.00, NULL, 2300.00, NULL, 12350.00, 3650.00, 'ABIERTA', (SELECT id_empleado FROM empleados LIMIT 1));

-- ============================================================================
-- 3. TABLA: remesas (Operaciones de Recepción y Pago del 01/11 al 06/11/2026)
-- ============================================================================
INSERT INTO remesas (
    codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino,
    monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, estado, modo_entrega, origen_pago,
    id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, nro_operacion, observacion
) VALUES
-- DÍA 01/11/2026
('REM0111A', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 800.00, 15.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 '2026-11-01 09:15:00', '2026-11-01 11:30:00', NULL, 'Giro familiar pagado en ventanilla Sede Norte'),

('REM0111B', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 1200.00, 20.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-01 10:45:00', '2026-11-01 14:00:00', NULL, 'Envío comercial pagado en ventanilla Central'),

('REM0111C', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 450.00, 10.00, 0.00, 'PEN', 'PEN', 1.0000, 'REGISTRADA', 'EFECTIVO', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), NULL,
 '2026-11-01 16:20:00', NULL, NULL, 'Giro pendiente de cobro'),

-- DÍA 02/11/2026
('REM0211A', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 500.00, 10.00, 0.00, 'USD', 'PEN', 3.7500, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 '2026-11-02 09:30:00', '2026-11-02 12:15:00', NULL, 'Giro en USD pagado en Soles al TC 3.75 (S/ 1,875.00)'),

('REM0211B', (SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 4 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 5 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 1500.00, 25.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-02 10:10:00', '2026-11-02 11:45:00', 'BCP-REM-0202', 'Pago liquidado desde cuenta corporativa BCP'),

('REM0211C', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 600.00, 12.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'BILLETERA_DIGITAL', 'AGENTE',
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 '2026-11-02 11:00:00', '2026-11-02 13:20:00', 'AG-REM-0203', 'Pago liquidado desde cuenta POS Agente / Yape'),

('REM0211D', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 4 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 950.00, 18.00, 0.00, 'PEN', 'PEN', 1.0000, 'REGISTRADA', 'EFECTIVO', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), NULL,
 '2026-11-02 15:30:00', NULL, NULL, 'Giro pendiente de cobro en Sede Norte'),

-- DÍA 03/11/2026
('REM0311A', (SELECT id_empresa FROM empresas LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 4 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 3000.00, 45.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-03 09:15:00', '2026-11-04 10:15:00', NULL, 'Remesa fraccionada en 2 cuotas de S/ 1,500.00 (RN-REM-10)'),

('REM0311B', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 5 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 350.00, 8.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 '2026-11-03 11:20:00', '2026-11-03 14:10:00', NULL, 'Giro cancelado en ventanilla'),

('REM0311C', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 180.00, 5.00, 0.00, 'USD', 'USD', 1.0000, 'REGISTRADA', 'EFECTIVO', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), NULL,
 '2026-11-03 12:00:00', NULL, NULL, 'Giro en Dólares para entrega en Dólares (RN-REM-10)'),

('REM0311D', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 2200.00, 35.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-03 10:30:00', '2026-11-03 13:00:00', 'BBVA-REM-0304', 'Pago liquidado desde cuenta corporativa BBVA'),

-- DÍA 04/11/2026
('REM0411A', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 1800.00, 28.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 '2026-11-04 09:10:00', '2026-11-04 12:30:00', NULL, 'Giro comercial entregado en ventanilla Norte'),

('REM0411B', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 4 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 650.00, 12.00, 0.00, 'PEN', 'PEN', 1.0000, 'REGISTRADA', 'EFECTIVO', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1), NULL,
 '2026-11-04 11:45:00', NULL, NULL, 'Giro pendiente de cobro en Sede Central'),

('REM0411C', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1), COALESCE((SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 5 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1)),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 1100.00, 18.00, 0.00, 'PEN', 'PEN', 1.0000, 'REGISTRADA', 'BILLETERA_DIGITAL', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), NULL,
 '2026-11-04 15:10:00', NULL, NULL, 'Giro programado para abono por billetera digital'),

-- DÍA 05/11/2026
('REM0511A', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 1600.00, 25.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-05 09:40:00', '2026-11-05 11:20:00', 'BCP-REM-0501', 'Liquidado vía cuenta bancaria asociada BCP'),

('REM0511B', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 700.00, 14.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-05 11:15:00', '2026-11-05 14:40:00', NULL, 'Giro en efectivo liquidado'),

-- DÍA 06/11/2026 (Jornada Activa de Hoy)
('REM0611A', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 2 LIMIT 1),
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1), COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)),
 850.00, 15.00, 0.00, 'PEN', 'PEN', 1.0000, 'REGISTRADA', 'EFECTIVO', NULL,
 NULL, (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1), NULL,
 '2026-11-06 09:05:00', NULL, NULL, 'Giro registrado en Sede Central pendiente de pago'),

('REM0611B', (SELECT id_empresa FROM empresas LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 1 LIMIT 1), (SELECT id_cliente FROM clientes ORDER BY id_cliente ASC OFFSET 3 LIMIT 1),
 COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 1200.00, 20.00, 0.00, 'PEN', 'PEN', 1.0000, 'COBRADA', 'EFECTIVO', 'EFECTIVO',
 (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado DESC LIMIT 1),
 (SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1),
 '2026-11-06 09:50:00', '2026-11-06 10:45:00', NULL, 'Giro pagado en ventanilla Central esta mañana')
ON CONFLICT (codigo_remesa) DO NOTHING;

-- ============================================================================
-- 4. TABLA: remesas_fracciones (Fraccionamiento en cuotas - RN-REM-10)
-- ============================================================================
INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado, fecha_pago)
SELECT (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A'), 1, 1500.00, 'PAGADA', '2026-11-03 11:00:00'
WHERE NOT EXISTS (SELECT 1 FROM remesas_fracciones WHERE id_remesa = (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A') AND numero_parte = 1);

INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado, fecha_pago)
SELECT (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A'), 2, 1500.00, 'PAGADA', '2026-11-04 10:15:00'
WHERE NOT EXISTS (SELECT 1 FROM remesas_fracciones WHERE id_remesa = (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A') AND numero_parte = 2);

-- ============================================================================
-- 5. TABLA: movimientos_caja (Pagos de Remesas por Ventanilla)
-- ============================================================================
INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
VALUES
-- Pago de REM0111A en Sede Norte el 01/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 800.00, 'Pago de remesa REM0111A', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0111A'), '2026-11-01 11:30:00'),

-- Pago de REM0111B en Sede Central el 01/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1200.00, 'Pago de remesa REM0111B', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0111B'), '2026-11-01 14:00:00'),

-- Pago de REM0211A en Sede Norte el 02/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-02 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1875.00, 'Pago remesa USD convertida a Soles REM0211A', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0211A'), '2026-11-02 12:15:00'),

-- Pago cuota 1 de REM0311A en Sede Central el 03/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-03 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1500.00, 'Pago fraccionario cuota 1 remesa REM0311A', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A'), '2026-11-03 11:00:00'),

-- Pago de REM0311B en Sede Norte el 03/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-03 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 350.00, 'Pago de remesa REM0311B', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311B'), '2026-11-03 14:10:00'),

-- Pago cuota 2 de REM0311A en Sede Central el 04/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-04 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1500.00, 'Pago saldo final cuota 2 remesa REM0311A', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311A'), '2026-11-04 10:15:00'),

-- Pago de REM0411A en Sede Norte el 04/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-04 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1800.00, 'Pago de remesa REM0411A', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0411A'), '2026-11-04 12:30:00'),

-- Pago de REM0511B en Sede Central el 05/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 700.00, 'Pago de remesa REM0511B', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0511B'), '2026-11-05 14:40:00'),

-- Pago de REM0611B en Sede Central hoy 06/11
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-06 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 COALESCE((SELECT id_concepto FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' LIMIT 1), (SELECT id_concepto FROM conceptos LIMIT 1)),
 'EFECTIVO', NULL, 1200.00, 'Pago de remesa REM0611B', 'SISTEMA', (SELECT id_empleado FROM empleados LIMIT 1),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0611B'), '2026-11-06 10:45:00');

-- ============================================================================
-- 6. TABLA: transacciones_cuenta_empresa (Movimientos Cuentas Empresa)
-- ============================================================================
INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, id_remesa, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
VALUES
-- 01/11/2026: Aporte de capital operativo
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-01 09:00:00', 'BCP-0111-901', 'INGRESO', 10000.00, NULL, 'Aporte de capital operativo en cuenta corriente BCP', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 01/11/2026: Pago de servicios corporativos
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-01 12:15:00', 'BBVA-0111-402', 'EGRESO', NULL, 350.00, 'Pago servicio corporativo internet Sedes', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Abono mayorista Los Andes SAC
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-02 10:00:00', 'BCP-0211-501', 'INGRESO', 8500.00, NULL, 'Abono cliente mayorista Distribuidora Los Andes', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Pago de Remesa REM0211B desde BCP Soles
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0211B'), '2026-11-02 11:45:00', 'BCP-REM-0202', 'EGRESO', NULL, 1500.00, 'Pago de remesa REM0211B', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Mantenimiento mensual de cuenta BBVA
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-02 14:30:00', 'BBVA-0211-105', 'EGRESO', NULL, 45.00, 'Comisión bancaria mantenimiento mensual', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Transferencia en Dólares recibida
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'USD' LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-03 10:15:00', 'IBK-0311-701', 'INGRESO', 6200.00, NULL, 'Transferencia cobro factura en dólares proveedor', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Pago de Remesa REM0311D desde BBVA Soles
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0311D'), '2026-11-03 13:00:00', 'BBVA-REM-0304', 'EGRESO', NULL, 2200.00, 'Pago de remesa REM0311D', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Adelanto de remuneración a personal
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-03 16:30:00', 'BCP-0311-920', 'EGRESO', NULL, 800.00, 'Adelanto de sueldo personal de ventanilla', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 04/11/2026: Depósito de recaudación ventanilla en BCP
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-04 11:30:00', 'BCP-0411-881', 'INGRESO', 4000.00, NULL, 'Depósito bancario de recaudación por ventanilla', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 04/11/2026: Pago tributario SUNAT
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-04 15:40:00', 'BBVA-0411-990', 'EGRESO', NULL, 1450.00, 'Pago tributario SUNAT pago a cuenta renta', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Pago de Remesa REM0511A desde BCP Soles
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0511A'), '2026-11-05 11:20:00', 'BCP-REM-0501', 'EGRESO', NULL, 1600.00, 'Pago de remesa REM0511A', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Liquidación interbancaria de fondos
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-05 10:00:00', 'BCP-0511-303', 'INGRESO', 12000.00, NULL, 'Liquidación interbancaria de fondos corporativos', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Pago a proveedor de insumos de oficina
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' OR nombre = 'RETIRO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-05 15:30:00', 'BBVA-0511-212', 'EGRESO', NULL, 620.00, 'Pago proveedor papelería y útiles de oficina', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 06/11/2026: Transferencia de capital matutina hoy
(COALESCE((SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1), (SELECT id_cuenta_empresa FROM cuentas_empresa LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' OR nombre = 'DEPOSITO CTA ASOCIADO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('CUENTA_EMPRESA', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-06 09:20:00', 'BCP-0611-101', 'INGRESO', 5000.00, NULL, 'Transferencia bancaria recibida para capital del día', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO');

-- ============================================================================
-- 7. TABLA: transacciones_agente (Movimientos de Agentes Bancarios)
-- Esquema base estricto: sin columnas calculadas/extendidas
-- ============================================================================
INSERT INTO transacciones_agente (
    id_turno_agente, id_agente, id_tipo_transaccion, id_remesa, fecha_tran, 
    nro_operacion, naturaleza, monto_ing, monto_sal, impacto_saldo, observacion, created_by, id_empresa, estado
) VALUES
-- 01/11/2026: Depósito BCP Central (+Efectivo, -Cuenta)
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-01 10:00:00', 'OP-BCP-101', 'EGRESO', 0.00, 500.00, 'EFECTIVO', 'Depósito en efectivo a cuenta BCP cliente calle', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 01/11/2026: Retiro BCP Central (-Efectivo, +Cuenta)
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-01 11:30:00', 'OP-BCP-102', 'INGRESO', 300.00, 0.00, 'EFECTIVO', 'Retiro de efectivo cajero corresponsal BCP', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 01/11/2026: Recaudación Sedapal en BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre = 'PAGO DE SERVICIOS AGENTE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-01 15:20:00', 'OP-BBVA-101', 'EGRESO', 0.00, 180.00, 'EFECTIVO', 'Recaudación recibo Sedapal cliente calle', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Pago de Remesa REM0211C vía Agente BCP
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-02 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_AGENTE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 (SELECT id_remesa FROM remesas WHERE codigo_remesa = 'REM0211C'), '2026-11-02 13:20:00', 'AG-REM-0203', 'EGRESO', 0.00, 600.00, 'CUENTA', 'Pago remesa REM0211C desde saldo POS Agente', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Depósito BCP Central
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-02 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-02 11:15:00', 'OP-BCP-201', 'EGRESO', 0.00, 1200.00, 'EFECTIVO', 'Depósito en efectivo cajero BCP Central', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Retiro BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-02 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-02 12:40:00', 'OP-BBVA-201', 'INGRESO', 800.00, 0.00, 'EFECTIVO', 'Retiro de efectivo cajero BBVA Norte', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 02/11/2026: Recarga telefónica Claro
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-02 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RECARGA%' OR nombre = 'VENTA DE RECARGA DEL DIA' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-02 16:00:00', 'OP-BBVA-202', 'EGRESO', 0.00, 50.00, 'EFECTIVO', 'Recarga virtual Claro cliente', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Depósito BCP Central
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-03 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-03 10:45:00', 'OP-BCP-301', 'EGRESO', 0.00, 1500.00, 'EFECTIVO', 'Depósito en efectivo BCP cliente calle', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Recaudación Luz del Sur en BCP
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-03 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre = 'PAGO DE SERVICIOS AGENTE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-03 12:30:00', 'OP-BCP-302', 'EGRESO', 0.00, 420.00, 'EFECTIVO', 'Pago de servicio Luz del Sur cliente', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 03/11/2026: Retiro BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-03 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-03 14:15:00', 'OP-BBVA-301', 'INGRESO', 600.00, 0.00, 'EFECTIVO', 'Retiro cajero BBVA cliente calle', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 04/11/2026: Retiro BCP Central
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-04 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-04 10:50:00', 'OP-BCP-401', 'INGRESO', 1200.00, 0.00, 'EFECTIVO', 'Retiro de efectivo cajero BCP Central', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 04/11/2026: Depósito BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-04 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-04 12:10:00', 'OP-BBVA-401', 'EGRESO', 0.00, 900.00, 'EFECTIVO', 'Depósito en efectivo cajero BBVA Norte', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 04/11/2026: Recaudación Entel en BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-04 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre = 'PAGO DE SERVICIOS AGENTE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-04 16:30:00', 'OP-BBVA-402', 'EGRESO', 0.00, 120.00, 'EFECTIVO', 'Recaudación recibo Entel postpago', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Depósito BCP Central
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-05 11:00:00', 'OP-BCP-501', 'EGRESO', 0.00, 2100.00, 'EFECTIVO', 'Depósito en efectivo BCP cliente calle', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Retiro BCP Central
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-05 13:45:00', 'OP-BCP-502', 'INGRESO', 1000.00, 0.00, 'EFECTIVO', 'Retiro de efectivo cajero BCP', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 05/11/2026: Recaudación Movistar en BBVA Norte
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre = 'PAGO DE SERVICIOS AGENTE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-05 15:20:00', 'OP-BBVA-501', 'EGRESO', 0.00, 250.00, 'EFECTIVO', 'Pago recibo Movistar fibra óptica', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 06/11/2026: Depósito BCP hoy
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-06 08:30:00' AND id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre = 'DEPOSITO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'INGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-06 09:40:00', 'OP-BCP-601', 'EGRESO', 0.00, 800.00, 'EFECTIVO', 'Depósito en efectivo ventanilla BCP hoy', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO'),

-- 06/11/2026: Retiro BBVA hoy
(COALESCE((SELECT id_turno_agente FROM turnos_agente WHERE fecha_apertura = '2026-11-06 08:30:00' AND id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)) LIMIT 1), (SELECT id_turno_agente FROM turnos_agente ORDER BY id_turno_agente ASC LIMIT 1)),
 COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1)),
 COALESCE((SELECT id_tipo_transaccion FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre = 'RETIRO CLIENTES CALLE' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion WHERE modulo_aplica IN ('AGENTE', 'AMBOS') AND naturaleza = 'EGRESO' LIMIT 1), (SELECT id_tipo_transaccion FROM tipos_transaccion LIMIT 1)),
 NULL, '2026-11-06 10:15:00', 'OP-BBVA-601', 'INGRESO', 400.00, 0.00, 'EFECTIVO', 'Retiro de efectivo ventanilla BBVA hoy', (SELECT id_empleado FROM empleados LIMIT 1), (SELECT id_empresa FROM empresas LIMIT 1), 'ACTIVO');

-- ============================================================================
-- 8. TABLAS: arqueo_caja y detalle_arqueo (Cierres de Caja Física)
-- ============================================================================
INSERT INTO arqueo_caja (id_caja, tipo, moneda, fecha_arqueo, monto_fisico_contado, diferencia, created_by)
VALUES
-- Arqueo Caja Central 01/11 (S/ 2,450.00)
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 'CIERRE_TURNO', 'PEN', '2026-11-01 18:30:00', 2450.00, 0.00, (SELECT id_empleado FROM empleados LIMIT 1)),
-- Arqueo Caja Norte 01/11 (S/ 1,920.00)
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-01 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 'CIERRE_TURNO', 'PEN', '2026-11-01 18:30:00', 1920.00, 0.00, (SELECT id_empleado FROM empleados LIMIT 1)),
-- Arqueo Caja Central 05/11 (S/ 3,850.00)
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_sucursal = (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 'CIERRE_TURNO', 'PEN', '2026-11-05 18:30:00', 3850.00, 0.00, (SELECT id_empleado FROM empleados LIMIT 1)),
-- Arqueo Caja Norte 05/11 (S/ 2,400.00)
(COALESCE((SELECT id_caja FROM cajas WHERE fecha_apertura = '2026-11-05 08:30:00' AND id_sucursal = COALESCE((SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC OFFSET 1 LIMIT 1), (SELECT id_sucursal FROM sucursales ORDER BY id_sucursal ASC LIMIT 1)) LIMIT 1), (SELECT id_caja FROM cajas ORDER BY id_caja ASC LIMIT 1)),
 'CIERRE_TURNO', 'PEN', '2026-11-05 18:30:00', 2400.00, 0.00, (SELECT id_empleado FROM empleados LIMIT 1));

-- Desglose de billetes del arqueo
INSERT INTO detalle_arqueo (id_arqueo, denominacion, cantidad, subtotal, created_by)
VALUES
-- Detalle Central 01/11: 20 billetes de 100 + 8 billetes de 50 + 5 billetes de 10 = S/ 2,450.00
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo ASC LIMIT 1), 100.00, 20, 2000.00, (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo ASC LIMIT 1), 50.00, 8, 400.00, (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo ASC LIMIT 1), 10.00, 5, 50.00, (SELECT id_empleado FROM empleados LIMIT 1)),

-- Detalle Norte 01/11: 15 billetes de 100 + 8 billetes de 50 + 2 billetes de 10 = S/ 1,920.00
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo DESC LIMIT 1), 100.00, 15, 1500.00, (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo DESC LIMIT 1), 50.00, 8, 400.00, (SELECT id_empleado FROM empleados LIMIT 1)),
((SELECT id_arqueo FROM arqueo_caja WHERE fecha_arqueo = '2026-11-01 18:30:00' ORDER BY id_arqueo DESC LIMIT 1), 10.00, 2, 20.00, (SELECT id_empleado FROM empleados LIMIT 1));

-- ============================================================================
-- 9. ACTUALIZACIÓN DE SALDOS ACTUALES EN TIEMPO REAL
-- ============================================================================
UPDATE cuentas_empresa
SET saldo_actual = 57400.00, updated_at = NOW()
WHERE id_cuenta_empresa = (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC LIMIT 1);

UPDATE cuentas_empresa
SET saldo_actual = 20385.00, updated_at = NOW()
WHERE id_cuenta_empresa = (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'PEN' ORDER BY id_cuenta_empresa ASC OFFSET 1 LIMIT 1);

UPDATE cuentas_empresa
SET saldo_actual = 21200.00, updated_at = NOW()
WHERE id_cuenta_empresa = (SELECT id_cuenta_empresa FROM cuentas_empresa WHERE moneda = 'USD' LIMIT 1);

UPDATE agentes_bancarios
SET saldo_cuenta_actual = 10800.00, saldo_efectivo_actual = 9200.00, updated_at = NOW()
WHERE id_agente = (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1);

UPDATE agentes_bancarios
SET saldo_cuenta_actual = 12350.00, saldo_efectivo_actual = 3650.00, updated_at = NOW()
WHERE id_agente = COALESCE((SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC OFFSET 1 LIMIT 1), (SELECT id_agente FROM agentes_bancarios ORDER BY id_agente ASC LIMIT 1));

-- ============================================================================
-- 10. METAS MENSUALES DE AGENTES CORRESPONSALES (NOVIEMBRE 2026)
-- ============================================================================
INSERT INTO metas_agente (id_empresa, id_agente, anio, mes, meta_movimientos, created_by, updated_by)
SELECT 
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '191-88776655-0-99' LIMIT 1),
    2026,
    11,
    20, -- Meta mensual de 20 operaciones para Agente BCP Central
    (SELECT id_empleado FROM empleados LIMIT 1),
    (SELECT id_empleado FROM empleados LIMIT 1)
ON CONFLICT (id_agente, anio, mes) 
DO UPDATE SET meta_movimientos = EXCLUDED.meta_movimientos, updated_at = NOW();

INSERT INTO metas_agente (id_empresa, id_agente, anio, mes, meta_movimientos, created_by, updated_by)
SELECT 
    (SELECT id_empresa FROM empresas LIMIT 1),
    (SELECT id_agente FROM agentes_bancarios WHERE numero_cuenta = '0011-0456-0200088991' LIMIT 1),
    2026,
    11,
    15, -- Meta mensual de 15 operaciones para Agente BBVA Norte
    (SELECT id_empleado FROM empleados LIMIT 1),
    (SELECT id_empleado FROM empleados LIMIT 1)
ON CONFLICT (id_agente, anio, mes) 
DO UPDATE SET meta_movimientos = EXCLUDED.meta_movimientos, updated_at = NOW();

