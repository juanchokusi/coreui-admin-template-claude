-- ============================================================================
-- seed_data_bigint.sql
-- Datos iniciales de prueba para el sistema de Remesas y Agente Bancario
-- ============================================================================

-- NOTA: Como estamos usando BIGINT autoincrementales, dejaremos que la BD
-- genere los IDs o podemos forzarlos si es necesario. Para relaciones sencillas,
-- insertaremos y devolveremos los IDs usando sentencias WITH (CTEs) o simplemente
-- ejecutaremos inserts ordenados.

-- ----------------------------------------------------------------------------
-- 1. EMPRESA Y SUCURSALES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_id_empresa bigint;
    v_id_sucursal_principal bigint;
    v_id_sucursal_norte bigint;
    v_id_admin bigint;
    v_id_operador1 bigint;
    v_id_operador2 bigint;
    v_id_banco_bcp bigint;
    v_id_banco_bbva bigint;
    v_id_banco_interbank bigint;
BEGIN
    -- Crear Empresa
    INSERT INTO empresas (razon_social, ruc, direccion, telefono, email, activo)
    VALUES ('Money Flash SRL', '20123456789', 'Av. Principal 123', '01-555-0000', 'contacto@agenteremesas.com', true)
    RETURNING id_empresa INTO v_id_empresa;

    -- Crear Sucursales
    INSERT INTO sucursales (id_empresa, codigo, nombre, direccion, telefono, activo)
    VALUES (v_id_empresa, 'SUC-001', 'Sede Principal', 'Av. Central 456, Cercado', '01-555-0001', true)
    RETURNING id_sucursal INTO v_id_sucursal_principal;

    INSERT INTO sucursales (id_empresa, codigo, nombre, direccion, telefono, activo)
    VALUES (v_id_empresa, 'SUC-002', 'Sede Norte', 'Av. Universitaria 789, Los Olivos', '01-555-0002', true)
    RETURNING id_sucursal INTO v_id_sucursal_norte;

    -- ----------------------------------------------------------------------------
    -- 2. EMPLEADOS (ADMIN Y OPERADORES)
    -- ----------------------------------------------------------------------------
    -- Admin
    INSERT INTO empleados (id_empresa, nombres, apellidos, tipo_documento, numero_documento, codigo_empleado, rol, activo, salario)
    VALUES (v_id_empresa, 'Juan', 'Pérez Administrador', 'DNI', '10000000', 'EMP001', 'ADMIN', true, 3000)
    RETURNING id_empleado INTO v_id_admin;

    -- Operador 1
    INSERT INTO empleados (id_empresa, nombres, apellidos, tipo_documento, numero_documento, codigo_empleado, rol, activo, salario)
    VALUES (v_id_empresa, 'María', 'López', 'DNI', '20000000', 'EMP002', 'OPERADOR', true, 1500)
    RETURNING id_empleado INTO v_id_operador1;

    -- Operador 2
    INSERT INTO empleados (id_empresa, nombres, apellidos, tipo_documento, numero_documento, codigo_empleado, rol, activo, salario)
    VALUES (v_id_empresa, 'Carlos', 'García', 'DNI', '30000000', 'EMP003', 'OPERADOR', true, 1500)
    RETURNING id_empleado INTO v_id_operador2;

    -- Contraseñas
    PERFORM sp_set_password(v_id_admin, 'Admin123');
    PERFORM sp_set_password(v_id_operador1, 'Op123');
    PERFORM sp_set_password(v_id_operador2, 'Op123');

    -- Asignación de sucursales a empleados
    INSERT INTO empleado_sucursal (id_empleado, id_sucursal, activo) VALUES 
    (v_id_admin, v_id_sucursal_principal, true),
    (v_id_admin, v_id_sucursal_norte, true),
    (v_id_operador1, v_id_sucursal_principal, true),
    (v_id_operador2, v_id_sucursal_norte, true);

    -- ----------------------------------------------------------------------------
    -- 3. BANCOS Y BILLETERAS
    -- ----------------------------------------------------------------------------
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES
    ('Banco de Crédito del Perú', 'BCP', true, v_id_admin) RETURNING id_banco INTO v_id_banco_bcp;
    
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES
    ('Banco Continental', 'BBVA', true, v_id_admin) RETURNING id_banco INTO v_id_banco_bbva;
    
    INSERT INTO bancos (nombre, abreviatura, activo, created_by) VALUES
    ('Interbank', 'IBK', true, v_id_admin) RETURNING id_banco INTO v_id_banco_interbank;

    INSERT INTO billeteras (nombre, activo, created_by) VALUES
    ('Yape', true, v_id_admin),
    ('Plin', true, v_id_admin);

    -- ----------------------------------------------------------------------------
    -- 4. TIPOS DE TRANSACCIONES FINANCIERAS
    -- ----------------------------------------------------------------------------
    INSERT INTO tipos_transaccion (nombre, modulo_aplica, naturaleza, impacto_saldo, activo, created_by) VALUES
    ('Depósito a Cuenta (Agente)', 'AGENTE', 'INGRESO', 'EFECTIVO', true, v_id_admin),
    ('Retiro de Efectivo (Agente)', 'AGENTE', 'EGRESO', 'EFECTIVO', true, v_id_admin),
    ('Pago de Servicios (Agente)', 'AGENTE', 'INGRESO', 'EFECTIVO', true, v_id_admin),
    ('Transferencia de Saldo', 'CUENTA_EMPRESA', 'INGRESO', 'CUENTA', true, v_id_admin),
    ('Cobro de Remesa (Efectivo)', 'AMBOS', 'EGRESO', 'EFECTIVO', true, v_id_admin),
    ('Registro de Remesa (Efectivo)', 'AMBOS', 'INGRESO', 'EFECTIVO', true, v_id_admin);

    -- ----------------------------------------------------------------------------
    -- 5. AGENTES BANCARIOS (Cuentas Corresponsales)
    -- ----------------------------------------------------------------------------
    INSERT INTO agentes_bancarios (nombre_agente, id_empresa, id_banco, numero_cuenta, activo, created_by) VALUES
    ('Agente BCP Principal', v_id_empresa, v_id_banco_bcp, '191-00000000-0-00', true, v_id_admin),
    ('Agente BBVA Norte', v_id_empresa, v_id_banco_bbva, '0011-0000-00000000', true, v_id_admin);

    -- Asignar a sucursales
    -- (Nota: asumimos IDs de agente autogenerados = 1 y 2)
    INSERT INTO asignacion_agentes_sucursales (id_agente, id_sucursal, estado, created_by) VALUES
    (1, v_id_sucursal_principal, 'ACTIVO', v_id_admin),
    (2, v_id_sucursal_norte, 'ACTIVO', v_id_admin);

END $$;

-- Completado con éxito
