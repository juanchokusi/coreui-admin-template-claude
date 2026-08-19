import React from 'react'
import CIcon from '@coreui/icons-react'
import { cilSpeedometer, cilPuzzle, cilNotes, cilStar, cilUser } from '@coreui/icons'
import { CNavGroup, CNavItem, CNavTitle } from '@coreui/react'

const _nav = [
  {
    component: CNavItem,
    name: 'Dashboard',
    to: '/dashboard',
    icon: <CIcon icon={cilSpeedometer} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR', 'OPERADOR'], //visble para todos
  },
  {
    component: CNavTitle,
    name: 'Componentes Base',
    roles: ['ADMIN', 'SUPERVISOR'], //TITULO solo para ADMIN y SUPERVISOR
  },
  {
    component: CNavItem,
    name: 'Tablas',
    to: '/base/tables',
    icon: <CIcon icon={cilPuzzle} customClassName="nav-icon" />,
    roles: ['ADMIN'], // restringido solo para ADMIN
  },
  {
    component: CNavItem,
    name: 'Formularios',
    to: '/forms/form-control',
    icon: <CIcon icon={cilNotes} customClassName="nav-icon" />,
    roles: ['ADMIN', 'SUPERVISOR'], //visble para ADMIN y SUPERVISOR
  },
  /* PASO DESAFÍO: Aquí es donde agregarás la Página en Blanco */
  {
    component: CNavTitle,
    name: 'Extras',
  },
  {
    component: CNavGroup,
    name: 'Páginas',
    icon: <CIcon icon={cilStar} customClassName="nav-icon" />,
    items: [
      {
        component: CNavItem,
        name: 'Login',
        to: '/login',
      },
      {
        component: CNavItem,
        name: 'Register',
        to: '/register',
      },
      {
        component: CNavItem,
        name: 'Error 404',
        to: '/404',
      },
      {
        component: CNavItem,
        name: 'Error 500',
        to: '/500',
      },
      {
        component: CNavItem,
        name: 'Perfil de Usuario',
        to: '/blank',
        icon: <CIcon icon={cilUser} customClassName="nav-icon" />,
      },
    ],
  },
]

export default _nav
