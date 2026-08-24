-- ============================================================================
-- seed_menu_dinamico.sql
-- Script para poblar la estructura dinámica del sidebar en Supabase.
-- Alineado a los esquemas schema_remesas y schema_RH.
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
('d0000000-0000-0000-0000-000000000001', 'GRP_DASHBOARD', 'Dashboard', '', '', 10),
('d0000000-0000-0000-0000-000000000002', 'GRP_REMESAS', 'Remesas', '', '', 20),
('d0000000-0000-0000-0000-000000000003', 'GRP_RH', 'Control de Personal', '', '', 30),
('d0000000-0000-0000-0000-000000000004', 'GRP_FACTURACION', 'Facturación', '', '', 40),
('d0000000-0000-0000-0000-000000000005', 'GRP_REPORTES', 'Reportes', '', '', 50),
('d0000000-0000-0000-0000-000000000006', 'GRP_CONFIGURACION', 'Configuración', '', '', 60)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;


-- ============================================================================
-- 3. INSERCIÓN DE ÍTEMS HIJOS
-- ============================================================================

-- DASHBOARD (Hijos de d0000000-...001)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000001-0000-0000-0000-000000000001', 'DASH_REMESAS', 'Dashboard Remesas', '/dashboard/remesas', 'cilSpeedometer', 11, 'd0000000-0000-0000-0000-000000000001'),
('d0000001-0000-0000-0000-000000000002', 'DASH_AGENCIA', 'Dashboard Agencia', '/dashboard/agencia', 'cilBank', 12, 'd0000000-0000-0000-0000-000000000001')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- REMESAS (Hijos de d0000000-...002)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000002-0000-0000-0000-000000000001', 'REM_RECEPCION', 'Recepción', '/remesas/recepcion', 'cilTransfer', 21, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000002', 'REM_ENTREGA', 'Entrega de Remesas', '/remesas/entrega', 'cilMoney', 22, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000003', 'REM_HISTORIAL', 'Historial', '/remesas/historial', 'cilList', 23, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000004', 'REM_CAJAS', 'Gestión de Cajas', '/remesas/cajas', 'cilWallet', 24, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000005', 'REM_AGENTES', 'Operaciones Agente', '/remesas/operaciones-agente', 'cilBank', 25, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000006', 'REM_CLIENTES', 'Clientes y Billeteras', '/remesas/clientes', 'cilPeople', 26, 'd0000000-0000-0000-0000-000000000002'),
('d0000002-0000-0000-0000-000000000007', 'REM_CUENTAS', 'Cuentas Empresa', '/remesas/cuentas-empresa', 'cilBuilding', 27, 'd0000000-0000-0000-0000-000000000002')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CONTROL DE PERSONAL (Hijos de d0000000-...003)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000003-0000-0000-0000-000000000001', 'RH_MARCACIONES', 'Mis Marcaciones', '/rh/marcaciones', 'cilClock', 31, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000002', 'RH_ASISTENCIA', 'Gestión Asistencia', '/rh/asistencia', 'cilClock', 32, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000003', 'RH_PERMISOS', 'Permisos y Vacaciones', '/rh/permisos', 'cilCalendar', 33, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000004', 'RH_PAGOS', 'Pagos y Adelantos', '/rh/pagos', 'cilMoney', 34, 'd0000000-0000-0000-0000-000000000003'),
('d0000003-0000-0000-0000-000000000005', 'RH_DIRECTORIO', 'Directorio', '/rh/directorio', 'cilPeople', 35, 'd0000000-0000-0000-0000-000000000003')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- FACTURACIÓN (Hijos de d0000000-...004)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000004-0000-0000-0000-000000000001', 'FACT_EMITIR', 'Emitir Comprobante', '/facturacion/emitir', 'cilDescription', 41, 'd0000000-0000-0000-0000-000000000004'),
('d0000004-0000-0000-0000-000000000002', 'FACT_HISTORIAL', 'Historial', '/facturacion/historial', 'cilNotes', 42, 'd0000000-0000-0000-0000-000000000004')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- REPORTES (Hijos de d0000000-...005) - Podrían ser subgrupos, pero los pondremos como links directos de momento
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000005-0000-0000-0000-000000000001', 'REP_REMESAS', 'Reportes Remesas', '/reportes/remesas', 'cilChartPie', 51, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000002', 'REP_CAJA', 'Caja y Multibanco', '/reportes/caja', 'cilChartPie', 52, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000003', 'REP_RH', 'Reportes Personal', '/reportes/rh', 'cilChartPie', 53, 'd0000000-0000-0000-0000-000000000005'),
('d0000005-0000-0000-0000-000000000004', 'REP_FACTURACION', 'Reportes Facturación', '/reportes/facturacion', 'cilChartPie', 54, 'd0000000-0000-0000-0000-000000000005')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- CONFIGURACIÓN (Hijos de d0000000-...006)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) VALUES
('d0000006-0000-0000-0000-000000000001', 'CONF_EMPRESAS', 'Empresas y Sucursales', '/config/empresas', 'cilSettings', 61, 'd0000000-0000-0000-0000-000000000006'),
('d0000006-0000-0000-0000-000000000002', 'CONF_TARIFAS', 'Tarifas y Comisiones', '/config/tarifas', 'cilSettings', 62, 'd0000000-0000-0000-0000-000000000006'),
('d0000006-0000-0000-0000-000000000003', 'CONF_SERIES', 'Series Comprobantes', '/config/series', 'cilSettings', 63, 'd0000000-0000-0000-0000-000000000006'),
('d0000006-0000-0000-0000-000000000004', 'CONF_AGENTES', 'Bancos y Agentes', '/config/agentes', 'cilSettings', 64, 'd0000000-0000-0000-0000-000000000006')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;


