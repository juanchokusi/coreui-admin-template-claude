-- ============================================================================
-- 03_seed_rol_menu_opcion.sql
-- Genera permisos para los roles ADMIN, SUPERVISOR y OPERADOR
-- ============================================================================

-- Primero, limpiamos los permisos existentes para evitar duplicados
TRUNCATE TABLE rol_menu_opcion RESTART IDENTITY CASCADE;

-- ==========================================
-- ROL: ADMIN (Tiene acceso total a todo)
-- ==========================================
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'ADMIN', id_opcion, true
FROM menu_opciones;

-- ==========================================
-- ROL: SUPERVISOR 
-- ==========================================
-- (Acceso a operaciones, caja, reportes y configuraciones básicas, pero no administración del sistema profundo)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'SUPERVISOR', id_opcion, true
FROM menu_opciones
WHERE codigo IN (
    -- Grupos
    'GRP_DASHBOARD', 'GRP_REMESAS', 'GRP_CAJA_AGENCIA', 'GRP_CLIENTES', 
    'GRP_RH', 'GRP_FACTURACION', 'GRP_REPORTES',
    -- Dashboard
    'DASH_PRINCIPAL',
    -- Remesas
    'REM_RECEPCION', 'REM_ENTREGA', 'REM_HISTORIAL', 'REM_CUENTAS',
    -- Caja y Agencia
    'CAJ_CAJAS', 'CAJ_AGENTES', 'CAJ_ASIGNACION', 'CAJ_ASIG_AG_SUC',
    -- Clientes
    'CLI_CLIENTES',
    -- Control de Personal (RH)
    'RH_MARCACIONES', 'RH_ASISTENCIA', 'RH_PERMISOS', 'RH_PAGOS', 'RH_DIRECTORIO',
    -- Facturación
    'FACT_EMITIR', 'FACT_HISTORIAL',
    -- Reportes
    'REP_REMESAS', 'REP_CAJA', 'REP_RH', 'REP_FACTURACION'
);

-- Opciones de solo lectura para el supervisor
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'SUPERVISOR', id_opcion, false
FROM menu_opciones
WHERE codigo IN (
    'GRP_CONFIGURACION',
    'CONF_EMPLEADOS', 'CONF_BILLETERAS', 'CONF_BANCOS', 'CONF_AGENTES'
);

-- ==========================================
-- ROL: OPERADOR
-- ==========================================
-- (Acceso solo a las operaciones diarias: recepción/entrega remesas, caja, marcación)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'OPERADOR', id_opcion, true
FROM menu_opciones
WHERE codigo IN (
    -- Grupos (solo los necesarios)
    'GRP_DASHBOARD', 'GRP_REMESAS', 'GRP_CAJA_AGENCIA', 'GRP_CLIENTES', 'GRP_RH', 'GRP_FACTURACION',
    -- Dashboard
    'DASH_PRINCIPAL',
    -- Remesas (diario)
    'REM_RECEPCION', 'REM_ENTREGA', 'REM_HISTORIAL',
    -- Caja y Agencia (diario)
    'CAJ_CAJAS', 'CAJ_AGENTES',
    -- Clientes
    'CLI_CLIENTES',
    -- Control de Personal (RH - Solo lo suyo)
    'RH_MARCACIONES', 'RH_PERMISOS', 'RH_DIRECTORIO',
    -- Facturación
    'FACT_EMITIR', 'FACT_HISTORIAL'
);

-- Reportes básicos solo lectura
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
SELECT 'OPERADOR', id_opcion, false
FROM menu_opciones
WHERE codigo IN (
    'GRP_REPORTES',
    'REP_REMESAS', 'REP_CAJA'
);
