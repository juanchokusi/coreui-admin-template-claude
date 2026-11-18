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
  CNavItem,
  CNavGroup,
  } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import * as iconSet from '@coreui/icons'

import { AppSidebarNav } from './AppSidebarNav'

import { logo } from 'src/assets/brand/logo'
import { sygnet } from 'src/assets/brand/sygnet'

// sidebar nav config

import { useSession } from '../hooks/useSession'
import { authService } from '../services/authService'
import AutoDismissAlert from './common/AutoDismissAlert'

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

  const { token, empresa, sucursal, rol, logo_url } = useSession()

  // Estados para controlar el menú dinámico de la base de datos
  // menuItems: Estado donde guardaremos el array del menú formateado para CoreUI.
  // Inicia vacío ([]) hasta que la BD responda.
  const [menuItems, setMenuItems] = useState([])
  // loading: Estado booleano para controlar si estamos cargando los datos.
  const [loading, setLoading] = useState(true)
  // Almacena la última URL de logo que falló al cargar para evitar renders en bucle
  const [failedLogoUrl, setFailedLogoUrl] = useState(null)

  // Estados para controlar el modal de configuración de inactividad
  const [modalVisible, setModalVisible] = useState(false)
  const [timeoutInput, setTimeoutInput] = useState('10')
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })

  // Cargar el menú desde la base de datos al montar o cambiar el token
  useEffect(() => {
    const fetchMenu = async () => {
      if (!token) return // Si no hay token de sesión, no hacemos nada.
      try {
        setLoading(true) // iniciamos indicando que se esta cargando
        
        let dbMenu = null
        const cachedRawMenu = sessionStorage.getItem('session_raw_menu')
        
        if (cachedRawMenu) {
          // 1a. Si el menú crudo ya está en caché, lo usamos directamente
          dbMenu = JSON.parse(cachedRawMenu)
        } else {
          // 1b. Llamamos a nuestra función de authService para traer los datos planos de la BD
          dbMenu = await authService.getMenuPorToken(token)
          // 2. Guardamos los datos planos en caché para futuras recargas de página
          sessionStorage.setItem('session_raw_menu', JSON.stringify(dbMenu))
        }

        // 3. Reestructuramos la lista plana a una estructura jerárquica con buildMenuTree
        // IMPORTANTE: Esto debe hacerse localmente SIEMPRE porque inyecta componentes React (<CIcon />)
        const formattedItems = buildMenuTree(dbMenu, iconSet)

        // 4. Guardamos el menú estructurado en el estado
        setMenuItems(formattedItems)
      } catch (error) {
        console.error('Error al cargar el menú dinámico:', error)
      } finally {
        setLoading(false) // Finalizamos la carga
      }
    }

    fetchMenu()
  }, [token]) // Dependencia: el efecto se ejecuta cuando cambia el token.

  // Cargar el valor guardado de inactividad al abrir el modal o montar
  useEffect(() => {
    const saved = localStorage.getItem('inactivity_timeout')
    setTimeoutInput(saved ? saved : '10')
  }, [modalVisible, setTimeoutInput])

  const handleSaveTimeout = (e) => {
    e.preventDefault()
    const minutes = parseInt(timeoutInput, 10)
    if (isNaN(minutes) || minutes <= 0) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Por favor, ingrese un número de minutos válido mayor a 0.' })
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
    // 1. Hacemos una copia del estado de los ítems traídos de la base de datos.
    let items = [...menuItems]

    const userRol = String(rol || sessionStorage.getItem('session_rol') || '').toUpperCase().trim()

    // 2. Si el rol es administrador o supervisor, inyectamos la Torre de Control si no viene en el menú
    if (userRol === 'ADMIN' || userRol === 'SUPERVISOR') {
      const hasTorre = items.some(
        (item) =>
          item.to === '/admin/torre-control' ||
          item.name === 'Torre de Control' ||
          (Array.isArray(item.items) && item.items.some((sub) => sub.to === '/admin/torre-control'))
      )
      if (!hasTorre) {
        // Se coloca al inicio o tras el Dashboard
        const dashIndex = items.findIndex((item) => item.to === '/dashboard')
        const torreItem = {
          component: CNavItem,
          name: 'Torre de Control',
          to: '/admin/torre-control',
          icon: <CIcon icon={iconSet.cilSpeedometer} customClassName="nav-icon" />,
        }
        if (dashIndex !== -1) {
          items.splice(dashIndex + 1, 0, torreItem)
        } else {
          items.unshift(torreItem)
        }
      }

      // Inyectar Políticas y Parámetros si no está en el menú
      const hasParametros = items.some(
        (item) =>
          item.to === '/admin/parametros' ||
          item.name === 'Políticas y Parámetros' ||
          (Array.isArray(item.items) && item.items.some((sub) => sub.to === '/admin/parametros'))
      )
      if (!hasParametros) {
        const torreIndex = items.findIndex((item) => item.to === '/admin/torre-control')
        const dashIndex = items.findIndex((item) => item.to === '/dashboard')
        const insertIndex = torreIndex !== -1 ? torreIndex + 1 : (dashIndex !== -1 ? dashIndex + 1 : 0)
        const parametrosItem = {
          component: CNavItem,
          name: 'Políticas y Parámetros',
          to: '/admin/parametros',
          icon: <CIcon icon={iconSet.cilSettings} customClassName="nav-icon" />,
        }
        items.splice(insertIndex, 0, parametrosItem)
      }

      // Inyectar Módulo Gerencial (MOD-24) si es ADMIN
      if (userRol === 'ADMIN') {
        const hasGerencial = items.some(
          (item) =>
            item.to === '/gerencial' ||
            item.name === 'Módulo Gerencial' ||
            (Array.isArray(item.items) && item.items.some((sub) => sub.to === '/gerencial'))
        )
        if (!hasGerencial) {
          const torreIndex = items.findIndex((item) => item.to === '/admin/torre-control')
          const dashIndex = items.findIndex((item) => item.to === '/dashboard')
          const insertIndex = torreIndex !== -1 ? torreIndex + 1 : (dashIndex !== -1 ? dashIndex + 1 : 0)
          const gerencialItem = {
            component: CNavItem,
            name: 'Módulo Gerencial',
            to: '/gerencial',
            icon: <CIcon icon={iconSet.cilChartLine || iconSet.cilSpeedometer} customClassName="nav-icon" />,
          }
          items.splice(insertIndex, 0, gerencialItem)
        }
      }
    }

    // 3. Si el rol es administrador, inyectamos el ítem interactivo para abrir la modal de inactividad
    if (userRol === 'ADMIN') {
      const hasConfig = items.some((item) => item.name === 'Configuración')
      if (!hasConfig) {
        items = [
          ...items,
          {
            component: CNavItem,
            name: 'Plantilla de Ticket',
            to: '/config/ticket',
            icon: <CIcon icon={iconSet.cilPrint} customClassName="nav-icon" />,
          },
          {
            component: 'div', // Renderizado como div para admitir eventos personalizados
            name: 'Temporizador',
            icon: <CIcon icon={iconSet.cilSettings} customClassName="nav-icon" />,
            onClick: () => setModalVisible(true), // Abre el modal de configuración de inactividad
            style: { cursor: 'pointer' },
            className: 'nav-item nav-link',
          },
        ]
      }
    }

    return items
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
            {logo_url && failedLogoUrl !== logo_url ? (
              <img
                src={logo_url}
                alt={empresa || 'Logo'}
                className="sidebar-brand-narrow rounded"
                style={{ height: '32px', width: 'auto', maxHeight: '32px', objectFit: 'contain' }}
                onError={() => setFailedLogoUrl(logo_url)}
              />
            ) : (
              <CIcon customClassName="sidebar-brand-narrow" icon={sygnet} height={32} />
            )}
            {empresa && sucursal && (
              <div className="sidebar-brand-full px-3 pb-2 text-center text-white">
                <div className="small fw-semibold text-truncate" title={empresa}>
                  {empresa}
                </div>
                <div className="small text-white-50 text-truncate" title={sucursal}>
                  {sucursal}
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
            {alertConfig.visible && (
              <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
                {alertConfig.message}
              </AutoDismissAlert>
            )}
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

// Función auxiliar para transformar el menú plano de la base de datos en una estructura de árbol
const buildMenuTree = (flatList, iconMap) => {
  const itemMap = {}

  // 1. Crear objetos formateados e indexarlos por su ID
  flatList.forEach((item) => {
    itemMap[item.id_opcion] = {
      id_opcion: item.id_opcion,
      id_padre: item.id_padre,
      name: item.nombre,
      to: item.ruta,
      icon: <CIcon icon={iconMap[item.icono] || iconMap.cilPuzzle} customClassName="nav-icon" />,
      items: [], // Lista temporal para los sub-ítems
      component: CNavItem, // Por defecto asumimos que es una opción simple
    }
  })

  const roots = []

  // 2. Establecer la relación jerárquica padre-hijo
  flatList.forEach((item) => {
    const current = itemMap[item.id_opcion]
    if (item.id_padre && itemMap[item.id_padre]) {
      // Si tiene padre y este existe en la lista del usuario
      itemMap[item.id_padre].items.push(current)
      // Como el elemento padre ahora tiene hijos, cambia a tipo CNavGroup
      itemMap[item.id_padre].component = CNavGroup
    } else {
      // Si es un ítem raíz
      roots.push(current)
    }
  })

  // 3. Formatear la estructura final para que CoreUI la reciba correctamente
  return roots.map((root) => {
    if (root.component === CNavGroup) {
      return {
        component: root.component,
        name: root.name,
        icon: root.icon,
        // Limpiamos los hijos eliminando variables temporales de árbol
        items: root.items.map((child) => ({
          component: child.component,
          name: child.name,
          to: child.to,
          icon: child.icon,
        })),
      }
    }
    return {
      component: root.component,
      name: root.name,
      to: root.to,
      icon: root.icon,
    }
  })
}

export default React.memo(AppSidebar)