-- ============================================================================
-- 4. ASIGNACIÓN DE ROLES (rol_menu_opcion)
-- ============================================================================
-- Asumimos roles: ADMIN, SUPERVISOR, EMPLEADO (según schema_RH original)
-- Aunque en Remesas tenemos ADMIN_EMPRESA, SUPERVISOR, CAJERO. 
-- Aquí usamos los roles ENUM de rol_empleado en base de datos: ADMIN, SUPERVISOR, EMPLEADO.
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
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000004', true), -- REM_CAJAS
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000005', true), -- REM_AGENTES
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000006', true), -- REM_CLIENTES
('SUPERVISOR', 'd0000002-0000-0000-0000-000000000007', false), -- REM_CUENTAS (solo lectura)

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
('EMPLEADO', 'd0000000-0000-0000-0000-000000000003', false), -- GRP_RH
('EMPLEADO', 'd0000000-0000-0000-0000-000000000004', false), -- GRP_FACTURACION

-- Items Dashboard
('EMPLEADO', 'd0000001-0000-0000-0000-000000000001', false), -- DASH_REMESAS
('EMPLEADO', 'd0000001-0000-0000-0000-000000000002', false), -- DASH_AGENCIA

-- Items Remesas
('EMPLEADO', 'd0000002-0000-0000-0000-000000000001', true), -- REM_RECEPCION
('EMPLEADO', 'd0000002-0000-0000-0000-000000000002', true), -- REM_ENTREGA
('EMPLEADO', 'd0000002-0000-0000-0000-000000000003', true), -- REM_HISTORIAL (ver lo suyo)
('EMPLEADO', 'd0000002-0000-0000-0000-000000000004', true), -- REM_CAJAS (su propia caja)
('EMPLEADO', 'd0000002-0000-0000-0000-000000000005', true), -- REM_AGENTES
('EMPLEADO', 'd0000002-0000-0000-0000-000000000006', true), -- REM_CLIENTES

-- Items Personal
('EMPLEADO', 'd0000003-0000-0000-0000-000000000001', true), -- RH_MARCACIONES (personales)
('EMPLEADO', 'd0000003-0000-0000-0000-000000000003', true), -- RH_PERMISOS (personales)

-- Items Facturación
('EMPLEADO', 'd0000004-0000-0000-0000-000000000001', true), -- FACT_EMITIR
('EMPLEADO', 'd0000004-0000-0000-0000-000000000002', true); -- FACT_HISTORIAL (lo suyo)
