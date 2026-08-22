import React from 'react'

// Vistas del Dashboard (Rutas Protegidas)
const Dashboard = React.lazy(() => import('./views/dashboard/Dashboard'))
const Tables = React.lazy(() => import('./views/base/tables/Tables'))
const FormControl = React.lazy(() => import('./views/forms/form-control/FormControl'))
const Blank = React.lazy(() => import('./views/pages/blank/Blank'))
const MenuAdmin = React.lazy(() => import('./views/admin/MenuAdmin'))
const EmployeeAdmin = React.lazy(() => import('./views/admin/EmployeeAdmin'))
const BranchAdmin = React.lazy(() => import('./views/admin/BranchAdmin'))
const CompanyAdmin = React.lazy(() => import('./views/admin/CompanyAdmin'))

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
  { path: '/blank', name: 'Perfil de Usuario', element: Blank },
  { path: '/admin/menus', name: 'Administración de Menú', element: MenuAdmin },
  { path: '/empleados', name: 'Administración de Empleados', element: EmployeeAdmin },
  { path: '/sucursales', name: 'Administración de Sucursales', element: BranchAdmin },
  { path: '/empresas', name: 'Administración de Empresas', element: CompanyAdmin },
]

// 2. Componentes de página completa (Públicas)
export const publicRoutes = [
  { path: '/login', name: 'Login Page', element: Login },
  { path: '/select-branch', name: 'Select Branch Page', element: SelectBranch },
  { path: '/register', name: 'Register Page', element: Register },
  { path: '/404', name: 'Page 404', element: Page404 },
  { path: '/500', name: 'Page 500', element: Page500 },
]
