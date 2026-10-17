# Catálogo de Módulos del Sistema

Este documento contiene el inventario exhaustivo de los módulos que componen la plataforma, sus rutas en el frontend, archivos de vistas, servicios asociados, tablas de base de datos y estado de implementación funcional.

---

## 1. Matriz General de Módulos

| ID | Módulo | Ruta Frontend | Vista / Componente Principal | Servicio Frontend | Procedimientos / Tablas Supabase | Estado |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **MOD-01** | **Autenticación** | `/login`, `/select-branch` | [`Login.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/login/Login.jsx), [`SelectBranch.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/login/SelectBranch.jsx) | [`authService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/authService.js) | `sp_login_empleado`, `sp_seleccionar_sucursal`, `fn_menu_por_token` \| `empleados`, `sesiones` | **Operativo** |
| **MOD-02** | **Gestión de Clientes** | `/clientes/gestion` | [`AdminClientes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx) | [`clientesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/clientesService.js) | `sp_guardar_cliente_completo`, `fn_crear_cliente_rapido` \| `clientes`, `cuentas_cliente`, `billeteras_digitales` | **Operativo** |
| **MOD-03** | **Remesas — Recepción** | `/remesas/recepcion` | [`ReceptorRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx) | [`remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js) | `sp_guardar_remesa`, `sp_registrar_remesa_fraccionada`, `sp_listar_remesas_dia` \| `remesas`, `remesas_fracciones` | **Operativo** |
| **MOD-04** | **Remesas — Entrega / Pago** | `/remesas/entrega` | [`EntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx) | [`remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js) | `sp_pagar_remesa_efectivo`, `sp_pagar_remesa_asociado`, `sp_listar_remesas_pendientes` \| `remesas`, `transacciones_cuenta_empresa` | **Operativo** |
| **MOD-05** | **Remesas — Historial** | `/remesas/historial` | [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx) | [`remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js) | `sp_listar_remesas_filtros` \| `remesas` | **Pendiente** |
| **MOD-06** | **Caja — Apertura y Arqueo**| `/caja/apertura` | [`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) | [`cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js) | `sp_aperturar_caja`, `fn_obtener_ultimo_saldo_cuenta` \| `cajas`, `arqueo_caja`, `detalle_arqueo` | **En desarrollo** |
| **MOD-07** | **Caja — Gestión y Movimientos**| `/caja/cajas` | [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) | [`cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js) | `sp_obtener_resumen_caja_activa`, `sp_registrar_movimiento_caja`, `sp_anular_movimiento_caja` \| `movimientos_caja` | **Operativo** |
| **MOD-08** | **Caja — Cierre Diario** | `/caja/cierre` (propuesta)| — | [`cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js) | `sp_cerrar_caja` \| `cajas`, `arqueo_caja` | **Pendiente** |
| **MOD-09** | **Cuentas Empresa (Asociados)**| `/cuentas`, `/cuentas/operaciones` | [`CuentasAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/configuracion/CuentasAdmin.jsx), [`OperacionesCuentas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/cuentas/OperacionesCuentas.jsx) | [`cuentasEmpresaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cuentasEmpresaService.js) | `fn_listar_cuentas_empresa_por_banco_saldo`, `sp_registrar_movimiento_cuenta_empresa` \| `cuentas_empresa`, `transacciones_cuenta_empresa` | **Operativo** |
| **MOD-10** | **Agentes Bancarios — Admin**| `/agentes-bancarios` | [`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx) | [`agenteBancarioService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/agenteBancarioService.js) | `sp_listar_agentes_bancarios`, `sp_guardar_agente_bancario` \| `agentes_bancarios` | **Operativo** |
| **MOD-11** | **Agentes Bancarios — Operaciones**| `/caja/operaciones-agente` | [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx) | [`agenteBancarioService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/agenteBancarioService.js) | `turnos_agente`, `transacciones_agente` | **Pendiente** |
| **MOD-12** | **Administración — Personal**| `/empleados`, `/asignaciones` | [`EmployeeAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/EmployeeAdmin.jsx), [`AsignacionesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AsignacionesAdmin.jsx) | [`employeeService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/employeeService.js), [`asignacionesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/asignacionesService.js) | `empleados`, `empleado_sucursal`, `asignacion_agentes_sucursales` | **Operativo** |
| **MOD-13** | **Administración — Entidades y Sedes**| `/empresas`, `/sucursales` | [`CompanyAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/CompanyAdmin.jsx), [`BranchAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BranchAdmin.jsx) | [`companyService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/companyService.js), [`branchService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/branchService.js) | `empresas`, `sucursales`, `sucursal_thema` | **Operativo** |
| **MOD-14** | **Catálogos Financieros** | `/bancos`, `/billeteras`, `/tipos-transaccion`, `/conceptos` | Vistas en [`src/views/admin/`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/) | `bancoServices.js`, `billeteraServices.js`, `tiposTransaccionService.js`, `conceptosService.js` | `bancos`, `billeteras`, `tipos_transaccion`, `conceptos` | **Operativo** |
| **MOD-15** | **Configuración de Tickets**| `/ticket` | [`TicketConfig.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/configuracion/TicketConfig.jsx) | [`ticketConfigService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/ticketConfigService.js) | `configuracion_ticket` | **Operativo** |
| **MOD-16** | **Comprobantes y Facturación**| `/comprobantes`, `/facturacion/emitir` | [`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx) | [`comprobantesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/comprobantesService.js) | `tipo_comprobante`, `numeracion_comprobantes`, `comprobantes` | **Parcial** |
| **MOD-17** | **Recursos Humanos (Operativa)**| `/rh/*` (asistencia, permisos, pagos)| [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx) | — | `marcaciones`, `permisos`, `pagos`, `dias_no_laborados` | **Pendiente UI** |
| **MOD-18** | **Reportes Transaccionales**| `/reportes/*` (remesas, caja, facturación) | [`Blank.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/blank/Blank.jsx) | — | Consultas consolidadas y agregaciones | **Pendiente** |

---

## 2. Clasificación por Nivel de Integración

### 🟢 Módulos en Producción / Operativos
Son módulos completos de extremo a extremo (Frontend UI + Servicios + Procedimientos Almacenados en PostgreSQL):
1. **Autenticación y Sesiones:** Doble factor de contexto (credencial + sucursal), persistencia y menú condicional.
2. **Clientes:** Manejo ágil con validación de expresiones regulares en vivo y vinculación multicanal.
3. **Recepción de Remesas:** Ingreso con fracciones, comisiones, monedas y generación de ticket.
4. **Entrega de Remesas:** Liquidación en efectivo y vía cuentas bancarias de empresa asociadas.
5. **Cuentas Empresa (Asociados):** Gestión corporativa multi-banco y control de asignación por empleado.
6. **Administración Base:** Mantenimiento de sucursales, empresas, personal, bancos, conceptos y tipos de transacción.

### 🟡 Módulos en Proceso de Construcción
Cuentan con interfaz o lógica avanzada pero requieren completar el circuito transaccional:
1. **Control de Caja (Apertura y Cierre):** La vista de arqueo está construida; resta el guardado oficial en Supabase con autorización de supervisor por PIN y el arqueo de cierre ciego.
2. **Agentes Bancarios:** La administración de corresponsales está finalizada; falta la consola de transacciones de ventanilla (depósitos, retiros de terceros).
3. **Facturación Electrónica:** Catálogo de series y comprobantes operativo; pendiente la pantalla de emisión directa y enlace con SUNAT/OSE.

### 🔴 Módulos Planificados / Pendientes de UI
Tienen estructura definida en la base de datos o en la especificación, pero sus rutas fronted apuntan a componentes vacíos:
1. **Historial de Remesas:** Reporte y buscador con filtros avanzados de operaciones pasadas.
2. **Recursos Humanos (Vistas de Empleado):** Marcaciones, control de asistencia diario, solicitud de permisos y recibos de pago.
3. **Reportes y Auditoría:** Gráficos, métricas analíticas y exportaciones contables.
