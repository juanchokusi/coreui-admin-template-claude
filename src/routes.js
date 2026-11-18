import React from 'react'

// Vistas del Dashboard (Rutas Protegidas)
const Dashboard = React.lazy(() => import('./views/dashboard/Dashboard'))
const Tables = React.lazy(() => import('./views/base/tables/Tables'))
const FormControl = React.lazy(() => import('./views/forms/form-control/FormControl'))
const Blank = React.lazy(() => import('./views/pages/blank/Blank'))
const Profile = React.lazy(() => import('./views/pages/profile/Profile'))
const MenuAdmin = React.lazy(() => import('./views/admin/MenuAdmin'))
const EmployeeAdmin = React.lazy(() => import('./views/admin/EmployeeAdmin'))
const BranchAdmin = React.lazy(() => import('./views/admin/BranchAdmin'))
const CompanyAdmin = React.lazy(() => import('./views/admin/CompanyAdmin'))
const ReceptorRemesas = React.lazy(() => import('./views/remesas/ReceptorRemesas'))
const EntregaRemesas = React.lazy(() => import('./views/remesas/EntregaRemesas'))
const AdminClientes = React.lazy(() => import('./views/clientes/AdminClientes'))
const BancosAdmin = React.lazy(() => import('./views/admin/BancosAdmin'))
const AgentesBancariosAdmin = React.lazy(() => import('./views/admin/AgentesBancariosAdmin'))
const BilleterasAdmin = React.lazy(() => import('./views/admin/BilleterasAdmin'))
const TipoTransaccionAdmin = React.lazy(() => import('./views/admin/TipoTransaccionAdmin'))
const AsignacionesAdmin = React.lazy(() => import('./views/admin/AsignacionesAdmin'))
const TicketConfig = React.lazy(() => import('./views/configuracion/TicketConfig'))
const CuentasAdmin = React.lazy(() => import('./views/configuracion/CuentasAdmin'))
const OperacionesCuentas = React.lazy(() => import('./views/cuentas/OperacionesCuentas'))
const OperacionesAgentes = React.lazy(() => import('./views/agentes/OperacionesAgentes'))
const ConceptosAdmin = React.lazy(() => import('./views/admin/ConceptosAdmin'))
const AperturaCaja = React.lazy(() => import('./views/caja/AperturaCaja'))
const GestionCaja = React.lazy(() => import('./views/caja/GestionCaja'))
const ComprobantesAdmin = React.lazy(() => import('./views/admin/ComprobantesAdmin'))
const EmitirComprobante = React.lazy(() => import('./views/facturacion/EmitirComprobante'))
const HistorialFacturacion = React.lazy(() => import('./views/facturacion/HistorialFacturacion'))
const ReporteFacturacion = React.lazy(() => import('./views/reportes/ReporteFacturacion'))
const GestionAutorizaciones = React.lazy(() => import('./views/administracion/GestionAutorizaciones'))
const ConsolaAuditoriaAdmin = React.lazy(() => import('./views/admin/auditoria/ConsolaAuditoriaAdmin'))
const TorreControlCajas = React.lazy(() => import('./views/admin/torreControl/TorreControlCajas'))
const PoliticasParametrosAdmin = React.lazy(() => import('./views/admin/parametros/PoliticasParametrosAdmin'))
const HistorialRemesas = React.lazy(() => import('./views/remesas/HistorialRemesas'))
const MisMarcaciones = React.lazy(() => import('./views/rh/MisMarcaciones'))
const GestionAsistencia = React.lazy(() => import('./views/rh/GestionAsistencia'))
const GestionPermisos = React.lazy(() => import('./views/rh/GestionPermisos'))
const GestionPagos = React.lazy(() => import('./views/rh/GestionPagos'))
const DirectorioPersonal = React.lazy(() => import('./views/rh/DirectorioPersonal'))
const ModuloGerencial = React.lazy(() => import('./views/gerencial/ModuloGerencial'))

// Componentes de Página Completa (Rutas Públicas)
const Login = React.lazy(() => import('./views/pages/login/Login'))
const SelectBranch = React.lazy(() => import('./views/pages/login/SelectBranch'))
const Register = React.lazy(() => import('./views/pages/register/Register'))
const Page404 = React.lazy(() => import('./views/pages/page404/Page404'))
const Page500 = React.lazy(() => import('./views/pages/page500/Page500'))

