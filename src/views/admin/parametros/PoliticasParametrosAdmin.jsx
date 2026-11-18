import React, { useState } from 'react'
import {
  CContainer,
  CNav,
  CNavItem,
  CNavLink,
  CBadge,
  CCard,
  CCardBody,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSettings,
  cilMoney,
  cilSpreadsheet,
  cilShieldAlt,
} from '@coreui/icons'
import PizarraTipoCambio from './PizarraTipoCambio'
import TarifarioRemesas from './TarifarioRemesas'
import UmbralesSupervisionPin from './UmbralesSupervisionPin'

const PoliticasParametrosAdmin = () => {
  const [activeTab, setActiveTab] = useState('PIZARRA_TC')

  return (
    <CContainer fluid className="px-0">
      {/* Cabecera del Módulo */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1 text-body fw-bold d-flex align-items-center gap-2">
            <CIcon icon={cilSettings} className="text-primary" />
            Políticas y Parámetros Globales
          </h4>
          <p className="text-body-secondary small mb-0">
            Gobierno financiero, cotizaciones oficiales diarias, matrices de tarifarios y umbrales de supervisión de la empresa.
          </p>
        </div>
      </div>

      {/* Navegación por Pestañas */}
      <CNav variant="tabs" className="mb-4">
        <CNavItem>
          <CNavLink
            active={activeTab === 'PIZARRA_TC'}
            onClick={() => setActiveTab('PIZARRA_TC')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
          >
            <CIcon icon={cilMoney} />
            Pizarra de Tipo de Cambio
            <CBadge color="success" className="ms-1 px-2 py-1 fs-8">
              Fase B1
            </CBadge>
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'TARIFARIO_REMESAS'}
            onClick={() => setActiveTab('TARIFARIO_REMESAS')}
            style={{ cursor: 'pointer' }}
            className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'TARIFARIO_REMESAS' ? 'fw-semibold' : 'text-body-secondary'}`}
          >
            <CIcon icon={cilSpreadsheet} />
            Tarifario de Remesas
            <CBadge color="success" className="ms-1 px-2 py-1 fs-8">
              Fase B2
            </CBadge>
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'UMBRALES_PIN'}
            onClick={() => setActiveTab('UMBRALES_PIN')}
            style={{ cursor: 'pointer' }}
            className={`d-flex align-items-center gap-2 py-2 px-3 ${activeTab === 'UMBRALES_PIN' ? 'fw-semibold' : 'text-body-secondary'}`}
          >
            <CIcon icon={cilShieldAlt} />
            Umbrales y Supervisión PIN
            <CBadge color="success" className="ms-1 px-2 py-1 fs-8">
              Fase B3
            </CBadge>
          </CNavLink>
        </CNavItem>
      </CNav>

      {/* Contenido de la Pestaña Activa */}
      {activeTab === 'PIZARRA_TC' && <PizarraTipoCambio />}

      {activeTab === 'TARIFARIO_REMESAS' && <TarifarioRemesas />}

      {activeTab === 'UMBRALES_PIN' && <UmbralesSupervisionPin />}
    </CContainer>
  )
}

export default PoliticasParametrosAdmin

