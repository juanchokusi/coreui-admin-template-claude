import React, { useState, useEffect } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CButton, CAlert } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilWarning } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import PanelNuevaRemesa from './PanelNuevaRemesa'
import TablaRemesasDia from './componentes/TablaRemesasDia'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import ModalImprimirTicket from '../../components/common/ModalImprimirTicket'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'
import { tienePermiso, getFechaActualLima } from '../../utils/validaciones'

const ReceptorRemesas = () => {
  const limaHoy = getFechaActualLima()
  const navigate = useNavigate()
  // 1. Aquí inicializamos el estado: 'visible' es false por defecto.
  const [visible, setVisible] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)
  const [estadoCajaInfo, setEstadoCajaInfo] = useState(null)
  const { token, rol, id_sucursal: sessionBranchId } = useSession()
  
  const puedeVerHistorial = tienePermiso(rol, ['ADMIN', 'SUPERVISOR'])
  const sinSucursalSeleccionada = rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')

  useEffect(() => {
    // Si es ADMIN (sucursal por defecto es 0 o 'Todas'), exigir que seleccione una sucursal de origen
    if (sinSucursalSeleccionada) {
      setModalSucursalVisible(true)
    }
  }, [sinSucursalSeleccionada])

  useEffect(() => {
    const verificarCaja = async () => {
      if (!token || sinSucursalSeleccionada) {
        setEstadoCajaInfo(null)
        return
      }
      try {
        const res = await cajaService.verificarEstadoCaja(token, sessionBranchId)
        setEstadoCajaInfo(res)
      } catch (err) {
        console.error('Error verificando estado de caja en Recepción de Remesas:', err)
      }
    }
    verificarCaja()
  }, [token, sessionBranchId, refreshKey, sinSucursalSeleccionada])

  const esCajaAbiertaHoy = estadoCajaInfo?.estado_caja === 'ABIERTA_HOY'
  const esFechaHoy = fechaSeleccionada === limaHoy
  const modoSoloLectura = !sinSucursalSeleccionada && (!esCajaAbiertaHoy || !esFechaHoy)

  const handleNuevoGiro = () => {
    if (sinSucursalSeleccionada) {
      setModalSucursalVisible(true)
      return
    }
    if (modoSoloLectura) {
      return
    }
    setVisible(true)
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
                <CButton
                  color="primary"
                  onClick={handleNuevoGiro}
                  className="text-nowrap"
                  disabled={modoSoloLectura}
                  title={
                    modoSoloLectura
                      ? 'Modo solo lectura: requiere una caja abierta hoy en la sucursal para registrar giros'
                      : 'Registrar Nuevo Giro'
                  }
                >
                  Nuevo Giro
                </CButton>
              </div>
            </CCardHeader>
            <CCardBody>
              {!sinSucursalSeleccionada && estadoCajaInfo?.estado_caja === 'CERRADA_HOY' && (
                <CAlert color="danger" className="d-flex align-items-center justify-content-between mb-3 shadow-sm">
                  <div className="d-flex align-items-center">
                    <CIcon icon={cilLockLocked} size="xl" className="me-2 flex-shrink-0" />
                    <div>
                      <strong>Caja Cerrada (Modo Solo Lectura):</strong> La caja de esta sucursal ya fue cerrada el día de hoy.
                      No se permite registrar nuevos giros, ni editar o anular remesas. Las opciones de <strong>Imprimir Ticket</strong> y <strong>Subir/Ver Voucher</strong> permanecen habilitadas.
                    </div>
                  </div>
                </CAlert>
              )}

              {!sinSucursalSeleccionada && estadoCajaInfo?.estado_caja === 'SIN_CAJA_HOY' && (
                <CAlert color="warning" className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 shadow-sm">
                  <div className="d-flex align-items-center">
                    <CIcon icon={cilWarning} size="xl" className="me-2 flex-shrink-0" />
                    <div>
                      <strong>Sin Caja Abierta Hoy (Modo Solo Lectura):</strong> Debe existir una caja abierta hoy en esta sucursal para poder registrar, editar o anular remesas.
                    </div>
                  </div>
                  <CButton color="primary" size="sm" className="fw-semibold text-nowrap" onClick={() => navigate('/caja/apertura')}>
                    Ir a Apertura de Caja
                  </CButton>
                </CAlert>
              )}

              {!sinSucursalSeleccionada && estadoCajaInfo?.estado_caja === 'PENDIENTE_CIERRE' && (
                <CAlert color="danger" className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 shadow-sm">
                  <div className="d-flex align-items-center">
                    <CIcon icon={cilLockLocked} size="xl" className="me-2 flex-shrink-0" />
                    <div>
                      <strong>Caja Anterior Pendiente de Cierre (Modo Solo Lectura):</strong> Existe un turno abierto de una fecha anterior que debe cerrarse antes de operar hoy.
                    </div>
                  </div>
                  <CButton color="danger" size="sm" className="fw-semibold text-white text-nowrap" onClick={() => navigate('/caja/cajas')}>
                    Ir a Cerrar Caja Anterior
                  </CButton>
                </CAlert>
              )}

              <div className="text-medium-emphasis small">
                <TablaRemesasDia
                  refreshKey={refreshKey}
                  fechaFiltro={fechaSeleccionada}
                  modoSoloLectura={modoSoloLectura}
                />
              </div>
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
