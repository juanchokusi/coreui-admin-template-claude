import React, { useState } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CButton } from '@coreui/react'
import PanelNuevaRemesa from './PanelNuevaRemesa'
import TablaRemesasDia from './componentes/TablaRemesasDia'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import { useSession } from '../../hooks/useSession'

const ReceptorRemesas = () => {
  // 1. Aquí inicializamos el estado: 'visible' es false por defecto.
  const [visible, setVisible] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const { rol, id_sucursal: sessionBranchId, setSucursalSession } = useSession()

  React.useEffect(() => {
    // Si es ADMIN (sucursal por defecto es 0 o 'Todas'), exigir que seleccione una sucursal de origen
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
    }
  }, [rol, sessionBranchId])

  const handleNuevoGiro = () => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
    } else {
      setVisible(true)
    }
  }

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
              <strong>Recepción de Giros del Día</strong>

              {/* 2. Al hacer clic, cambiamos el estado 'visible' a true o exigimos sucursal */}
              <CButton color="primary" onClick={handleNuevoGiro}>
                Nuevo Giro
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
          idSucursalOrigen={sessionBranchId}
        />
      )}

      {/* Modal de advertencia de sucursal para administradores */}
      <ModalAdvertenciaSucursal
        visible={modalSucursalVisible}
        setVisible={setModalSucursalVisible}
      />
    </>
  )
}
export default ReceptorRemesas