// 1. Vistas internas (Protegidas)
export const protectedRoutes = [
  { path: '/dashboard', name: 'Dashboard', element: Dashboard },
  { path: '/base/tables', name: 'Tablas', element: Tables },
  { path: '/forms/form-control', name: 'Controles de Formulario', element: FormControl },
  { path: '/profile', name: 'Perfil de Usuario', element: Profile },
  { path: '/admin/menus', name: 'Administración de Menú', element: MenuAdmin },
  { path: '/empleados', name: 'Administración de Empleados', element: EmployeeAdmin },
  { path: '/sucursales', name: 'Administración de Sucursales', element: BranchAdmin },
  { path: '/empresas', name: 'Administración de Empresas', element: CompanyAdmin },
  { path: '/bancos', name: 'Administración de Bancos', element: BancosAdmin },
  { path: '/cuentas', name: 'Cuentas Empresa', element: CuentasAdmin },
  { path: '/ticket', name: 'Plantilla de Ticket', element: TicketConfig },
  { path: '/conceptos', name: 'Conceptos Caja', element: ConceptosAdmin },
  { path: '/comprobantes', name: 'Catálogo de Comprobantes', element: ComprobantesAdmin },

  {
    path: '/cuentas/operaciones-cuenta',
    name: 'Operaciones Cuentas/Empresa',
    element: OperacionesCuentas,
  },
  {
    path: '/cuentas/operaciones-agente',
    name: 'Operaciones Agentes/Agente',
    element: OperacionesAgentes,
  },
  { path: '/autorizaciones', name: 'Gestión de Autorizaciones', element: GestionAutorizaciones },
  { path: '/admin/autorizaciones', name: 'Consola Central de Auditoría y PINs', element: ConsolaAuditoriaAdmin },
  { path: '/administracion/autorizaciones', name: 'Consola Central de Auditoría y PINs', element: ConsolaAuditoriaAdmin },
  { path: '/admin/auditoria', name: 'Consola Central de Auditoría', element: ConsolaAuditoriaAdmin },
  { path: '/administracion/auditoria', name: 'Consola Central de Auditoría', element: ConsolaAuditoriaAdmin },

  {
    path: '/agentes-bancarios',
    name: 'Administración de Agentes Bancarios',
    element: AgentesBancariosAdmin,
  },
  { path: '/billeteras', name: 'Administración de Billeteras', element: BilleterasAdmin },
  {
    path: '/tipos-transaccion',
    name: 'Administración de Tipos de Transacción',
    element: TipoTransaccionAdmin,
  },
  { path: '/asignaciones', name: 'Asignaciones', element: AsignacionesAdmin },
  // Remesas
  { path: '/remesas/recepcion', name: 'Recepción de Remesas', element: ReceptorRemesas },
  { path: '/remesas/entrega', name: 'Entrega de Remesas', element: EntregaRemesas },
  { path: '/remesas/historial', name: 'Historial de Remesas', element: HistorialRemesas },
  { path: '/admin/control-remesas', name: 'Consola Maestra de Remesas', element: HistorialRemesas },

  // Caja y Agencia
  { path: '/caja/cajas', name: 'Gestión de Cajas', element: GestionCaja },
  { path: '/caja/apertura', name: 'Apertura de Caja', element: AperturaCaja },
  { path: '/caja/torre-control', name: 'Torre de Control de Cajas', element: TorreControlCajas },
  { path: '/admin/torre-control', name: 'Torre de Control de Cajas', element: TorreControlCajas },
  { path: '/admin/parametros', name: 'Políticas y Parámetros Globales', element: PoliticasParametrosAdmin },

  // Clientes
  { path: '/clientes/gestion', name: 'Gestión de Clientes', element: AdminClientes },

  // Control de Personal (RH)
  { path: '/rh/marcaciones', name: 'Mis Marcaciones', element: MisMarcaciones },
  { path: '/rh/asistencia', name: 'Gestión Asistencia', element: GestionAsistencia },
  { path: '/rh/permisos', name: 'Permisos y Vacaciones', element: GestionPermisos },
  { path: '/rh/pagos', name: 'Pagos y Adelantos', element: GestionPagos },
  { path: '/rh/directorio', name: 'Directorio', element: DirectorioPersonal },

  // Facturación
  { path: '/facturacion/emitir', name: 'Emitir Comprobante', element: EmitirComprobante },
  { path: '/facturacion/historial', name: 'Historial Facturación', element: HistorialFacturacion },

  // Reportes
  { path: '/gerencial', name: 'Módulo Gerencial', element: ModuloGerencial },
  { path: '/reportes/gerencial', name: 'Módulo Gerencial', element: ModuloGerencial },
  { path: '/reportes/remesas', name: 'Reportes Remesas', element: Blank },
  { path: '/reportes/caja', name: 'Reportes Caja', element: Blank },
  { path: '/reportes/rh', name: 'Reportes Personal', element: Blank },
  { path: '/reportes/facturacion', name: 'Reportes Facturación', element: ReporteFacturacion },

  // Configuración
  { path: '/config/transacciones', name: 'Tipos Transacción', element: Blank },
  /* { path: '/config/series', name: 'Series Comprobantes', element: ComprobantesAdmin }, */
  { path: '/config/bancos', name: 'Bancos y Proveedores', element: Blank },
]

// 2. Componentes de página completa (Públicas)
export const publicRoutes = [
  { path: '/login', name: 'Login Page', element: Login },
  { path: '/select-branch', name: 'Select Branch Page', element: SelectBranch },
  { path: '/register', name: 'Register Page', element: Register },
  { path: '/404', name: 'Page 404', element: Page404 },
  { path: '/500', name: 'Page 500', element: Page500 },
]
