import React, { useState } from 'react'
import {
  CContainer,
  CNav,
  CNavItem,
  CNavLink,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilList,
  cilMoney,
  cilShieldAlt,
  cilLocationPin,
  cilSearch,
} from '@coreui/icons'

import { useSession } from '../../hooks/useSession'
import TabRemesasHoySucursales from './control/TabRemesasHoySucursales'
import TabRemesasPendientesCobertura from './control/TabRemesasPendientesCobertura'
import TabMatrizRutasRemesas from './control/TabMatrizRutasRemesas'
import TabBusquedaHistorialRemesas from './control/TabBusquedaHistorialRemesas'

const HistorialRemesas = () => {
  const { usuario } = useSession()
  const esAdminOSupervisor = ['ADMIN', 'SUPERVISOR'].includes(usuario?.rol?.toUpperCase?.())

  // Si es cajero ordinario, entra directo a la búsqueda histórica
  const [activeTab, setActiveTab] = useState(esAdminOSupervisor ? 'CAPTACION_HOY' : 'BUSQUEDA_HISTORIAL')

  return (
    <CContainer fluid className="px-0">
      {/* Cabecera del Módulo */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1 text-body fw-bold d-flex align-items-center gap-2">
            <CIcon icon={cilList} className="text-primary" />
            Consola Maestra de Remesas, Liquidez e Historial
          </h4>
          <p className="text-body-secondary small mb-0">
            Supervisión integral de captación, semáforo de cobertura de efectivo en ventanilla y motor de búsqueda histórica de giros (MOD-05).
          </p>
        </div>
      </div>

      {/* Navegación por Pestañas (Solo si es Administrador o Supervisor) */}
      {esAdminOSupervisor ? (
        <CNav variant="tabs" className="mb-4">
          <CNavItem>
            <CNavLink
              active={activeTab === 'CAPTACION_HOY'}
              onClick={() => setActiveTab('CAPTACION_HOY')}
              style={{ cursor: 'pointer' }}
              className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'CAPTACION_HOY' ? 'fw-semibold' : 'text-body-secondary'}`}
            >
              <CIcon icon={cilMoney} />
              Captación de Hoy (Origen)
            </CNavLink>
          </CNavItem>

          <CNavItem>
            <CNavLink
              active={activeTab === 'PENDIENTES_COBERTURA'}
              onClick={() => setActiveTab('PENDIENTES_COBERTURA')}
              style={{ cursor: 'pointer' }}
              className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'PENDIENTES_COBERTURA' ? 'fw-semibold' : 'text-body-secondary'}`}
            >
              <CIcon icon={cilShieldAlt} />
              Pendientes & Semáforo de Cobertura
            </CNavLink>
          </CNavItem>

          <CNavItem>
            <CNavLink
              active={activeTab === 'MATRIZ_RUTAS'}
              onClick={() => setActiveTab('MATRIZ_RUTAS')}
              style={{ cursor: 'pointer' }}
              className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'MATRIZ_RUTAS' ? 'fw-semibold' : 'text-body-secondary'}`}
            >
              <CIcon icon={cilLocationPin} />
              Matriz de Rutas
            </CNavLink>
          </CNavItem>

          <CNavItem>
            <CNavLink
              active={activeTab === 'BUSQUEDA_HISTORIAL'}
              onClick={() => setActiveTab('BUSQUEDA_HISTORIAL')}
              style={{ cursor: 'pointer' }}
              className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'BUSQUEDA_HISTORIAL' ? 'fw-semibold' : 'text-body-secondary'}`}
            >
              <CIcon icon={cilSearch} />
              Búsqueda Histórica Avanzada
              <CBadge color="primary" className="ms-1 px-2 py-1 fs-8">
                MOD-05
              </CBadge>
            </CNavLink>
          </CNavItem>
        </CNav>
      ) : null}

      {/* Contenido de la Pestaña Activa */}
      {esAdminOSupervisor && activeTab === 'CAPTACION_HOY' && <TabRemesasHoySucursales />}

      {esAdminOSupervisor && activeTab === 'PENDIENTES_COBERTURA' && <TabRemesasPendientesCobertura />}

      {esAdminOSupervisor && activeTab === 'MATRIZ_RUTAS' && <TabMatrizRutasRemesas />}

      {(!esAdminOSupervisor || activeTab === 'BUSQUEDA_HISTORIAL') && <TabBusquedaHistorialRemesas />}
    </CContainer>
  )
}

export default HistorialRemesas

