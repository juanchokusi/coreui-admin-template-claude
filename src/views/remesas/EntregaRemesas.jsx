import React, { useState, useEffect } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CAlert } from '@coreui/react'
import TablaEntregaRemesas from './componentes/TablaEntregaRemesas'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import { useSession } from '../../hooks/useSession'

const EntregaRemesas = () => {
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const { rol, id_sucursal: sessionBranchId } = useSession()

  useEffect(() => {
    // Si es ADMIN (sucursal por defecto es 0 o 'Todas'), exigir que seleccione una sucursal de destino para la entrega
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
    }
  }, [rol, sessionBranchId])

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>Entregas Pendientes de Remesas</strong>
            </CCardHeader>
            <CCardBody>
              {rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0') ? (
                <CAlert color="warning">
                  Por favor, seleccione una sucursal en la parte superior para visualizar las remesas pendientes de entrega.
                </CAlert>
              ) : (
                <div className="text-medium-emphasis small">
                  <TablaEntregaRemesas 
                    refreshKey={refreshKey} 
                    idSucursalFiltro={sessionBranchId} 
                  />
                </div>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Modal de advertencia de sucursal para administradores */}
      <ModalAdvertenciaSucursal
        visible={modalSucursalVisible}
        setVisible={setModalSucursalVisible}
      />
    </>
  )
}

export default EntregaRemesas
