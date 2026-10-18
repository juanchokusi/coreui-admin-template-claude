import React, { useState } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CButton } from '@coreui/react'
import PanelNuevaRemesa from './PanelNuevaRemesa'
import TablaRemesasDia from './componentes/TablaRemesasDia'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import ModalImprimirTicket from '../../components/common/ModalImprimirTicket'
import { useSession } from '../../hooks/useSession'
import { tienePermiso, getFechaActualLima } from '../../utils/validaciones'

const ReceptorRemesas = () => {
  const limaHoy = getFechaActualLima()
  // 1. Aquí inicializamos el estado: 'visible' es false por defecto.
  const [visible, setVisible] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)
  const { rol, id_sucursal: sessionBranchId, setSucursalSession } = useSession()
  
  const puedeVerHistorial = tienePermiso(rol, ['ADMIN', 'SUPERVISOR'])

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

  const handleRemesaGuardada = (idRemesa) => {
    setRefreshKey((prev) => prev + 1)
    setVisible(false)
    if (idRemesa) {
      setRemesaAImprimirId(idRemesa)
      setModalImprimirVisible(true)
    }
  }



  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>
                {fechaSeleccionada === limaHoy
                  ? 'Recepción de Giros del Día' 
                  : `Remesas del ${fechaSeleccionada.split('-').reverse().join('/')}`}
              </strong>

              <div className="d-flex gap-3 align-items-center">
                <input 
                  type="date" 
                  className="form-control form-control-sm" 
                  value={fechaSeleccionada}
                  onChange={(e) => setFechaSeleccionada(e.target.value)}
                  max={limaHoy} 
                  disabled={!puedeVerHistorial}
                  title={!puedeVerHistorial ? "No tiene permisos para ver fechas pasadas" : ""}
                />
                <CButton color="primary" onClick={handleNuevoGiro} className="text-nowrap">
                  Nuevo Giro
                </CButton>
              </div>
            </CCardHeader>
            <CCardBody>
              <div className="text-medium-emphasis small">
                <TablaRemesasDia refreshKey={refreshKey} fechaFiltro={fechaSeleccionada} />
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

      {/* Modal Imprimir Ticket para Giros recién registrados */}
      {modalImprimirVisible && (
        <ModalImprimirTicket
          visible={modalImprimirVisible}
          idRemesa={remesaAImprimirId}
          tipoTicket="recepcion"
          onClose={() => {
            setModalImprimirVisible(false)
            setRemesaAImprimirId(null)
          }}
        />
      )}
    </>
  )
}
export default ReceptorRemesas
