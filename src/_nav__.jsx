import React from 'react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilMoney,
  cilTransfer,
  cilWallet,
  cilPeople,
  cilClock,
  cilCalendar,
  cilDescription,
  cilSettings,
  cilChartPie,
  cilBuilding,
  cilList,
  cilNotes,
  cilBank,
} from '@coreui/icons'
import { CNavGroup, CNavItem, CNavTitle } from '@coreui/react'

const _nav = [
  // ==========================================
  // DASHBOARDS
  // ==========================================
  {
    component: CNavTitle,
    name: 'Dashboard',
  },
  {
    component: CNavItem,
    name: 'Dashboard Remesas',
    to: '/dashboard/remesas',
    icon: <CIcon icon={cilSpeedometer} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Dashboard Agencia',
    to: '/dashboard/agencia',
    icon: <CIcon icon={cilBank} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },

  // ==========================================
  // REMESAS
  // ==========================================
  {
    component: CNavTitle,
    name: 'Remesas',
  },
  {
    component: CNavItem,
    name: 'Recepción',
    to: '/remesas/recepcion',
    icon: <CIcon icon={cilTransfer} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Entrega de Remesas',
    to: '/remesas/entrega',
    icon: <CIcon icon={cilMoney} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Historial',
    to: '/remesas/historial',
    icon: <CIcon icon={cilList} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Gestión de Cajas',
    to: '/remesas/cajas',
    icon: <CIcon icon={cilWallet} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Operaciones Agente',
    to: '/remesas/operaciones-agente',
    icon: <CIcon icon={cilBank} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Clientes y Billeteras',
    to: '/remesas/clientes',
    icon: <CIcon icon={cilPeople} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Cuentas Empresa',
    to: '/remesas/cuentas-empresa',
    icon: <CIcon icon={cilBuilding} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
  },

  // ==========================================
  // CONTROL DE PERSONAL
  // ==========================================
  {
    component: CNavTitle,
    name: 'Control de Personal',
  },
  {
    component: CNavItem,
    name: 'Mis Marcaciones',
    to: '/rh/marcaciones',
    icon: <CIcon icon={cilClock} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Gestión Asistencia',
    to: '/rh/asistencia',
    icon: <CIcon icon={cilClock} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
  },
  {
    component: CNavItem,
    name: 'Permisos y Vacaciones',
    to: '/rh/permisos',
    icon: <CIcon icon={cilCalendar} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Pagos y Adelantos',
    to: '/rh/pagos',
    icon: <CIcon icon={cilMoney} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
  },
  {
    component: CNavItem,
    name: 'Directorio',
    to: '/rh/directorio',
    icon: <CIcon icon={cilPeople} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },

  // ==========================================
  // FACTURACIÓN
  // ==========================================
  {
    component: CNavTitle,
    name: 'Facturación',
  },
  {
    component: CNavItem,
    name: 'Emitir Comprobante',
    to: '/facturacion/emitir',
    icon: <CIcon icon={cilDescription} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },
  {
    component: CNavItem,
    name: 'Historial',
    to: '/facturacion/historial',
    icon: <CIcon icon={cilNotes} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'CAJERO'],
  },

  // ==========================================
  // REPORTES
  // ==========================================
  {
    component: CNavTitle,
    name: 'Reportes',
    roles: ['ADMIN', 'SUPERVISOR'],
  },
  {
    component: CNavGroup,
    name: 'Reportes Remesas',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
    items: [
      {
        component: CNavItem,
        name: 'Volumen Envíos',
        to: '/reportes/remesas/volumen',
      },
      {
        component: CNavItem,
        name: 'Comisiones',
        to: '/reportes/remesas/comisiones',
      },
      {
        component: CNavItem,
        name: 'Anulaciones',
        to: '/reportes/remesas/anulaciones',
      },
    ],
  },
  {
    component: CNavGroup,
    name: 'Caja y Multibanco',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
    items: [
      {
        component: CNavItem,
        name: 'Cuadres de Caja',
        to: '/reportes/caja/cuadres',
      },
      {
        component: CNavItem,
        name: 'Saldos Diarios',
        to: '/reportes/caja/saldos',
      },
      {
        component: CNavItem,
        name: 'Operaciones Agentes',
        to: '/reportes/caja/agentes',
      },
    ],
  },
  {
    component: CNavGroup,
    name: 'Reportes Personal',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
    items: [
      {
        component: CNavItem,
        name: 'Consolidado Asistencia',
        to: '/reportes/rh/asistencia',
      },
      {
        component: CNavItem,
        name: 'Honorarios y Adelantos',
        to: '/reportes/rh/honorarios',
      },
      {
        component: CNavItem,
        name: 'Vacaciones',
        to: '/reportes/rh/vacaciones',
      },
    ],
  },
  {
    component: CNavGroup,
    name: 'Reportes Facturación',
    icon: <CIcon icon={cilChartPie} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'],
    items: [
      {
        component: CNavItem,
        name: 'Ventas (Subtotal/IGV)',
        to: '/reportes/facturacion/ventas',
      },
      {
        component: CNavItem,
        name: 'Notas de Crédito',
        to: '/reportes/facturacion/notas',
      },
    ],
  },

  // ==========================================
  // CONFIGURACIÓN
  // ==========================================
  {
    component: CNavTitle,
    name: 'Configuración',
    roles: ['ADMIN'],
  },
  {
    component: CNavItem,
    name: 'Empresas y Sucursales',
    to: '/config/empresas',
    icon: <CIcon icon={cilSettings} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },
  {
    component: CNavItem,
    name: 'Tarifas y Comisiones',
    to: '/config/tarifas',
    icon: <CIcon icon={cilSettings} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },
  {
    component: CNavItem,
    name: 'Series Comprobantes',
    to: '/config/series',
    icon: <CIcon icon={cilSettings} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },
  {
    component: CNavItem,
    name: 'Bancos y Agentes',
    to: '/config/agentes',
    icon: <CIcon icon={cilSettings} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },
  {
    component: CNavItem,
    name: 'Administración de Billeteras',
    to: '/billeteras',
    icon: <CIcon icon={cilWallet} customClassName="nav-icon" />,
    roles: ['ADMIN'],
  },
]

export default _nav
