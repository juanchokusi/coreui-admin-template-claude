import React from 'react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilPuzzle,
  cilNotes,
  cilStar,
  cilDescription
} from '@coreui/icons'
import { CNavGroup, CNavItem, CNavTitle } from '@coreui/react'

const _nav = [
  {
    component: CNavItem,
    name: 'Dashboard',
    to: '/dashboard',
    icon: <CIcon icon={cilSpeedometer} customClassName="nav-icon" />,
  },
  {
    component: CNavTitle,
    name: 'Componentes Base',
  },
  {
    component: CNavItem,
    name: 'Tablas',
    to: '/base/tables',
    icon: <CIcon icon={cilPuzzle} customClassName="nav-icon" />,
  },
  {
    component: CNavItem,
    name: 'Formularios',
    to: '/forms/form-control',
    icon: <CIcon icon={cilNotes} customClassName="nav-icon" />,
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
        name: 'Pagina en Blanco',
        to: '/blank',
        icon: <CIcon icon={cilDescription} customClassName="nav-icon" />,
      },
    ],
  },
]

export default _nav
