-- ============================================================================
-- 02_seed_menu_remesas.sql
-- Script para poblar la estructura dinámica del sidebar en Supabase.
-- Alineado a los esquemas schema_remesas_v2 y schema_RH.
-- Identifica grupos padre e hijos y asigna accesos por rol.
-- ============================================================================

-- 1. LIMPIEZA PREVIA (Opcional, en caso de regenerar todo desde cero)
-- Descomentar si se desea eliminar el menú actual antes de insertar el nuevo:
-- TRUNCATE TABLE rol_menu_opcion CASCADE;
-- TRUNCATE TABLE menu_opciones CASCADE;

-- ============================================================================
-- 2. INSERCIÓN DE GRUPOS PADRE (Ruta vacía)
-- Usamos UUIDs predecibles para facilitar la relación con los hijos.
-- ============================================================================
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden) VALUES
('d0000000-0000-0000-0000-000000000001', 'GRP_DASHBOARD', 'Dashboard', '', 'cilSpeedometer', 10),
('d0000000-0000-0000-0000-000000000002', 'GRP_REMESAS', 'Remesas', '', 'cilTransfer', 20),
('d0000000-0000-0000-0000-000000000007', 'GRP_CAJA_AGENCIA', 'Caja y Agencia', '', 'cilWallet', 30), -- NUEVO GRUPO v2
('d0000000-0000-0000-0000-000000000008', 'GRP_CLIENTES', 'Clientes', '', 'cilPeople', 40), -- NUEVO GRUPO v2
('d0000000-0000-0000-0000-000000000003', 'GRP_RH', 'Control de Personal', '', 'cilUser', 50),
('d0000000-0000-0000-0000-000000000004', 'GRP_FACTURACION', 'Facturación', '', 'cilDescription', 60),
('d0000000-0000-0000-0000-000000000005', 'GRP_REPORTES', 'Reportes', '', 'cilChartPie', 70),
('d0000000-0000-0000-0000-000000000006', 'GRP_CONFIGURACION', 'Configuración', '', 'cilSettings', 80)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;


-- ============================================================================
-- 3. INSERCIÓN DE ÍTEMS HIJOS
-- ============================================================================

