import React, { useState } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CButton } from '@coreui/react'
import PanelNuevaRemesa from './PanelNuevaRemesa'
import TablaRemesasDia from './componentes/TablaRemesasDia'

const ReceptorRemesas = () => {
  // 1. Aquí inicializamos el estado: 'visible' es false por defecto.
  const [visible, setVisible] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const handleRemesaGuardada = () => {
    setRefreshKey((prev) => prev + 1)
    setVisible(false)
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>Recepción de Remesas del Día</strong>

              {/* 2. Al hacer clic, cambiamos el estado 'visible' a true */}
              <CButton color="primary" onClick={() => setVisible(true)}>
                Nueva Remesa
              </CButton>
            </CCardHeader>
            <CCardBody>
              <div className="text-medium-emphasis small">
                <TablaRemesasDia refreshKey={refreshKey} />
              </div>

              {/* Aquí irá el componente TablaRemesasDia más adelante */}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
      {/* Aquí insertaremos el componente PanelNuevaRemesa pasándole la prop 'visible' y 'setVisible' */}
      {visible && (
        <PanelNuevaRemesa
          visible={visible}
          setVisible={setVisible}
          onGuardadoExitoso={handleRemesaGuardada}
        />
      )}
    </>
  )
}
export default ReceptorRemesas
