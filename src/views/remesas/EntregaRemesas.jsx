import React, { useState, useEffect } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CAlert, CButton } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilWarning } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import TablaEntregaRemesas from './componentes/TablaEntregaRemesas'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'

const EntregaRemesas = () => {
  const navigate = useNavigate()
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const [estadoCajaInfo, setEstadoCajaInfo] = useState(null)
  const { token, rol, id_sucursal: sessionBranchId } = useSession()

  const sinSucursalSeleccionada = rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')

  useEffect(() => {
    // Si es ADMIN (sucursal por defecto es 0 o 'Todas'), exigir que seleccione una sucursal de destino para la entrega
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
        console.error('Error verificando estado de caja en Entrega de Remesas:', err)
      }
    }
    verificarCaja()
  }, [token, sessionBranchId, refreshKey, sinSucursalSeleccionada])

  const esCajaAbiertaHoy = estadoCajaInfo?.estado_caja === 'ABIERTA_HOY'
  const modoSoloLectura = !sinSucursalSeleccionada && !esCajaAbiertaHoy

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>Entregas Pendientes de Remesas</strong>
            </CCardHeader>
            <CCardBody>
              {sinSucursalSeleccionada ? (
                <CAlert color="warning">
                  Por favor, seleccione una sucursal en la parte superior para visualizar las remesas pendientes de entrega.
                </CAlert>
              ) : (
                <>
                  {estadoCajaInfo?.estado_caja === 'CERRADA_HOY' && (
                    <CAlert color="danger" className="d-flex align-items-center justify-content-between mb-3 shadow-sm">
                      <div className="d-flex align-items-center">
                        <CIcon icon={cilLockLocked} size="xl" className="me-2 flex-shrink-0" />
                        <div>
                          <strong>Caja Cerrada (Modo Solo Lectura):</strong> La caja de esta sucursal ya fue cerrada el día de hoy.
                          No se permite entregar ni pagar remesas en ninguna modalidad (Efectivo, Asociado o Agente). Las opciones de <strong>Imprimir Ticket</strong> y <strong>Subir/Ver Voucher</strong> permanecen habilitadas.
                        </div>
                      </div>
                    </CAlert>
                  )}

                  {estadoCajaInfo?.estado_caja === 'SIN_CAJA_HOY' && (
                    <CAlert color="warning" className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 shadow-sm">
                      <div className="d-flex align-items-center">
                        <CIcon icon={cilWarning} size="xl" className="me-2 flex-shrink-0" />
                        <div>
                          <strong>Sin Caja Abierta Hoy (Modo Solo Lectura):</strong> Debe existir una caja abierta hoy en esta sucursal para poder entregar o pagar remesas.
                        </div>
                      </div>
                      <CButton color="primary" size="sm" className="fw-semibold text-nowrap" onClick={() => navigate('/caja/apertura')}>
                        Ir a Apertura de Caja
                      </CButton>
                    </CAlert>
                  )}

                  {estadoCajaInfo?.estado_caja === 'PENDIENTE_CIERRE' && (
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
                    <TablaEntregaRemesas 
                      refreshKey={refreshKey} 
                      idSucursalFiltro={sessionBranchId} 
                      modoSoloLectura={modoSoloLectura}
                    />
                  </div>
                </>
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