-- DASHBOARD (Hijos de d0000000-...001)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000001-0000-0000-0000-000000000001', 'DASH_REMESAS', 'Dashboard Remesas', '/dashboard/remesas', 'cilSpeedometer', 11, 'd0000000-0000-0000-0000-000000000001'),
('d0000001-0000-0000-0000-000000000002', 'DASH_AGENCIA', 'Dashboard Agencia', '/dashboard/agencia', 'cilBank', 12, 'd0000000-0000-0000-0000-000000000001')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- REMESAS (Hijos de d0000000-...002) - Módulo 7
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000002-0000-0000-0000-000000000001', 'REM_RECEPCION', 'Recepción', '/remesas/recepcion', 'cilTransfer', 21, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000002', 'REM_ENTREGA', 'Entrega de Remesas', '/remesas/entrega', 'cilMoney', 22, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000003', 'REM_HISTORIAL', 'Historial', '/remesas/historial', 'cilList', 23, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000007', 'REM_CUENTAS', 'Cuentas Empresa', '/remesas/cuentas-empresa', 'cilBuilding', 27, 'd0000000-0000-0000-0000-000000000002') -- Módulo 5
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CAJA Y AGENCIA MULTIBANCARIA (Hijos de d0000000-...007) - Módulos 4 y 6
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000007-0000-0000-0000-000000000001', 'CAJ_CAJAS', 'Gestión de Cajas', '/caja/cajas', 'cilWallet', 31, 'd0000000-0000-0000-0000-000000000007'),
('d0000007-0000-0000-0000-000000000002', 'CAJ_AGENTES', 'Operaciones Agente', '/caja/operaciones-agente', 'cilBank', 32, 'd0000000-0000-0000-0000-000000000007'),
('d0000007-0000-0000-0000-000000000003', 'CAJ_ASIGNACION', 'Asignación Empleados', '/caja/asignacion', 'cilUserPlus', 33, 'd0000000-0000-0000-0000-000000000007')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CLIENTES (Hijos de d0000000-...008) - Módulo 2
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000008-0000-0000-0000-000000000001', 'CLI_CLIENTES', 'Clientes y Billeteras', '/clientes/gestion', 'cilPeople', 41, 'd0000000-0000-0000-0000-000000000008')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CONTROL DE PERSONAL (Hijos de d0000000-...003)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000003-0000-0000-0000-000000000001', 'RH_MARCACIONES', 'Mis Marcaciones', '/rh/marcaciones', 'cilClock', 51, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000002', 'RH_ASISTENCIA', 'Gestión Asistencia', '/rh/asistencia', 'cilCalendarCheck', 52, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000003', 'RH_PERMISOS', 'Permisos y Vacaciones', '/rh/permisos', 'cilCalendar', 53, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000004', 'RH_PAGOS', 'Pagos y Adelantos', '/rh/pagos', 'cilMoney', 54, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000005', 'RH_DIRECTORIO', 'Directorio', '/rh/directorio', 'cilPeople', 55, 'd0000000-0000-0000-0000-000000000003')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- FACTURACIÓN (Hijos de d0000000-...004) - Módulo 8
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000004-0000-0000-0000-000000000001', 'FACT_EMITIR', 'Emitir Comprobante', '/facturacion/emitir', 'cilDescription', 61, 'd0000000-0000-0000-0000-000000000004'),
('d0000004-0000-0000-0000-000000000002', 'FACT_HISTORIAL', 'Historial', '/facturacion/historial', 'cilNotes', 62, 'd0000000-0000-0000-0000-000000000004')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- REPORTES (Hijos de d0000000-...005) 
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000005-0000-0000-0000-000000000001', 'REP_REMESAS', 'Reportes Remesas', '/reportes/remesas', 'cilChartPie', 71, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000002', 'REP_CAJA', 'Caja y Multibanco', '/reportes/caja', 'cilChartPie', 72, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000003', 'REP_RH', 'Reportes Personal', '/reportes/rh', 'cilChartPie', 73, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000004', 'REP_FACTURACION', 'Reportes Facturación', '/reportes/facturacion', 'cilChartPie', 74, 'd0000000-0000-0000-0000-000000000005')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CONFIGURACIÓN (Hijos de d0000000-...006) - Módulos Transversales
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000006-0000-0000-0000-000000000001', 'CONF_EMPRESAS', 'Empresas y Sucursales', '/config/empresas', 'cilSettings', 81, 'd0000000-0000-0000-0000-000000000006'),
('d0000006-0000-0000-0000-000000000002', 'CONF_TIPOS_TRANSACCION', 'Tipos Transacción', '/config/transacciones', 'cilSettings', 82, 'd0000000-0000-0000-0000-000000000006'), -- Módulo 3
('d0000006-0000-0000-0000-000000000003', 'CONF_SERIES', 'Series Comprobantes', '/config/series', 'cilSettings', 83, 'd0000000-0000-0000-0000-000000000006'),
('d0000006-0000-0000-0000-000000000004', 'CONF_BANCOS', 'Bancos y Proveedores', '/config/bancos', 'cilSettings', 84, 'd0000000-0000-0000-0000-000000000006') -- Módulo 2
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;


-- ============================================================================
-- 4. ASIGNACIÓN DE ROLES (rol_menu_opcion)
-- ============================================================================
-- Asumimos roles: ADMIN, SUPERVISOR, EMPLEADO (según schema_RH original)
-- Mapeo: CAJERO -> EMPLEADO

-- Limpiamos roles para no duplicar si se ejecuta varias veces
DELETE FROM rol_menu_opcion;

-- 4.1 ROL: ADMIN (Acceso total)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'ADMIN', id_opcion, true FROM menu_opciones;


-- 4.2 ROL: SUPERVISOR
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
-- Grupos
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000001', false), -- GRP_DASHBOARD
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000002', false), -- GRP_REMESAS
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000007', false), -- GRP_CAJA_AGENCIA
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000008', false), -- GRP_CLIENTES
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000003', false), -- GRP_RH
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000004', false), -- GRP_FACTURACION
('SUPERVISOR', 'd0000000-0000-0000-0000-000000000005', false), -- GRP_REPORTES

-- Items Dashboard
('SUPERVISOR', 'd0000001-0000-0000-0000-000000000001', false), -- DASH_REMESAS
('SUPERVISOR', 'd0000001-0000-0000-0000-000000000002', false), -- DASH_AGENCIA

