import React, { useState } from 'react'
import {
  CContainer,
  CNav,
  CNavItem,
  CNavLink,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilBan,
  cilLockLocked,
  cilShieldAlt,
  cilWarning,
} from '@coreui/icons'
import { useSession } from '../../../hooks/useSession'
import TabBitacoraAnulaciones from './TabBitacoraAnulaciones'
import TabTrazabilidadPins from './TabTrazabilidadPins'
import TabSeguridadSesiones from './TabSeguridadSesiones'

export const ConsolaAuditoriaAdmin = () => {
  const { rol } = useSession()
  const esAdminOSupervisor = ['ADMIN', 'SUPERVISOR'].includes(rol?.toUpperCase?.())

  // Pestañas disponibles: 'anulaciones', 'pins', 'seguridad'
  const [activeTab, setActiveTab] = useState('anulaciones')

  if (!esAdminOSupervisor) {
    return (
      <CContainer fluid className="px-4 py-3">
        <CAlert color="warning" className="d-flex align-items-center gap-2">
          <CIcon icon={cilWarning} size="xl" />
          <div>
            <strong>Acceso Restringido:</strong> La Consola Central de Auditoría, Anulaciones y PINs de Seguridad está reservada exclusivamente para los roles de <strong>Administrador</strong> y <strong>Supervisor</strong>.
          </div>
        </CAlert>
      </CContainer>
    )
  }

  return (
    <CContainer fluid className="px-4 py-3">
      {/* Encabezado Principal */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-1 text-body d-flex align-items-center gap-2">
            <CIcon icon={cilShieldAlt} className="text-primary" />
            Consola Central de Auditoría y Seguridad Transaccional
          </h4>
          <p className="text-body-secondary small mb-0">
            MÓDULO 3 — Trazabilidad inmutable de anulaciones, control de códigos PIN de autorización y eventos de seguridad.
          </p>
        </div>
      </div>

      {/* Navegación por Pestañas CoreUI */}
      <CNav variant="tabs" className="mb-4">
        <CNavItem>
          <CNavLink
            active={activeTab === 'anulaciones'}
            onClick={() => setActiveTab('anulaciones')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilBan} className={activeTab === 'anulaciones' ? 'text-danger' : 'text-body-secondary'} />
            Bitácora de Anulaciones
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'pins'}
            onClick={() => setActiveTab('pins')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilLockLocked} className={activeTab === 'pins' ? 'text-primary' : 'text-body-secondary'} />
            Trazabilidad de PINs (MOD-19)
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'seguridad'}
            onClick={() => setActiveTab('seguridad')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilShieldAlt} className={activeTab === 'seguridad' ? 'text-info' : 'text-body-secondary'} />
            Seguridad y Sesiones
          </CNavLink>
        </CNavItem>
      </CNav>

      {/* Contenido Dinámico de la Pestaña Activa */}
      {activeTab === 'anulaciones' && <TabBitacoraAnulaciones />}
      {activeTab === 'pins' && <TabTrazabilidadPins />}
      {activeTab === 'seguridad' && <TabSeguridadSesiones />}
    </CContainer>
  )
}

export default ConsolaAuditoriaAdmin

