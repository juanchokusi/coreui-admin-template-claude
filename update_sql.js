const fs = require('fs');

const sql = `-- ============================================================================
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
-- Usamos IDs predecibles para facilitar la relación con los hijos.
-- ============================================================================
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden) OVERRIDING SYSTEM VALUE VALUES
(1, 'GRP_DASHBOARD', 'Dashboard', '', 'cilSpeedometer', 10),
(2, 'GRP_REMESAS', 'Remesas', '', 'cilTransfer', 20),
(3, 'GRP_CAJA_AGENCIA', 'Caja y Agencia', '', 'cilWallet', 30),
(4, 'GRP_CLIENTES', 'Clientes', '', 'cilPeople', 40),
(5, 'GRP_RH', 'Control de Personal', '', 'cilUser', 50),
(6, 'GRP_FACTURACION', 'Facturación', '', 'cilDescription', 60),
(7, 'GRP_REPORTES', 'Reportes', '', 'cilChartPie', 70),
(8, 'GRP_CONFIGURACION', 'Configuración', '', 'cilSettings', 80)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, icono = EXCLUDED.icono;


-- ============================================================================
-- 3. INSERCIÓN DE ÍTEMS HIJOS
-- ============================================================================

-- DASHBOARD (1)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(101, 'DASH_PRINCIPAL', 'Dashboard', '/dashboard', 'cilSpeedometer', 11, 1)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- REMESAS (2)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(201, 'REM_RECEPCION', 'Recepción', '/remesas/recepcion', 'cilTransfer', 21, 2),
(202, 'REM_ENTREGA', 'Entrega de Remesas', '/remesas/entrega', 'cilMoney', 22, 2),
(203, 'REM_HISTORIAL', 'Historial', '/remesas/historial', 'cilList', 23, 2),
(204, 'REM_CUENTAS', 'Cuentas Empresa', '/remesas/cuentas-empresa', 'cilBuilding', 24, 2)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- CAJA Y AGENCIA (3)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(301, 'CAJ_CAJAS', 'Gestión de Cajas', '/caja/cajas', 'cilWallet', 31, 3),
(302, 'CAJ_AGENTES', 'Operaciones Agente', '/caja/operaciones-agente', 'cilBank', 32, 3),
(303, 'CAJ_ASIGNACION', 'Asignación Empleados', '/caja/asignacion', 'cilUserPlus', 33, 3),
(304, 'CAJ_ASIG_AG_SUC', 'Asignar Agente a Sucursal', '/caja/asignacion-agente-sucursal', 'cilBuilding', 34, 3)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- CLIENTES (4)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(401, 'CLI_CLIENTES', 'Clientes-->Cuentas-Billeteras', '/clientes/gestion', 'cilPeople', 41, 4),
(402, 'CLI_BILLETERAS', 'Billeteras Digitales', '/billeteras', 'cilWallet', 42, 4)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- CONTROL DE PERSONAL (5)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(501, 'RH_MARCACIONES', 'Mis Marcaciones', '/rh/marcaciones', 'cilClock', 51, 5),
(502, 'RH_ASISTENCIA', 'Gestión Asistencia', '/rh/asistencia', 'cilCalendarCheck', 52, 5),
(503, 'RH_PERMISOS', 'Permisos y Vacaciones', '/rh/permisos', 'cilCalendar', 53, 5),
(504, 'RH_PAGOS', 'Pagos y Adelantos', '/rh/pagos', 'cilMoney', 54, 5),
(505, 'RH_DIRECTORIO', 'Directorio', '/rh/directorio', 'cilPeople', 55, 5)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- FACTURACIÓN (6)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(601, 'FACT_EMITIR', 'Emitir Comprobante', '/facturacion/emitir', 'cilDescription', 61, 6),
(602, 'FACT_HISTORIAL', 'Historial', '/facturacion/historial', 'cilNotes', 62, 6)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- REPORTES (7)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(701, 'REP_REMESAS', 'Reportes Remesas', '/reportes/remesas', 'cilChartPie', 71, 7),
(702, 'REP_CAJA', 'Caja y Multibanco', '/reportes/caja', 'cilChartPie', 72, 7),
(703, 'REP_RH', 'Reportes Personal', '/reportes/rh', 'cilChartPie', 73, 7),
(704, 'REP_FACTURACION', 'Reportes Facturación', '/reportes/facturacion', 'cilChartPie', 74, 7)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;

-- CONFIGURACIÓN (8)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden, id_padre) OVERRIDING SYSTEM VALUE VALUES
(801, 'CONF_EMPLEADOS', 'Empleados', '/empleados', 'cilPeople', 81, 8),
(802, 'CONF_BANCOS', 'Bancos', '/bancos', 'cilBank', 82, 8),
(803, 'CONF_AGENTES', 'Agentes Bancarios', '/agentes-bancarios', 'cilCalculator', 83, 8),
(804, 'CONF_TIPOS_TRANSACCION', 'Tipos Transaccion', '/tipos-transaccion', 'cilBook', 84, 8),
(805, 'CONF_EMPRESAS', 'Empresas', '/empresas', 'cilBuilding', 85, 8),
(806, 'CONF_SUCURSALES', 'Sucursales', '/sucursales', 'cilHome', 86, 8),
(807, 'CONF_MENUS', 'Administración de Menú', '/admin/menus', 'cilListRich', 87, 8),
(808, 'CONF_SERIES', 'Series Comprobantes', '/config/series', 'cilDescription', 88, 8),
(809, 'CONF_ASIGNACIONES', 'Asignaciones', '/asignaciones', 'cilShare', 89, 8)
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, ruta = EXCLUDED.ruta, icono = EXCLUDED.icono;


-- ============================================================================
-- 4. ASIGNACIÓN DE ROLES (rol_menu_opcion)
-- ============================================================================
-- Asumimos roles: ADMIN, SUPERVISOR, OPERADOR (según schema_RH original)

-- Limpiamos roles para no duplicar si se ejecuta varias veces
DELETE FROM rol_menu_opcion;

-- 4.1 ROL: ADMIN (Acceso total)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'ADMIN', id_opcion, true FROM menu_opciones;


-- 4.2 ROL: SUPERVISOR
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
-- Grupos
('SUPERVISOR', 1, false),
('SUPERVISOR', 2, false),
('SUPERVISOR', 3, false),
('SUPERVISOR', 4, false),
('SUPERVISOR', 5, false),
('SUPERVISOR', 6, false),
('SUPERVISOR', 7, false),

-- Items Dashboard
('SUPERVISOR', 101, false),

-- Items Remesas
('SUPERVISOR', 201, true),
('SUPERVISOR', 202, true),
('SUPERVISOR', 203, true),
('SUPERVISOR', 204, false),

-- Items Caja y Agencia
('SUPERVISOR', 301, true),
('SUPERVISOR', 302, true),
('SUPERVISOR', 303, true),
('SUPERVISOR', 304, true),

-- Items Clientes
('SUPERVISOR', 401, true),
('SUPERVISOR', 402, true),

-- Items Personal
('SUPERVISOR', 501, true),
('SUPERVISOR', 502, true),
('SUPERVISOR', 503, true),
('SUPERVISOR', 504, false),

-- Items Facturación
('SUPERVISOR', 601, true),
('SUPERVISOR', 602, true),

-- Items Reportes
('SUPERVISOR', 701, false),
('SUPERVISOR', 702, false),
('SUPERVISOR', 703, false),
('SUPERVISOR', 704, false);


-- 4.3 ROL: OPERADOR (Cajero en el contexto de remesas)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
-- Grupos
('OPERADOR', 1, false),
('OPERADOR', 2, false),
('OPERADOR', 3, false),
('OPERADOR', 4, false),
('OPERADOR', 5, false),
('OPERADOR', 6, false),

-- Items Dashboard
('OPERADOR', 101, false),

-- Items Remesas
('OPERADOR', 201, true),
('OPERADOR', 202, true),
('OPERADOR', 203, true),

-- Items Caja y Agencia
('OPERADOR', 301, true),
('OPERADOR', 302, true),

-- Items Clientes
('OPERADOR', 401, true),

-- Items Personal
('OPERADOR', 501, true),
('OPERADOR', 503, true),

-- Items Facturación
('OPERADOR', 601, true),
('OPERADOR', 602, true);
\`;

fs.writeFileSync('src/database/02_seed_menu_remesas.sql', sql, 'utf8');
console.log('Script updated successfully!');
