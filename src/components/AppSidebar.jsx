import React, { useState, useEffect } from 'react'
import { useSelector, useDispatch } from 'react-redux'

import {
  CCloseButton,
  CSidebar,
  CSidebarBrand,
  CSidebarFooter,
  CSidebarHeader,
  CSidebarToggler,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormInput,
  CFormLabel,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilSettings } from '@coreui/icons'

import { AppSidebarNav } from './AppSidebarNav'

import { logo } from 'src/assets/brand/logo'
import { sygnet } from 'src/assets/brand/sygnet'

// sidebar nav config
import navigation from '../_nav'
import { useSession } from '../hooks/useSession'

/**
 * AppSidebar functional component
 *
 * Manages sidebar state with Redux:
 * - sidebarShow: Controls sidebar visibility
 * - sidebarUnfoldable: Controls narrow/wide mode
 *
 * Renders navigation from _nav.js configuration file.
 * Memoized to prevent unnecessary re-renders.
 *
 * @returns {React.ReactElement} Sidebar with navigation
 */
const AppSidebar = () => {
  const dispatch = useDispatch()
  const unfoldable = useSelector((state) => state.sidebarUnfoldable)
  const sidebarShow = useSelector((state) => state.sidebarShow)

  const { empresa, sucursal, rol } = useSession()

  // Estados para controlar el modal de configuración de inactividad
  const [modalVisible, setModalVisible] = useState(false)
  const [timeoutInput, setTimeoutInput] = useState('10')

  // Cargar el valor guardado de inactividad al abrir el modal o montar
  useEffect(() => {
    const saved = localStorage.getItem('inactivity_timeout')
    if (saved) {
      setTimeoutInput(saved)
    }
  }, [modalVisible])

  const handleSaveTimeout = (e) => {
    e.preventDefault()
    const minutes = parseInt(timeoutInput, 10)
    if (isNaN(minutes) || minutes <= 0) {
      alert('Por favor, ingrese un número de minutos válido mayor a 0.')
      return
    }

    // Guardar en localStorage
    localStorage.setItem('inactivity_timeout', minutes.toString())

    // Emitir evento personalizado para notificar inmediatamente a InactivityTimeout.jsx
    window.dispatchEvent(new Event('inactivity-timeout-changed'))

    // Cerrar modal
    setModalVisible(false)
  }

  // Modificamos dinámicamente los items de navegación según el rol del usuario
  const getNavItems = () => {
    // Función auxiliar para filtrar un elemento individual o sus hijos
    const filterByRole = (item) => {
      // 1. Si el ítem tiene un array de roles y el rol actual NO está incluido, lo excluimos
      if (item.roles && !item.roles.includes(rol)) {
        return false
      }

      // 2. Si el ítem es un grupo (CNavGroup) y tiene sub-items, filtramos recursivamente sus hijos
      if (item.items) {
        // Clonamos el ítem para no modificar el objeto original en _nav.jsx
        const filteredItems = item.items.filter(filterByRole)

        // Escribe aquí la lógica para que si el grupo queda vacío después del filtrado, no lo mostremos,
        // o si tiene elementos, le asignes la nueva lista filtrada:
        // PISTA:
        // item.items = filteredItems
        // return filteredItems.length > 0
      }

      return true
    }

    // Filtramos la navegación base
    let filteredNav = navigation.filter(filterByRole)

    // Agregamos la opción de Configuración si es ADMIN
    if (rol === 'ADMIN') {
      const hasConfig = filteredNav.some((item) => item.name === 'Configuración')
      if (!hasConfig) {
        filteredNav = [
          ...filteredNav,
          {
            component: 'div',
            name: 'Configuración',
            icon: <CIcon icon={cilSettings} customClassName="nav-icon" />,
            onClick: () => setModalVisible(true),
            style: { cursor: 'pointer' },
            className: 'nav-item nav-link',
          },
        ]
      }
    }

    return filteredNav
  }

  return (
    <>
      <CSidebar
        className="border-end"
        colorScheme="dark"
        position="fixed"
        unfoldable={unfoldable}
        visible={sidebarShow}
        onVisibleChange={(visible) => {
          dispatch({ type: 'set', sidebarShow: visible })
        }}
      >
        <CSidebarHeader className="border-bottom">
          <CSidebarBrand to="/">
            {/* <CIcon customClassName="sidebar-brand-full" icon={logo} height={32} /> */}
            <CIcon customClassName="sidebar-brand-narrow" icon={sygnet} height={32} />
            {empresa && sucursal && (
              <div className="sidebar-brand-full px-3 pb-2 text-center text-white">
                <div className="small fw-semibold text-truncate" title={empresa}>
                  {empresa}
                </div>
                <div className="small text-white-50 text-truncate" title={sucursal}>
                  Sucursal: {sucursal}
                </div>
              </div>
            )}
          </CSidebarBrand>

          <CCloseButton
            className="d-lg-none"
            dark
            onClick={() => dispatch({ type: 'set', sidebarShow: false })}
          />
        </CSidebarHeader>
        <AppSidebarNav items={getNavItems()} />
        <CSidebarFooter className="border-top d-none d-lg-flex">
          <CSidebarToggler
            onClick={() => dispatch({ type: 'set', sidebarUnfoldable: !unfoldable })}
          />
        </CSidebarFooter>
      </CSidebar>

      {/* Modal de Configuración de Tiempo de Inactividad */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} alignment="center">
        <CModalHeader>
          <CModalTitle>Configuración de la Aplicación</CModalTitle>
        </CModalHeader>
        <form onSubmit={handleSaveTimeout}>
          <CModalBody>
            <div className="mb-3">
              <CFormLabel htmlFor="inactivityTimeoutInput">
                Tiempo de inactividad máximo (en minutos)
              </CFormLabel>
              <CFormInput
                type="number"
                id="inactivityTimeoutInput"
                min="1"
                value={timeoutInput}
                onChange={(e) => setTimeoutInput(e.target.value)}
                required
                placeholder="Ej. 10"
              />
              <div className="form-text text-muted mt-2">
                La sesión de los usuarios se cerrará automáticamente si permanecen inactivos por el
                tiempo especificado. Los cambios se aplican de manera inmediata.
              </div>
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit">
              Guardar Cambios
            </CButton>
          </CModalFooter>
        </form>
      </CModal>
    </>
  )
}

export default React.memo(AppSidebar)
