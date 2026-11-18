-- ============================================================================
-- SCRIPT DE DATOS DE PRUEBA: SEMANA 01/11/2026 AL 06/11/2026
-- Proyecto: Panel Administrativo - Agente Bancario & Remesas
-- ============================================================================
-- Este script es completamente idempotente, autocontenido y listo para
-- ejecutarse directamente en el Editor SQL de Supabase.
-- 
-- Cobertura de Dominios:
--   1. Proceso de Recepción de Remesas (Soles y Dólares, diversas modalidades)
--   2. Proceso de Pago de Remesas (Efectivo en caja, Desde Asociado, Desde Agente, Fracciones)
--   3. Movimientos de Cuentas Empresa (Abonos, Pagos, Traslados, 24/7)
--   4. Movimientos de Agentes Bancarios (Depósitos, Retiros, Servicios, Doble Impacto)
--   5. Cajas Diarias y Turnos de Agente (Cerradas del 01 al 05, ABIERTAS el 06 para pruebas)
-- ============================================================================

DO $$
DECLARE
    -- Variables maestras
    v_id_empresa BIGINT;
    v_id_suc_central BIGINT;
    v_id_suc_norte BIGINT;
    v_id_admin BIGINT;
    v_id_cajero_central BIGINT;
    v_id_cajero_norte BIGINT;
    
    -- Bancos y Billeteras
    v_id_banco_bcp BIGINT;
    v_id_banco_bbva BIGINT;
    v_id_banco_ibk BIGINT;
    v_id_billetera_yape BIGINT;
    v_id_billetera_plin BIGINT;
    
    -- Cuentas Empresa
    v_id_cta_bcp BIGINT;
    v_id_cta_bbva BIGINT;
    v_id_cta_ibk_usd BIGINT;
    
    -- Agentes Bancarios
    v_id_agente_bcp BIGINT;
    v_id_agente_bbva BIGINT;
    
    -- Clientes
    v_cli_juan BIGINT;
    v_cli_maria BIGINT;
    v_cli_carlos BIGINT;
    v_cli_lucia BIGINT;
    v_cli_andes BIGINT;
    v_cli_starosa BIGINT;

    -- Conceptos de Caja
    v_cpt_pago_giro BIGINT;
    v_cpt_traslado_suc BIGINT;
    v_cpt_servicios BIGINT;
    v_cpt_alimentos BIGINT;
    
    -- Tipos de Transacción
    v_tt_dep_agente BIGINT;
    v_tt_ret_agente BIGINT;
    v_tt_serv_agente BIGINT;
    v_tt_rec_agente BIGINT;
    v_tt_pago_remesa_asoc BIGINT;
    v_tt_pago_remesa_agen BIGINT;
    v_tt_dep_asoc BIGINT;
    v_tt_ret_asoc BIGINT;

    -- Variables de control de turnos y transacciones
    v_caja_c_01 BIGINT; v_caja_n_01 BIGINT; v_turno_bcp_01 BIGINT; v_turno_bbva_01 BIGINT;
    v_caja_c_02 BIGINT; v_caja_n_02 BIGINT; v_turno_bcp_02 BIGINT; v_turno_bbva_02 BIGINT;
    v_caja_c_03 BIGINT; v_caja_n_03 BIGINT; v_turno_bcp_03 BIGINT; v_turno_bbva_03 BIGINT;
    v_caja_c_04 BIGINT; v_caja_n_04 BIGINT; v_turno_bcp_04 BIGINT; v_turno_bbva_04 BIGINT;
    v_caja_c_05 BIGINT; v_caja_n_05 BIGINT; v_turno_bcp_05 BIGINT; v_turno_bbva_05 BIGINT;
    v_caja_c_06 BIGINT; v_caja_n_06 BIGINT; v_turno_bcp_06 BIGINT; v_turno_bbva_06 BIGINT;

    v_rem_id BIGINT;
    v_frac1_id BIGINT;
    v_frac2_id BIGINT;
    v_tce_id BIGINT;
    v_tag_id BIGINT;
    v_arq_id BIGINT;