-- Items Remesas
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000001', true), -- REM_RECEPCION
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000002', true), -- REM_ENTREGA
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000003', true), -- REM_HISTORIAL
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000007', false), -- REM_CUENTAS (solo lectura)

-- Items Caja y Agencia
('SUPERVISOR', 'd0000007-0000-0000-0000-000000000001', true), -- CAJ_CAJAS
('SUPERVISOR', 'd0000007-0000-0000-0000-000000000002', true), -- CAJ_AGENTES
('SUPERVISOR', 'd0000007-0000-0000-0000-000000000003', true), -- CAJ_ASIGNACION

-- Items Clientes
('SUPERVISOR', 'd0000008-0000-0000-0000-000000000001', true), -- CLI_CLIENTES

-- Items Personal
('SUPERVISOR', 'd0000003-0000-0000-0000-000000000001', true), -- RH_MARCACIONES
('SUPERVISOR', 'd0000003-0000-0000-0000-000000000002', true), -- RH_ASISTENCIA
('SUPERVISOR', 'd0000003-0000-0000-0000-000000000003', true), -- RH_PERMISOS
('SUPERVISOR', 'd0000003-0000-0000-0000-000000000004', false), -- RH_PAGOS (solo lectura)

-- Items Facturación
('SUPERVISOR', 'd0000004-0000-0000-0000-000000000001', true), -- FACT_EMITIR
('SUPERVISOR', 'd0000004-0000-0000-0000-000000000002', true), -- FACT_HISTORIAL

-- Items Reportes
('SUPERVISOR', 'd0000005-0000-0000-0000-000000000001', false), -- REP_REMESAS
('SUPERVISOR', 'd0000005-0000-0000-0000-000000000002', false), -- REP_CAJA
('SUPERVISOR', 'd0000005-0000-0000-0000-000000000003', false), -- REP_RH
('SUPERVISOR', 'd0000005-0000-0000-0000-000000000004', false); -- REP_FACTURACION


-- 4.3 ROL: EMPLEADO (Cajero en el contexto de remesas)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
-- Grupos
('EMPLEADO', 'd0000000-0000-0000-0000-000000000001', false), -- GRP_DASHBOARD
('EMPLEADO', 'd0000000-0000-0000-0000-000000000002', false), -- GRP_REMESAS
('EMPLEADO', 'd0000000-0000-0000-0000-000000000007', false), -- GRP_CAJA_AGENCIA
('EMPLEADO', 'd0000000-0000-0000-0000-000000000008', false), -- GRP_CLIENTES
('EMPLEADO', 'd0000000-0000-0000-0000-000000000003', false), -- GRP_RH
('EMPLEADO', 'd0000000-0000-0000-0000-000000000004', false), -- GRP_FACTURACION

-- Items Dashboard
('EMPLEADO', 'd0000001-0000-0000-0000-000000000001', false), -- DASH_REMESAS
('EMPLEADO', 'd0000001-0000-0000-0000-000000000002', false), -- DASH_AGENCIA

-- Items Remesas
('EMPLEADO', 'd0000002-0000-0000-0000-000000000001', true), -- REM_RECEPCION
('EMPLEADO', 'd0000002-0000-0000-0000-000000000002', true), -- REM_ENTREGA
('EMPLEADO', 'd0000002-0000-0000-0000-000000000003', true), -- REM_HISTORIAL (ver lo suyo)

-- Items Caja y Agencia
('EMPLEADO', 'd0000007-0000-0000-0000-000000000001', true), -- CAJ_CAJAS (su propia caja)
('EMPLEADO', 'd0000007-0000-0000-0000-000000000002', true), -- CAJ_AGENTES

-- Items Clientes
('EMPLEADO', 'd0000008-0000-0000-0000-000000000001', true), -- CLI_CLIENTES

-- Items Personal
('EMPLEADO', 'd0000003-0000-0000-0000-000000000001', true), -- RH_MARCACIONES (personales)
('EMPLEADO', 'd0000003-0000-0000-0000-000000000003', true), -- RH_PERMISOS (personales)

-- Items Facturación
('EMPLEADO', 'd0000004-0000-0000-0000-000000000001', true), -- FACT_EMITIR
('EMPLEADO', 'd0000004-0000-0000-0000-000000000002', true); -- FACT_HISTORIAL (lo suyo)