BEGIN
    RAISE NOTICE '============================================================';
    RAISE NOTICE 'INICIANDO INSERCIÓN DE DATOS DE PRUEBA: 01/11/2026 - 06/11/2026';
    RAISE NOTICE '============================================================';

    -- ------------------------------------------------------------------------
    -- 0. COMPATIBILIDAD DE ESQUEMA (COLUMNAS EXTENDIDAS)
    -- ------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transacciones_agente' AND column_name = 'monto_cuenta_ing') THEN
        ALTER TABLE transacciones_agente ADD COLUMN monto_cuenta_ing NUMERIC(12,2) DEFAULT 0.00;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transacciones_agente' AND column_name = 'monto_cuenta_sal') THEN
        ALTER TABLE transacciones_agente ADD COLUMN monto_cuenta_sal NUMERIC(12,2) DEFAULT 0.00;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transacciones_agente' AND column_name = 'monto_efectivo_ing') THEN
        ALTER TABLE transacciones_agente ADD COLUMN monto_efectivo_ing NUMERIC(12,2) DEFAULT 0.00;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transacciones_agente' AND column_name = 'monto_efectivo_sal') THEN
        ALTER TABLE transacciones_agente ADD COLUMN monto_efectivo_sal NUMERIC(12,2) DEFAULT 0.00;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'movimientos_caja' AND column_name = 'id_movimiento_vinculado') THEN
        ALTER TABLE movimientos_caja ADD COLUMN id_movimiento_vinculado BIGINT REFERENCES movimientos_caja(id_movimiento_caja);
    END IF;

    -- ------------------------------------------------------------------------
    -- 1. IDENTIFICAR O CREAR EMPRESA Y SUCURSALES
    -- ------------------------------------------------------------------------
    SELECT id_empresa INTO v_id_empresa FROM empresas WHERE activo = true ORDER BY id_empresa ASC LIMIT 1;
    IF v_id_empresa IS NULL THEN
        INSERT INTO empresas (razon_social, ruc, direccion, telefono, email, activo)
        VALUES ('Money Flash Servicios Financieros SAC', '20601234567', 'Av. Nicolás de Piérola 1045, Lima', '01-428-1122', 'operaciones@moneyflash.pe', true)
        RETURNING id_empresa INTO v_id_empresa;
    END IF;

    -- Sucursal Central
    SELECT id_sucursal INTO v_id_suc_central FROM sucursales WHERE id_empresa = v_id_empresa AND (codigo = 'SUC-001' OR nombre ILIKE '%CENTRAL%' OR nombre ILIKE '%PRINCIPAL%') LIMIT 1;
    IF v_id_suc_central IS NULL THEN
        INSERT INTO sucursales (id_empresa, codigo, nombre, direccion, telefono, activo)
        VALUES (v_id_empresa, 'SUC-001', 'Sede Central (Cercado)', 'Av. Nicolás de Piérola 1045, Lima', '01-428-1122', true)
        RETURNING id_sucursal INTO v_id_suc_central;
    END IF;

    -- Sucursal Norte
    SELECT id_sucursal INTO v_id_suc_norte FROM sucursales WHERE id_empresa = v_id_empresa AND (codigo = 'SUC-002' OR nombre ILIKE '%NORTE%' OR nombre ILIKE '%OLIVOS%') LIMIT 1;
    IF v_id_suc_norte IS NULL THEN
        INSERT INTO sucursales (id_empresa, codigo, nombre, direccion, telefono, activo)
        VALUES (v_id_empresa, 'SUC-002', 'Sede Norte (Los Olivos)', 'Av. Antúnez de Mayolo 1250, Los Olivos', '01-521-4433', true)
        RETURNING id_sucursal INTO v_id_suc_norte;
    END IF;

    -- ------------------------------------------------------------------------
    -- 2. IDENTIFICAR O CREAR EMPLEADOS (ADMIN + 2 CAJEROS)
    -- ------------------------------------------------------------------------
    SELECT id_empleado INTO v_id_admin FROM empleados WHERE id_empresa = v_id_empresa AND rol = 'ADMIN' AND activo = true LIMIT 1;
    IF v_id_admin IS NULL THEN
        INSERT INTO empleados (id_empresa, codigo_empleado, tipo_documento, numero_documento, nombres, apellidos, cargo, rol, activo, sucursal_actual_id)
        VALUES (v_id_empresa, 'EMP-ADM01', 'DNI', '10998877', 'Juan', 'Pérez Administrador', 'Administrador General', 'ADMIN', true, v_id_suc_central)
        RETURNING id_empleado INTO v_id_admin;
    END IF;

    SELECT id_empleado INTO v_id_cajero_central FROM empleados WHERE id_empresa = v_id_empresa AND (codigo_empleado = 'EMP-CAJ01' OR (rol::text IN ('OPERADOR', 'EMPLEADO') AND sucursal_actual_id = v_id_suc_central)) AND activo = true LIMIT 1;
    IF v_id_cajero_central IS NULL THEN
        INSERT INTO empleados (id_empresa, codigo_empleado, tipo_documento, numero_documento, nombres, apellidos, cargo, rol, activo, sucursal_actual_id)
        VALUES (v_id_empresa, 'EMP-CAJ01', 'DNI', '20112233', 'María', 'López Ventanilla', 'Cajera Operadora', 'OPERADOR', true, v_id_suc_central)
        RETURNING id_empleado INTO v_id_cajero_central;
    END IF;

    SELECT id_empleado INTO v_id_cajero_norte FROM empleados WHERE id_empresa = v_id_empresa AND (codigo_empleado = 'EMP-CAJ02' OR (rol::text IN ('OPERADOR', 'EMPLEADO') AND id_empleado <> v_id_cajero_central)) AND activo = true LIMIT 1;
    IF v_id_cajero_norte IS NULL THEN
        INSERT INTO empleados (id_empresa, codigo_empleado, tipo_documento, numero_documento, nombres, apellidos, cargo, rol, activo, sucursal_actual_id)
        VALUES (v_id_empresa, 'EMP-CAJ02', 'DNI', '30223344', 'Carlos', 'García Ventanilla', 'Cajero Operador', 'OPERADOR', true, v_id_suc_norte)
        RETURNING id_empleado INTO v_id_cajero_norte;
    END IF;

    -- Asignaciones de empleado a sucursal
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'empleado_sucursal') THEN
        INSERT INTO empleado_sucursal (id_empleado, id_sucursal, activo)
        VALUES 
            (v_id_admin, v_id_suc_central, true),
            (v_id_admin, v_id_suc_norte, true),
            (v_id_cajero_central, v_id_suc_central, true),
            (v_id_cajero_norte, v_id_suc_norte, true)
        ON CONFLICT DO NOTHING;
    END IF;

    -- ------------------------------------------------------------------------
    -- 3. BANCOS Y BILLETERAS
    -- ------------------------------------------------------------------------
    SELECT id_banco INTO v_id_banco_bcp FROM bancos WHERE abreviatura = 'BCP' LIMIT 1;
    IF v_id_banco_bcp IS NULL THEN
        INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Banco de Crédito del Perú', 'BCP', true, v_id_admin) RETURNING id_banco INTO v_id_banco_bcp;
    END IF;

    SELECT id_banco INTO v_id_banco_bbva FROM bancos WHERE abreviatura = 'BBVA' LIMIT 1;
    IF v_id_banco_bbva IS NULL THEN
        INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Banco BBVA Perú', 'BBVA', true, v_id_admin) RETURNING id_banco INTO v_id_banco_bbva;
    END IF;

    SELECT id_banco INTO v_id_banco_ibk FROM bancos WHERE abreviatura = 'IBK' LIMIT 1;
    IF v_id_banco_ibk IS NULL THEN
        INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES ('Interbank', 'IBK', true, v_id_admin) RETURNING id_banco INTO v_id_banco_ibk;
    END IF;

    SELECT id_billetera INTO v_id_billetera_yape FROM billeteras WHERE nombre ILIKE '%YAPE%' LIMIT 1;
    IF v_id_billetera_yape IS NULL THEN
        INSERT INTO billeteras (nombre, activo, created_by) VALUES ('Yape', true, v_id_admin) RETURNING id_billetera INTO v_id_billetera_yape;
    END IF;

    SELECT id_billetera INTO v_id_billetera_plin FROM billeteras WHERE nombre ILIKE '%PLIN%' LIMIT 1;
    IF v_id_billetera_plin IS NULL THEN
        INSERT INTO billeteras (nombre, activo, created_by) VALUES ('Plin', true, v_id_admin) RETURNING id_billetera INTO v_id_billetera_plin;
    END IF;

    -- ------------------------------------------------------------------------
    -- 4. CONCEPTOS DE CAJA
    -- ------------------------------------------------------------------------
    SELECT id_concepto INTO v_cpt_pago_giro FROM conceptos WHERE nombre ILIKE '%PAGO%GIRO%' OR id_concepto = 17 LIMIT 1;
    IF v_cpt_pago_giro IS NULL THEN
        INSERT INTO conceptos (nombre, naturaleza, activo, visible) VALUES ('PAGO DE GIRO', 'EGRESO', true, true) RETURNING id_concepto INTO v_cpt_pago_giro;
    END IF;

    SELECT id_concepto INTO v_cpt_traslado_suc FROM conceptos WHERE nombre ILIKE '%TRASLADO%SUCURSAL%' LIMIT 1;
    IF v_cpt_traslado_suc IS NULL THEN
        INSERT INTO conceptos (nombre, naturaleza, activo, visible) VALUES ('TRASLADO DE EFECTIVO-->SUCURSAL', 'EGRESO', true, true) RETURNING id_concepto INTO v_cpt_traslado_suc;
    END IF;

    SELECT id_concepto INTO v_cpt_servicios FROM conceptos WHERE nombre ILIKE '%PAGO DE SERVICIOS%' LIMIT 1;
    IF v_cpt_servicios IS NULL THEN
        INSERT INTO conceptos (nombre, naturaleza, activo, visible) VALUES ('PAGO DE SERVICIOS (ESPECIFICAR)', 'EGRESO', true, true) RETURNING id_concepto INTO v_cpt_servicios;
    END IF;

    SELECT id_concepto INTO v_cpt_alimentos FROM conceptos WHERE nombre ILIKE '%ALIMENTOS%' LIMIT 1;
    IF v_cpt_alimentos IS NULL THEN
        INSERT INTO conceptos (nombre, naturaleza, activo, visible) VALUES ('ALIMENTOS', 'EGRESO', true, true) RETURNING id_concepto INTO v_cpt_alimentos;
    END IF;

    -- ------------------------------------------------------------------------
    -- 5. TIPOS DE TRANSACCIÓN
    -- ------------------------------------------------------------------------
    SELECT id_tipo_transaccion INTO v_tt_dep_agente FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%CALLE%' OR nombre ILIKE '%DEPOSITO%AGENTE%' LIMIT 1;
    IF v_tt_dep_agente IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('DEPOSITO CLIENTES CALLE', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_dep_agente;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_ret_agente FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%CALLE%' OR nombre ILIKE '%RETIRO%AGENTE%' LIMIT 1;
    IF v_tt_ret_agente IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('RETIRO CLIENTES CALLE', 'AGENTE', 'EGRESO', 'EFECTIVO', 'AGENTE', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_ret_agente;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_serv_agente FROM tipos_transaccion WHERE nombre ILIKE '%PAGO%SERVICIO%AGENTE%' OR nombre ILIKE '%SERVICIO%' LIMIT 1;
    IF v_tt_serv_agente IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('PAGO DE SERVICIOS AGENTE', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_serv_agente;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_rec_agente FROM tipos_transaccion WHERE nombre ILIKE '%RECARGA%' LIMIT 1;
    IF v_tt_rec_agente IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('VENTA DE RECARGA DEL DIA', 'AGENTE', 'INGRESO', 'EFECTIVO', 'AGENTE', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_rec_agente;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_pago_remesa_asoc FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_ASOCIADO' LIMIT 1;
    IF v_tt_pago_remesa_asoc IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('PAGO_GIRO_ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_pago_remesa_asoc;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_pago_remesa_agen FROM tipos_transaccion WHERE nombre = 'PAGO_GIRO_AGENTE' LIMIT 1;
    IF v_tt_pago_remesa_agen IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('PAGO_GIRO_AGENTE', 'AGENTE', 'EGRESO', 'CUENTA', 'AGENTE', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_pago_remesa_agen;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_dep_asoc FROM tipos_transaccion WHERE nombre ILIKE '%DEPOSITO%ASOCIADO%' LIMIT 1;
    IF v_tt_dep_asoc IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('DEPOSITO CTA ASOCIADO', 'CUENTA_EMPRESA', 'INGRESO', 'CUENTA', 'EMPRESA', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_dep_asoc;
    END IF;

    SELECT id_tipo_transaccion INTO v_tt_ret_asoc FROM tipos_transaccion WHERE nombre ILIKE '%RETIRO%ASOCIADO%' LIMIT 1;
    IF v_tt_ret_asoc IS NULL THEN
        INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, modo_cuenta, activo, created_by)
        VALUES ('RETIRO CTA ASOCIADO', 'CUENTA_EMPRESA', 'EGRESO', 'CUENTA', 'EMPRESA', true, v_id_admin) RETURNING id_tipo_transaccion INTO v_tt_ret_asoc;
    END IF;

    -- ------------------------------------------------------------------------
    -- 6. CLIENTES DE PRUEBA
    -- ------------------------------------------------------------------------
    SELECT id_cliente INTO v_cli_juan FROM clientes WHERE numero_documento = '41223344' LIMIT 1;
    IF v_cli_juan IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
        VALUES ('NATURAL', 'DNI', '41223344', 'Juan Carlos', 'Mendoza Quispe', 'jmendoza@gmail.com', '987112233', v_id_admin)
        RETURNING id_cliente INTO v_cli_juan;
    END IF;

    SELECT id_cliente INTO v_cli_maria FROM clientes WHERE numero_documento = '42334455' LIMIT 1;
    IF v_cli_maria IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
        VALUES ('NATURAL', 'DNI', '42334455', 'María Elena', 'Rojas Benítez', 'mrojas@gmail.com', '988223344', v_id_admin)
        RETURNING id_cliente INTO v_cli_maria;
    END IF;

    SELECT id_cliente INTO v_cli_carlos FROM clientes WHERE numero_documento = '43445566' LIMIT 1;
    IF v_cli_carlos IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
        VALUES ('NATURAL', 'DNI', '43445566', 'Carlos Alberto', 'Gutiérrez Vega', 'cgutierrez@hotmail.com', '977334455', v_id_admin)
        RETURNING id_cliente INTO v_cli_carlos;
    END IF;

    SELECT id_cliente INTO v_cli_lucia FROM clientes WHERE numero_documento = '44556677' LIMIT 1;
    IF v_cli_lucia IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, correo, telefono_fijo, created_by)
        VALUES ('NATURAL', 'DNI', '44556677', 'Lucía Fernanda', 'Paredes Solís', 'lparedes@gmail.com', '966445566', v_id_admin)
        RETURNING id_cliente INTO v_cli_lucia;
    END IF;

    SELECT id_cliente INTO v_cli_andes FROM clientes WHERE numero_documento = '20556677881' LIMIT 1;
    IF v_cli_andes IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, razon_social, nombre_comercial, direccion_fiscal, correo, telefono_fijo, created_by)
        VALUES ('JURIDICA', 'RUC', '20556677881', 'Distribuidora Los Andes SAC', 'Los Andes Distribuciones', 'Av. Argentina 2030, Callao', 'facturacion@losandes.pe', '01-456-7890', v_id_admin)
        RETURNING id_cliente INTO v_cli_andes;
    END IF;

    SELECT id_cliente INTO v_cli_starosa FROM clientes WHERE numero_documento = '20667788992' LIMIT 1;
    IF v_cli_starosa IS NULL THEN
        INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, razon_social, nombre_comercial, direccion_fiscal, correo, telefono_fijo, created_by)
        VALUES ('JURIDICA', 'RUC', '20667788992', 'Inversiones Santa Rosa EIRL', 'Santa Rosa Express', 'Jr. Junín 450, Lima', 'contacto@starosa.pe', '01-427-6543', v_id_admin)
        RETURNING id_cliente INTO v_cli_starosa;
    END IF;

    -- Admisión de clientes en empresa_cliente si la tabla existe
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'empresa_cliente') THEN
        INSERT INTO empresa_cliente (id_empresa, id_cliente, estado)
        VALUES 
            (v_id_empresa, v_cli_juan, 'ACTIVO'),
            (v_id_empresa, v_cli_maria, 'ACTIVO'),
            (v_id_empresa, v_cli_carlos, 'ACTIVO'),
            (v_id_empresa, v_cli_lucia, 'ACTIVO'),
            (v_id_empresa, v_cli_andes, 'ACTIVO'),
            (v_id_empresa, v_cli_starosa, 'ACTIVO')
        ON CONFLICT (id_empresa, id_cliente) DO UPDATE SET estado = 'ACTIVO';
    END IF;

    -- Cuentas de clientes y billeteras para abonos directos
    IF NOT EXISTS (SELECT 1 FROM cuentas_cliente WHERE id_cliente = v_cli_carlos AND id_banco = v_id_banco_bcp) THEN
        INSERT INTO cuentas_cliente (id_cliente, id_banco, numero_cuenta, created_by)
        VALUES (v_cli_carlos, v_id_banco_bcp, '191-45678901-0-23', v_id_admin);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM billeteras_digitales WHERE id_cliente = v_cli_maria AND id_billetera = v_id_billetera_yape) THEN
        INSERT INTO billeteras_digitales (id_cliente, id_billetera, numero_telefono, created_by)
        VALUES (v_cli_maria, v_id_billetera_yape, '988223344', v_id_admin);
    END IF;

    -- ------------------------------------------------------------------------
    -- 7. CUENTAS EMPRESA (ASOCIADOS)
    -- ------------------------------------------------------------------------
    SELECT id_cuenta_empresa INTO v_id_cta_bcp FROM cuentas_empresa WHERE id_empresa = v_id_empresa AND numero_cuenta = '191-88776655-0-99' LIMIT 1;
    IF v_id_cta_bcp IS NULL THEN
        INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
        VALUES (v_id_empresa, v_id_banco_bcp, '191-88776655-0-99', 'PEN', 'CORRIENTE', 'BCP Operativa Soles', 45000.00, 'ACTIVO', true, v_id_admin)
        RETURNING id_cuenta_empresa INTO v_id_cta_bcp;
    END IF;

    SELECT id_cuenta_empresa INTO v_id_cta_bbva FROM cuentas_empresa WHERE id_empresa = v_id_empresa AND numero_cuenta = '0011-0320-0100445566' LIMIT 1;
    IF v_id_cta_bbva IS NULL THEN
        INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
        VALUES (v_id_empresa, v_id_banco_bbva, '0011-0320-0100445566', 'PEN', 'CORRIENTE', 'BBVA Giros Soles', 25000.00, 'ACTIVO', true, v_id_admin)
        RETURNING id_cuenta_empresa INTO v_id_cta_bbva;
    END IF;

    SELECT id_cuenta_empresa INTO v_id_cta_ibk_usd FROM cuentas_empresa WHERE id_empresa = v_id_empresa AND numero_cuenta = '200-3004005001' LIMIT 1;
    IF v_id_cta_ibk_usd IS NULL THEN
        INSERT INTO cuentas_empresa (id_empresa, id_banco, numero_cuenta, moneda, tipo_cuenta, alias_cuenta, saldo_actual, estado, activo, created_by)
        VALUES (v_id_empresa, v_id_banco_ibk, '200-3004005001', 'USD', 'AHORROS', 'Interbank Dólares', 15000.00, 'ACTIVO', true, v_id_admin)
        RETURNING id_cuenta_empresa INTO v_id_cta_ibk_usd;
    END IF;

    -- Asignación de cuentas a empleados si la tabla existe
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'asignacion_cuenta_empleado') THEN
        INSERT INTO asignacion_cuenta_empleado (id_cuenta_empresa, id_empleado, estado, created_by)
        VALUES
            (v_id_cta_bcp, v_id_admin, 'ACTIVO', v_id_admin),
            (v_id_cta_bcp, v_id_cajero_central, 'ACTIVO', v_id_admin),
            (v_id_cta_bbva, v_id_admin, 'ACTIVO', v_id_admin),
            (v_id_cta_bbva, v_id_cajero_norte, 'ACTIVO', v_id_admin),
            (v_id_cta_ibk_usd, v_id_admin, 'ACTIVO', v_id_admin)
        ON CONFLICT DO NOTHING;
    END IF;

    -- ------------------------------------------------------------------------
    -- 8. AGENTES BANCARIOS CORRESPONSALES
    -- ------------------------------------------------------------------------
    SELECT id_agente INTO v_id_agente_bcp FROM agentes_bancarios WHERE id_empresa = v_id_empresa AND numero_cuenta = '191-00011122-0-33' LIMIT 1;
    IF v_id_agente_bcp IS NULL THEN
        INSERT INTO agentes_bancarios (nombre_agente, id_empresa, id_banco, numero_cuenta, cci_cuenta, tipo_cuenta, moneda, saldo_cuenta_actual, saldo_efectivo_actual, activo, created_by)
        VALUES ('Agente BCP Central (Gaveta 1)', v_id_empresa, v_id_banco_bcp, '191-00011122-0-33', '002-191-00011122033-55', 'AHORROS', 'PEN', 18000.00, 6000.00, true, v_id_admin)
        RETURNING id_agente INTO v_id_agente_bcp;
    END IF;

    SELECT id_agente INTO v_id_agente_bbva FROM agentes_bancarios WHERE id_empresa = v_id_empresa AND numero_cuenta = '0011-0980-0200889900' LIMIT 1;
    IF v_id_agente_bbva IS NULL THEN
        INSERT INTO agentes_bancarios (nombre_agente, id_empresa, id_banco, numero_cuenta, cci_cuenta, tipo_cuenta, moneda, saldo_cuenta_actual, saldo_efectivo_actual, activo, created_by)
        VALUES ('Agente BBVA Norte (Gaveta 2)', v_id_empresa, v_id_banco_bbva, '0011-0980-0200889900', '011-980-000200889900-22', 'AHORROS', 'PEN', 15000.00, 5000.00, true, v_id_admin)
        RETURNING id_agente INTO v_id_agente_bbva;
    END IF;

    -- Asignación de agentes a sucursales
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'asignacion_agentes_sucursales') THEN
        INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by)
        VALUES
            (v_id_agente_bcp, v_id_suc_central, 'ACTIVO', v_id_admin),
            (v_id_agente_bbva, v_id_suc_norte, 'ACTIVO', v_id_admin)
        ON CONFLICT DO NOTHING;
    END IF;

    RAISE NOTICE 'Catálogos y entidades base verificadas exitosamente.';

    -- ========================================================================
    -- GENERACIÓN TRANSACCIONAL DÍA POR DÍA (01/11 AL 06/11 DEL 2026)
    -- ========================================================================

    -- ========================================================================
    -- DÍA 1: 2026-11-01 (DOMINGO) - Cajas y Turnos Cerrados
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 01/11/2026...';

    -- Caja Sede Central
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-01 08:30:00', '2026-11-01 18:30:00', 2000.00, 2450.00, 'CERRADA', v_id_cajero_central)
    RETURNING id_caja INTO v_caja_c_01;

    INSERT INTO arqueo_caja (id_caja, tipo, moneda, fecha_arqueo, monto_fisico_contado, diferencia, created_by)
    VALUES (v_caja_c_01, 'CIERRE_TURNO', 'PEN', '2026-11-01 18:30:00', 2450.00, 0.00, v_id_cajero_central) RETURNING id_arqueo INTO v_arq_id;
    INSERT INTO detalle_arqueo (id_arqueo, denominacion, cantidad, subtotal, created_by) VALUES
    (v_arq_id, 100.00, 20, 2000.00, v_id_cajero_central), (v_arq_id, 50.00, 8, 400.00, v_id_cajero_central), (v_arq_id, 10.00, 5, 50.00, v_id_cajero_central);

    -- Caja Sede Norte
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-01 08:30:00', '2026-11-01 18:30:00', 1500.00, 1920.00, 'CERRADA', v_id_cajero_norte)
    RETURNING id_caja INTO v_caja_n_01;

    INSERT INTO arqueo_caja (id_caja, tipo, moneda, fecha_arqueo, monto_fisico_contado, diferencia, created_by)
    VALUES (v_caja_n_01, 'CIERRE_TURNO', 'PEN', '2026-11-01 18:30:00', 1920.00, 0.00, v_id_cajero_norte) RETURNING id_arqueo INTO v_arq_id;
    INSERT INTO detalle_arqueo (id_arqueo, denominacion, cantidad, subtotal, created_by) VALUES
    (v_arq_id, 100.00, 15, 1500.00, v_id_cajero_norte), (v_arq_id, 50.00, 8, 400.00, v_id_cajero_norte), (v_arq_id, 10.00, 2, 20.00, v_id_cajero_norte);

    -- Turnos Agente 01/11
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-01 08:30:00', '2026-11-01 18:30:00', 15000.00, 14800.00, 5000.00, 5200.00, 14800.00, 5200.00, 'CERRADA', v_id_cajero_central)
    RETURNING id_turno_agente INTO v_turno_bcp_01;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-01 08:30:00', '2026-11-01 18:30:00', 12000.00, 11820.00, 4000.00, 4180.00, 11820.00, 4180.00, 'CERRADA', v_id_cajero_norte)
    RETURNING id_turno_agente INTO v_turno_bbva_01;

    -- Remesas 01/11
    -- 1.1) REM-0101: Cobrada en efectivo en Sede Norte
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0111A', v_id_empresa, v_cli_juan, v_cli_carlos, v_id_suc_central, v_id_suc_norte, 800.00, 15.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-01 09:15:00', '2026-11-01 11:30:00', 'Giro familiar regular')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_n_01, v_cpt_pago_giro, 'EFECTIVO', NULL, 800.00, 'Pago de remesa REM0111A', 'SISTEMA', v_id_cajero_norte, v_rem_id, '2026-11-01 11:30:00');

    -- 1.2) REM-0102: Cobrada en efectivo en Sede Central
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0111B', v_id_empresa, v_cli_maria, v_cli_lucia, v_id_suc_norte, v_id_suc_central, 1200.00, 20.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-01 10:20:00', '2026-11-01 14:00:00', 'Giro por compra mercadería')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_c_01, v_cpt_pago_giro, 'EFECTIVO', NULL, 1200.00, 'Pago de remesa REM0111B', 'SISTEMA', v_id_cajero_central, v_rem_id, '2026-11-01 14:00:00');

    -- 1.3) REM-0103: Queda pendiente (REGISTRADA)
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0111C', v_id_empresa, v_cli_carlos, v_cli_juan, v_id_suc_central, v_id_suc_norte, 450.00, 10.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-01 16:45:00', 'Pendiente de cobro en ventanilla Norte');

    -- Movimientos Cuentas Empresa 01/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_id_cta_bcp, v_tt_dep_asoc, '2026-11-01 09:00:00', 'BCP-0111-901', 'INGRESO', 10000.00, NULL, 'Aporte de capital operativo en cuenta corriente', v_id_admin, v_id_empresa, 'ACTIVO'),
        (v_id_cta_bbva, v_tt_ret_asoc, '2026-11-01 12:15:00', 'BBVA-0111-402', 'EGRESO', NULL, 350.00, 'Pago servicio corporativo internet Sedes', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agente 01/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_01, v_id_agente_bcp, v_tt_dep_agente, '2026-11-01 10:00:00', 'OP-BCP-101', 'EGRESO', 0.00, 500.00, 0.00, 500.00, 500.00, 0.00, 'EFECTIVO', 'Depósito en efectivo a cuenta BCP cliente calle', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bcp_01, v_id_agente_bcp, v_tt_ret_agente, '2026-11-01 11:30:00', 'OP-BCP-102', 'INGRESO', 300.00, 0.00, 300.00, 0.00, 0.00, 300.00, 'EFECTIVO', 'Retiro de efectivo cajero corresponsal BCP', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_01, v_id_agente_bbva, v_tt_serv_agente, '2026-11-01 15:20:00', 'OP-BBVA-101', 'EGRESO', 0.00, 180.00, 0.00, 180.00, 180.00, 0.00, 'EFECTIVO', 'Recaudación recibo Sedapal cliente calle', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ========================================================================
    -- DÍA 2: 2026-11-02 (LUNES) - Multidivisa USD y Pago Desde Asociado
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 02/11/2026...';

    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-02 08:30:00', '2026-11-02 18:30:00', 2450.00, 3100.00, 'CERRADA', v_id_cajero_central) RETURNING id_caja INTO v_caja_c_02;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-02 08:30:00', '2026-11-02 18:30:00', 1920.00, 1450.00, 'CERRADA', v_id_cajero_norte) RETURNING id_caja INTO v_caja_n_02;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-02 08:30:00', '2026-11-02 18:30:00', 14800.00, 13000.00, 5200.00, 7000.00, 13000.00, 7000.00, 'CERRADA', v_id_cajero_central) RETURNING id_turno_agente INTO v_turno_bcp_02;
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-02 08:30:00', '2026-11-02 18:30:00', 11820.00, 12620.00, 4180.00, 3380.00, 12620.00, 3380.00, 'CERRADA', v_id_cajero_norte) RETURNING id_turno_agente INTO v_turno_bbva_02;

    -- Remesas 02/11
    -- 2.1) REM-0201: Multidivisa USD pactada a 3.75, cobrada en Soles (S/ 1,875.00) en Sede Norte en efectivo
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0211A', v_id_empresa, v_cli_lucia, v_cli_maria, v_id_suc_central, v_id_suc_norte, 500.00, 10.00, 0.00, 'USD', 'PEN', 3.7500, 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-02 09:30:00', '2026-11-02 12:15:00', 'Remesa en USD pagada en Soles en ventanilla')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_n_02, v_cpt_pago_giro, 'EFECTIVO', NULL, 1875.00, 'Pago de remesa REM0211A ($500 x 3.75)', 'SISTEMA', v_id_cajero_norte, v_rem_id, '2026-11-02 12:15:00');

    -- 2.2) REM-0202: Cobrada vía CUENTA EMPRESA BCP ("Pago Desde Asociado")
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, nro_operacion, observacion)
    VALUES ('REM0211B', v_id_empresa, v_cli_andes, v_cli_starosa, v_id_suc_norte, v_id_suc_central, 1500.00, 25.00, 0.00, 'PEN', 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-02 10:10:00', '2026-11-02 11:45:00', 'BCP-REM-0202', 'Cobro liquidado vía transferencia cuenta empresa')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, id_remesa, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES (v_id_cta_bcp, v_tt_pago_remesa_asoc, v_rem_id, '2026-11-02 11:45:00', 'BCP-REM-0202', 'EGRESO', NULL, 1500.00, 'Pago de remesa REM0211B', v_id_cajero_central, v_id_empresa, 'ACTIVO');

    -- 2.3) REM-0203: Cobrada vía AGENTE BCP ("Pago Desde Agente / Yape Corporativo")
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, nro_operacion, observacion)
    VALUES ('REM0211C', v_id_empresa, v_cli_juan, v_cli_maria, v_id_suc_central, v_id_suc_norte, 600.00, 12.00, 0.00, 'PEN', 'COBRADA', 'BILLETERA_DIGITAL', 'AGENTE', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-02 11:00:00', '2026-11-02 13:20:00', 'AG-REM-0203', 'Cobro pagado por débito de cuenta Agente/Yape')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, id_remesa, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES (v_turno_bcp_02, v_id_agente_bcp, v_tt_pago_remesa_agen, v_rem_id, '2026-11-02 13:20:00', 'AG-REM-0203', 'EGRESO', 0.00, 600.00, 0.00, 600.00, 0.00, 0.00, 'CUENTA', 'Pago remesa REM0211C desde saldo POS Agente', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- 2.4) REM-0204: Registrada (pendiente de cobro)
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0211D', v_id_empresa, v_cli_carlos, v_cli_andes, v_id_suc_central, v_id_suc_norte, 950.00, 18.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-02 15:30:00', 'Pendiente de cobro en ventanilla Norte');

    -- Movimientos Cuentas Empresa 02/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_id_cta_bcp, v_tt_dep_asoc, '2026-11-02 10:00:00', 'BCP-0211-501', 'INGRESO', 8500.00, NULL, 'Abono cliente mayorista Distribuidora Los Andes', v_id_admin, v_id_empresa, 'ACTIVO'),
        (v_id_cta_bbva, v_tt_ret_asoc, '2026-11-02 14:30:00', 'BBVA-0211-105', 'EGRESO', NULL, 45.00, 'Comisión bancaria mantenimiento mensual', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agente 02/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_02, v_id_agente_bcp, v_tt_dep_agente, '2026-11-02 11:15:00', 'OP-BCP-201', 'EGRESO', 0.00, 1200.00, 0.00, 1200.00, 1200.00, 0.00, 'EFECTIVO', 'Depósito en efectivo cajero BCP Central', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_02, v_id_agente_bbva, v_tt_ret_agente, '2026-11-02 12:40:00', 'OP-BBVA-201', 'INGRESO', 800.00, 0.00, 800.00, 0.00, 0.00, 800.00, 'EFECTIVO', 'Retiro de efectivo cajero BBVA Norte', v_id_cajero_norte, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_02, v_id_agente_bbva, v_tt_rec_agente, '2026-11-02 16:00:00', 'OP-BBVA-202', 'EGRESO', 0.00, 50.00, 0.00, 50.00, 50.00, 0.00, 'EFECTIVO', 'Recarga virtual Claro cliente', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ========================================================================
    -- DÍA 3: 2026-11-03 (MARTES) - Remesa Fraccionada (Pago Parcial)
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 03/11/2026...';

    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-03 08:30:00', '2026-11-03 18:30:00', 3100.00, 4200.00, 'CERRADA', v_id_cajero_central) RETURNING id_caja INTO v_caja_c_03;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-03 08:30:00', '2026-11-03 18:30:00', 1450.00, 1050.00, 'CERRADA', v_id_cajero_norte) RETURNING id_caja INTO v_caja_n_03;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-03 08:30:00', '2026-11-03 18:30:00', 13000.00, 11500.00, 7000.00, 8500.00, 11500.00, 8500.00, 'CERRADA', v_id_cajero_central) RETURNING id_turno_agente INTO v_turno_bcp_03;
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-03 08:30:00', '2026-11-03 18:30:00', 12620.00, 13220.00, 3380.00, 2780.00, 13220.00, 2780.00, 'CERRADA', v_id_cajero_norte) RETURNING id_turno_agente INTO v_turno_bbva_03;

    -- Remesas 03/11
    -- 3.1) REM-0301: Monto S/ 3,000 fraccionado en 2 partes de S/ 1,500. Parte 1 se paga hoy; Parte 2 queda pendiente.
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, observacion)
    VALUES ('REM0311A', v_id_empresa, v_cli_andes, v_cli_lucia, v_id_suc_central, v_id_suc_norte, 3000.00, 45.00, 0.00, 'PEN', 'COBRADA_PARCIALMENTE', 'EFECTIVO', 'EFECTIVO', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-03 09:15:00', 'Remesa fraccionada en 2 cuotas de S/ 1500')
    RETURNING id_remesa INTO v_rem_id;

    -- Fracción 1: Pagada hoy en efectivo en Norte
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_n_03, v_cpt_pago_giro, 'EFECTIVO', NULL, 1500.00, 'Pago de fracción 1 remesa REM0311A', 'SISTEMA', v_id_cajero_norte, v_rem_id, '2026-11-03 11:00:00')
    RETURNING id_movimiento_caja INTO v_tce_id;

    INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado, id_movimiento_caja_pago, fecha_pago)
    VALUES (v_rem_id, 1, 1500.00, 'PAGADA', v_tce_id, '2026-11-03 11:00:00') RETURNING id_fraccion INTO v_frac1_id;

    -- Fracción 2: Pendiente
    INSERT INTO remesas_fracciones (id_remesa, numero_parte, monto, estado)
    VALUES (v_rem_id, 2, 1500.00, 'PENDIENTE') RETURNING id_fraccion INTO v_frac2_id;

    -- 3.2) REM-0302: Cobrada en efectivo en Sede Central
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0311B', v_id_empresa, v_cli_maria, v_cli_juan, v_id_suc_norte, v_id_suc_central, 1100.00, 20.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-03 10:30:00', '2026-11-03 14:10:00', 'Cobro normal en ventanilla Central')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_c_03, v_cpt_pago_giro, 'EFECTIVO', NULL, 1100.00, 'Pago de remesa REM0311B', 'SISTEMA', v_id_cajero_central, v_rem_id, '2026-11-03 14:10:00');

    -- 3.3) REM-0303: Registrada pendiente
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0311C', v_id_empresa, v_cli_juan, v_cli_starosa, v_id_suc_central, v_id_suc_norte, 750.00, 15.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-03 15:45:00', 'Pendiente de cobro en Los Olivos');

    -- 3.4) REM-0304: Cobrada vía BBVA Soles ("Pago Asociado")
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, nro_operacion, observacion)
    VALUES ('REM0311D', v_id_empresa, v_cli_starosa, v_cli_andes, v_id_suc_norte, v_id_suc_central, 2200.00, 35.00, 0.00, 'PEN', 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-03 11:20:00', '2026-11-03 13:00:00', 'BBVA-REM-0304', 'Pago interempresas vía cuenta corporativa BBVA')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, id_remesa, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES (v_id_cta_bbva, v_tt_pago_remesa_asoc, v_rem_id, '2026-11-03 13:00:00', 'BBVA-REM-0304', 'EGRESO', NULL, 2200.00, 'Pago de remesa REM0311D', v_id_cajero_central, v_id_empresa, 'ACTIVO');

    -- Movimientos Cuentas Empresa 03/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_id_cta_ibk_usd, v_tt_dep_asoc, '2026-11-03 10:15:00', 'IBK-0311-701', 'INGRESO', 6200.00, NULL, 'Transferencia cobro factura en dólares proveedor', v_id_admin, v_id_empresa, 'ACTIVO'),
        (v_id_cta_bcp, v_tt_ret_asoc, '2026-11-03 16:30:00', 'BCP-0311-920', 'EGRESO', NULL, 800.00, 'Adelanto de sueldo personal de ventanilla', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agente 03/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_03, v_id_agente_bcp, v_tt_dep_agente, '2026-11-03 10:45:00', 'OP-BCP-301', 'EGRESO', 0.00, 1500.00, 0.00, 1500.00, 1500.00, 0.00, 'EFECTIVO', 'Depósito en efectivo BCP cliente calle', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bcp_03, v_id_agente_bcp, v_tt_serv_agente, '2026-11-03 12:30:00', 'OP-BCP-302', 'EGRESO', 0.00, 420.00, 0.00, 420.00, 420.00, 0.00, 'EFECTIVO', 'Pago de servicio Luz del Sur cliente', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_03, v_id_agente_bbva, v_tt_ret_agente, '2026-11-03 14:15:00', 'OP-BBVA-301', 'INGRESO', 600.00, 0.00, 600.00, 0.00, 0.00, 600.00, 'EFECTIVO', 'Retiro cajero BBVA cliente calle', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ========================================================================
    -- DÍA 4: 2026-11-04 (MIÉRCOLES) - Remesa Anulada y Liquidación de 2da Fracción
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 04/11/2026...';

    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-04 08:30:00', '2026-11-04 18:30:00', 4200.00, 2900.00, 'CERRADA', v_id_cajero_central) RETURNING id_caja INTO v_caja_c_04;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-04 08:30:00', '2026-11-04 18:30:00', 1050.00, 2150.00, 'CERRADA', v_id_cajero_norte) RETURNING id_caja INTO v_caja_n_04;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-04 08:30:00', '2026-11-04 18:30:00', 11500.00, 12700.00, 8500.00, 7300.00, 12700.00, 7300.00, 'CERRADA', v_id_cajero_central) RETURNING id_turno_agente INTO v_turno_bcp_04;
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-04 08:30:00', '2026-11-04 18:30:00', 13220.00, 12200.00, 2780.00, 3800.00, 12200.00, 3800.00, 'CERRADA', v_id_cajero_norte) RETURNING id_turno_agente INTO v_turno_bbva_04;

    -- Remesas 04/11
    -- 4.1) Liquidación de la 2da fracción de REM0311A (Pasa a COBRADA total)
    SELECT id_remesa INTO v_rem_id FROM remesas WHERE codigo_remesa = 'REM0311A';
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_n_04, v_cpt_pago_giro, 'EFECTIVO', NULL, 1500.00, 'Pago saldo final cuota 2 remesa REM0311A', 'SISTEMA', v_id_cajero_norte, v_rem_id, '2026-11-04 10:15:00')
    RETURNING id_movimiento_caja INTO v_tce_id;

    UPDATE remesas_fracciones
    SET estado = 'PAGADA', id_movimiento_caja_pago = v_tce_id, fecha_pago = '2026-11-04 10:15:00', updated_at = '2026-11-04 10:15:00'
    WHERE id_remesa = v_rem_id AND numero_parte = 2;

    UPDATE remesas
    SET estado = 'COBRADA', fecha_entrega = '2026-11-04 10:15:00', updated_at = '2026-11-04 10:15:00'
    WHERE id_remesa = v_rem_id;

    -- 4.2) REM-0401: Remesa normal cobrada en ventanilla Norte
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0411A', v_id_empresa, v_cli_maria, v_cli_carlos, v_id_suc_central, v_id_suc_norte, 1800.00, 30.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-04 09:40:00', '2026-11-04 12:30:00', 'Cobro normal en ventanilla')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_n_04, v_cpt_pago_giro, 'EFECTIVO', NULL, 1800.00, 'Pago de remesa REM0411A', 'SISTEMA', v_id_cajero_norte, v_rem_id, '2026-11-04 12:30:00');

    -- 4.3) REM-0402: Remesa ANULADA (registrada y anulada el mismo día por error de beneficiario)
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0411B', v_id_empresa, v_cli_lucia, v_cli_juan, v_id_suc_central, v_id_suc_norte, 500.00, 10.00, 0.00, 'PEN', 'ANULADA', 'EFECTIVO', v_id_cajero_central, '2026-11-04 10:00:00', 'ANULADA: Solicitud expresa del remitente por error en documento del beneficiario. Reintegro en caja.');

    -- 4.4) REM-0403: Registrada pendiente
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0411C', v_id_empresa, v_cli_carlos, v_cli_maria, v_id_suc_norte, v_id_suc_central, 850.00, 15.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_norte, '2026-11-04 14:20:00', 'Pendiente de cobro en Sede Central');

    -- 4.5) REM-0404: Remesa en Dólares ($300 USD) pendiente
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0411D', v_id_empresa, v_cli_andes, v_cli_starosa, v_id_suc_central, v_id_suc_norte, 300.00, 6.00, 0.00, 'USD', 'PEN', 3.7600, 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-04 16:00:00', 'Giro en Dólares pendiente de cobro');

    -- Movimientos Cuentas Empresa 04/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_id_cta_bcp, v_tt_dep_asoc, '2026-11-04 11:30:00', 'BCP-0411-881', 'INGRESO', 4000.00, NULL, 'Depósito bancario de recaudación por ventanilla', v_id_admin, v_id_empresa, 'ACTIVO'),
        (v_id_cta_bbva, v_tt_ret_asoc, '2026-11-04 15:40:00', 'BBVA-0411-990', 'EGRESO', NULL, 1450.00, 'Pago tributario SUNAT pago a cuenta renta', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agente 04/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_04, v_id_agente_bcp, v_tt_ret_agente, '2026-11-04 10:50:00', 'OP-BCP-401', 'INGRESO', 1200.00, 0.00, 1200.00, 0.00, 0.00, 1200.00, 'EFECTIVO', 'Retiro de efectivo cajero BCP Central', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_04, v_id_agente_bbva, v_tt_dep_agente, '2026-11-04 12:10:00', 'OP-BBVA-401', 'EGRESO', 0.00, 900.00, 0.00, 900.00, 900.00, 0.00, 'EFECTIVO', 'Depósito en efectivo cajero BBVA Norte', v_id_cajero_norte, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_04, v_id_agente_bbva, v_tt_serv_agente, '2026-11-04 16:30:00', 'OP-BBVA-402', 'EGRESO', 0.00, 120.00, 0.00, 120.00, 120.00, 0.00, 'EFECTIVO', 'Recaudación recibo Entel postpago', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ========================================================================
    -- DÍA 5: 2026-11-05 (JUEVES) - Flujo Continuo Previo
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 05/11/2026...';

    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-05 08:30:00', '2026-11-05 18:30:00', 2900.00, 3850.00, 'CERRADA', v_id_cajero_central) RETURNING id_caja INTO v_caja_c_05;
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-05 08:30:00', '2026-11-05 18:30:00', 2150.00, 2400.00, 'CERRADA', v_id_cajero_norte) RETURNING id_caja INTO v_caja_n_05;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-05 08:30:00', '2026-11-05 18:30:00', 12700.00, 11600.00, 7300.00, 8400.00, 11600.00, 8400.00, 'CERRADA', v_id_cajero_central) RETURNING id_turno_agente INTO v_turno_bcp_05;
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-05 08:30:00', '2026-11-05 18:30:00', 12200.00, 11950.00, 3800.00, 4050.00, 11950.00, 4050.00, 'CERRADA', v_id_cajero_norte) RETURNING id_turno_agente INTO v_turno_bbva_05;

    -- Remesas 05/11
    -- 5.1) REM-0501: Cobrada vía BCP Soles ("Pago Asociado")
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, nro_operacion, observacion)
    VALUES ('REM0511A', v_id_empresa, v_cli_juan, v_cli_andes, v_id_suc_central, v_id_suc_norte, 1600.00, 25.00, 0.00, 'PEN', 'COBRADA', 'CUENTA_BANCARIA', 'ASOCIADO', v_id_suc_norte, v_id_cajero_central, v_id_cajero_norte, '2026-11-05 09:15:00', '2026-11-05 11:20:00', 'BCP-REM-0501', 'Cobro pagado por transferencia cuenta empresa')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, id_remesa, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES (v_id_cta_bcp, v_tt_pago_remesa_asoc, v_rem_id, '2026-11-05 11:20:00', 'BCP-REM-0501', 'EGRESO', NULL, 1600.00, 'Pago de remesa REM0511A', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- 5.2) REM-0502: Cobrada en efectivo en Sede Central
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0511B', v_id_empresa, v_cli_lucia, v_cli_carlos, v_id_suc_norte, v_id_suc_central, 700.00, 15.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-05 10:30:00', '2026-11-05 14:40:00', 'Cobro normal en ventanilla Central')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_c_05, v_cpt_pago_giro, 'EFECTIVO', NULL, 700.00, 'Pago de remesa REM0511B', 'SISTEMA', v_id_cajero_central, v_rem_id, '2026-11-05 14:40:00');

    -- 5.3) REM-0503 y REM-0504: Registradas pendientes
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES 
        ('REM0511C', v_id_empresa, v_cli_carlos, v_cli_maria, v_id_suc_central, v_id_suc_norte, 1350.00, 22.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-05 14:50:00', 'Pendiente de cobro en ventanilla Los Olivos'),
        ('REM0511D', v_id_empresa, v_cli_starosa, v_cli_juan, v_id_suc_norte, v_id_suc_central, 400.00, 10.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_norte, '2026-11-05 16:15:00', 'Pendiente de cobro en ventanilla Central');

    -- Movimientos Cuentas Empresa 05/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_id_cta_bcp, v_tt_dep_asoc, '2026-11-05 10:00:00', 'BCP-0511-303', 'INGRESO', 12000.00, NULL, 'Liquidación interbancaria de fondos corporativos', v_id_admin, v_id_empresa, 'ACTIVO'),
        (v_id_cta_bbva, v_tt_ret_asoc, '2026-11-05 15:30:00', 'BBVA-0511-212', 'EGRESO', NULL, 620.00, 'Pago proveedor papelería y útiles de oficina', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agente 05/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_05, v_id_agente_bcp, v_tt_dep_agente, '2026-11-05 11:00:00', 'OP-BCP-501', 'EGRESO', 0.00, 2100.00, 0.00, 2100.00, 2100.00, 0.00, 'EFECTIVO', 'Depósito en efectivo BCP cliente calle', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bcp_05, v_id_agente_bcp, v_tt_ret_agente, '2026-11-05 13:45:00', 'OP-BCP-502', 'INGRESO', 1000.00, 0.00, 1000.00, 0.00, 0.00, 1000.00, 'EFECTIVO', 'Retiro de efectivo cajero BCP', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_05, v_id_agente_bbva, v_tt_serv_agente, '2026-11-05 15:20:00', 'OP-BBVA-501', 'EGRESO', 0.00, 250.00, 0.00, 250.00, 250.00, 0.00, 'EFECTIVO', 'Pago recibo Movistar fibra óptica', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ========================================================================
    -- DÍA 6: 2026-11-06 (HOY) - Cajas y Turnos ABIERTOS en Vivo para Pruebas
    -- ========================================================================
    RAISE NOTICE 'Insertando operaciones del 06/11/2026 (Jornada Activa en Vivo)...';

    -- Caja Sede Central ABIERTA hoy
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_central, v_id_cajero_central, '2026-11-06 08:30:00', NULL, 3850.00, NULL, 'ABIERTA', v_id_cajero_central)
    RETURNING id_caja INTO v_caja_c_06;

    -- Caja Sede Norte ABIERTA hoy
    INSERT INTO cajas (id_empresa, id_sucursal, id_empleado, fecha_apertura, fecha_cierre, saldo_inicial_efectivo, saldo_final_efectivo, estado, created_by)
    VALUES (v_id_empresa, v_id_suc_norte, v_id_cajero_norte, '2026-11-06 08:30:00', NULL, 2400.00, NULL, 'ABIERTA', v_id_cajero_norte)
    RETURNING id_caja INTO v_caja_n_06;

    -- Turnos de Agente ABIERTOS hoy
    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bcp, v_id_cajero_central, '2026-11-06 08:30:00', NULL, 11600.00, NULL, 8400.00, NULL, 10800.00, 9200.00, 'ABIERTA', v_id_cajero_central)
    RETURNING id_turno_agente INTO v_turno_bcp_06;

    INSERT INTO turnos_agente (id_agente, id_empleado, fecha_apertura, fecha_cierre, saldo_cuenta_inicial, saldo_cuenta_final, saldo_efectivo_inicial, saldo_efectivo_final, saldo_cuenta_actual, saldo_efectivo_actual, estado, created_by)
    VALUES (v_id_agente_bbva, v_id_cajero_norte, '2026-11-06 08:30:00', NULL, 11950.00, NULL, 4050.00, NULL, 12350.00, 3650.00, 'ABIERTA', v_id_cajero_norte)
    RETURNING id_turno_agente INTO v_turno_bbva_06;

    -- Remesas del 06/11 (Hoy)
    -- 6.1) REM-0601: REGISTRADA (Lista en bandeja para que la pruebes pagando en ventanilla hoy!)
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0611A', v_id_empresa, v_cli_juan, v_cli_carlos, v_id_suc_central, v_id_suc_norte, 500.00, 10.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-06 09:10:00', 'Remesa de prueba matutina lista para cobrar en ventanilla');

    -- 6.2) REM-0602: COBRADA en efectivo a las 10:45 en Sede Central
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, origen_pago, id_sucursal_entrega, creado_por, entregado_por, fecha_creacion, fecha_entrega, observacion)
    VALUES ('REM0611B', v_id_empresa, v_cli_maria, v_cli_lucia, v_id_suc_norte, v_id_suc_central, 1200.00, 20.00, 0.00, 'PEN', 'COBRADA', 'EFECTIVO', 'EFECTIVO', v_id_suc_central, v_id_cajero_norte, v_id_cajero_central, '2026-11-06 09:30:00', '2026-11-06 10:45:00', 'Cobrada hoy en efectivo')
    RETURNING id_remesa INTO v_rem_id;
    INSERT INTO movimientos_caja (id_caja, id_concepto, medio, monto_ingreso, monto_salida, descripcion, responsable, created_by, id_remesa, created_at)
    VALUES (v_caja_c_06, v_cpt_pago_giro, 'EFECTIVO', NULL, 1200.00, 'Pago de remesa REM0611B', 'SISTEMA', v_id_cajero_central, v_rem_id, '2026-11-06 10:45:00');

    -- 6.3) REM-0603: REGISTRADA (Monto S/ 2,500.00 para probar fraccionamiento o pago asociado en vivo)
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0611C', v_id_empresa, v_cli_andes, v_cli_starosa, v_id_suc_central, v_id_suc_norte, 2500.00, 35.00, 0.00, 'PEN', 'REGISTRADA', 'EFECTIVO', v_id_cajero_central, '2026-11-06 11:00:00', 'Remesa disponible para probar fraccionamiento o pago asociado');

    -- 6.4) REM-0604: REGISTRADA en Dólares ($200 USD) para probar multimoneda
    INSERT INTO remesas (codigo_remesa, id_empresa, id_remitente, id_beneficiario, id_sucursal_origen, id_sucursal_destino, monto, comision, otros_gastos, moneda, moneda_pago, tipo_cambio, estado, modo_entrega, creado_por, fecha_creacion, observacion)
    VALUES ('REM0611D', v_id_empresa, v_cli_carlos, v_cli_juan, v_id_suc_norte, v_id_suc_central, 200.00, 5.00, 0.00, 'USD', 'PEN', 3.7600, 'REGISTRADA', 'EFECTIVO', v_id_cajero_norte, '2026-11-06 11:30:00', 'Remesa en USD para probar cobro multimoneda');

    -- Movimientos Cuentas Empresa de Hoy 06/11
    INSERT INTO transacciones_cuenta_empresa (id_cuenta_empresa, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, observacion, created_by, id_empresa, estado)
    VALUES (v_id_cta_bcp, v_tt_dep_asoc, '2026-11-06 09:20:00', 'BCP-0611-101', 'INGRESO', 5000.00, NULL, 'Transferencia bancaria recibida para capital del día', v_id_admin, v_id_empresa, 'ACTIVO');

    -- Movimientos Agentes de Hoy 06/11
    INSERT INTO transacciones_agente (id_turno_agente, id_agente, id_tipo_transaccion, fecha_tran, nro_operacion, naturaleza, monto_ing, monto_sal, monto_cuenta_ing, monto_cuenta_sal, monto_efectivo_ing, monto_efectivo_sal, impacto_saldo, observacion, created_by, id_empresa, estado)
    VALUES 
        (v_turno_bcp_06, v_id_agente_bcp, v_tt_dep_agente, '2026-11-06 09:40:00', 'OP-BCP-601', 'EGRESO', 0.00, 800.00, 0.00, 800.00, 800.00, 0.00, 'EFECTIVO', 'Depósito en efectivo ventanilla BCP hoy', v_id_cajero_central, v_id_empresa, 'ACTIVO'),
        (v_turno_bbva_06, v_id_agente_bbva, v_tt_ret_agente, '2026-11-06 10:15:00', 'OP-BBVA-601', 'INGRESO', 400.00, 0.00, 400.00, 0.00, 0.00, 400.00, 'EFECTIVO', 'Retiro de efectivo ventanilla BBVA hoy', v_id_cajero_norte, v_id_empresa, 'ACTIVO');

    -- ------------------------------------------------------------------------
    -- 9. ACTUALIZAR SALDOS EN VIVO EN CUENTAS EMPRESA Y AGENTES
    -- ------------------------------------------------------------------------
    -- Saldo final Cuentas Empresa
    UPDATE cuentas_empresa
    SET saldo_actual = 57400.00, updated_at = NOW()
    WHERE id_cuenta_empresa = v_id_cta_bcp;

    UPDATE cuentas_empresa
    SET saldo_actual = 20385.00, updated_at = NOW()
    WHERE id_cuenta_empresa = v_id_cta_bbva;

    UPDATE cuentas_empresa
    SET saldo_actual = 21200.00, updated_at = NOW()
    WHERE id_cuenta_empresa = v_id_cta_ibk_usd;

    -- Saldo final Agentes Bancarios
    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = 10800.00, saldo_efectivo_actual = 9200.00, updated_at = NOW()
    WHERE id_agente = v_id_agente_bcp;

    UPDATE agentes_bancarios
    SET saldo_cuenta_actual = 12350.00, saldo_efectivo_actual = 3650.00, updated_at = NOW()
    WHERE id_agente = v_id_agente_bbva;

    RAISE NOTICE '============================================================';
    RAISE NOTICE 'CARGA DE DATOS DE PRUEBA COMPLETADA EXITOSAMENTE (01-06 NOV 2026)';
    RAISE NOTICE 'Empresa ID: %', v_id_empresa;
    RAISE NOTICE 'Sedes: Central (%) y Norte (%)', v_id_suc_central, v_id_suc_norte;
    RAISE NOTICE 'Cajas de hoy (06/11): Central (%) y Norte (%) [ABIERTAS]', v_caja_c_06, v_caja_n_06;
    RAISE NOTICE 'Turnos de agente hoy (06/11): BCP (%) y BBVA (%) [ABIERTAS]', v_turno_bcp_06, v_turno_bbva_06;
    RAISE NOTICE '============================================================';

END $$;

