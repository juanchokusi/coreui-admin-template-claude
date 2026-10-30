import React, { useState, useEffect, useCallback } from 'react'
import {
  CNavItem,
  CDropdown,
  CDropdownToggle,
  CDropdownMenu,
  CDropdownItem,
  CButton,
  CSpinner,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCheckCircle, cilWarning, cilReload, cilHistory } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { asistenciaService } from '../../services/asistenciaService'

/**
 * AttendanceQuickButton Component (MOD-17 / RN-RH-02)
 *
 * Botón contextual de 1-clic ubicado en la barra superior (AppHeader).
 * Refleja el estado en tiempo real de la jornada del colaborador:
 * - 'SIN_ENTRADA' -> Botón "Marcar Entrada"
 * - 'TRABAJANDO'  -> Menú "En Jornada" (Iniciar Refrigerio, Marcar Salida)
 * - 'EN_REFRIGERIO' -> Menú "En Refrigerio" (Terminar Refrigerio)
 * - 'JORNADA_FINALIZADA' -> Badge "Jornada Finalizada"
 *
 * Valida RN-RH-06 con alerta modal si intenta salir manteniendo caja abierta.
 */
const AttendanceQuickButton = () => {
  const { token } = useSession()
  const navigate = useNavigate()

  const [estadoData, setEstadoData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [modalSalidaCaja, setModalSalidaCaja] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState(null)

  // Cargar estado actual de hoy
  const cargarEstado = useCallback(async () => {
    if (!token) return
    try {
      const data = await asistenciaService.obtenerEstadoHoy(token)
      setEstadoData(data)
    } catch (err) {
      console.error('Error al cargar estado de asistencia en header:', err)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    cargarEstado()

    // Escuchar eventos globales de actualización de asistencia
    const handleUpdate = () => cargarEstado()
    window.addEventListener('attendance-updated', handleUpdate)

    // Intervalo de sincronización cada 3 minutos
    const interval = setInterval(cargarEstado, 180000)

    return () => {
      window.removeEventListener('attendance-updated', handleUpdate)
      clearInterval(interval)
    }
  }, [cargarEstado])

  // Ejecutar marcación
  const ejecutarMarcacion = async (tipo, observacion = null) => {
    setActionLoading(true)
    setFeedbackMsg(null)
    try {
      const res = await asistenciaService.marcarAsistencia(tipo, observacion, token)
      // Disparar evento para que otras vistas se enteren
      window.dispatchEvent(new CustomEvent('attendance-updated', { detail: { tipo, res } }))
      await cargarEstado()
    } catch (err) {
      alert(err.message || 'Error al registrar marcación.')
    } finally {
      setActionLoading(false)
    }
  }

  // Pre-validar salida con caja abierta (RN-RH-06)
  const handleSolicitarSalida = () => {
    if (estadoData?.caja_abierta) {
      setModalSalidaCaja(true)
    } else {
      if (window.confirm('¿Está seguro de registrar su SALIDA y finalizar su jornada de hoy?')) {
        ejecutarMarcacion('SALIDA')
      }
    }
  }

  const confirmarSalidaConCaja = () => {
    setModalSalidaCaja(false)
    ejecutarMarcacion('SALIDA', 'Salida confirmada por operador con advertencia de caja abierta')
  }

  if (loading) {
    return (
      <CNavItem className="d-flex align-items-center me-2">
        <CSpinner size="sm" color="primary" />
      </CNavItem>
    )
  }

  const estado = estadoData?.estado || 'SIN_ENTRADA'

  return (
    <>
      <CNavItem className="d-flex align-items-center me-2">
        {estado === 'SIN_ENTRADA' && (
          <CButton
            color="warning"
            size="sm"
            className="fw-bold d-flex align-items-center shadow-sm text-dark py-1 px-3"
            disabled={actionLoading}
            onClick={() => {
              if (window.confirm('¿Desea registrar su ENTRADA para la jornada de hoy?')) {
                ejecutarMarcacion('ENTRADA')
              }
            }}
            title="Registrar marcación de Entrada"
          >
            {actionLoading ? (
              <CSpinner size="sm" className="me-1" />
            ) : (
              <CIcon icon={cilCheckCircle} className="me-1" />
            )}
            Marcar Entrada
          </CButton>
        )}

        {estado === 'TRABAJANDO' && (
          <CDropdown variant="btn-group">
            <CDropdownToggle
              color="success"
              size="sm"
              className="fw-bold d-flex align-items-center shadow-sm text-white py-1 px-3"
              disabled={actionLoading}
            >
              {actionLoading ? (
                <CSpinner size="sm" className="me-1" />
              ) : (
                <span className="p-1 rounded-circle bg-white me-2" style={{ width: 8, height: 8 }}></span>
              )}
              En Jornada
            </CDropdownToggle>
            <CDropdownMenu>
              {estadoData?.puede_iniciar_refrigerio && (
                <CDropdownItem
                  as="button"
                  type="button"
                  onClick={() => ejecutarMarcacion('INICIO_REFRIGERIO')}
                >
                  🍽️ Iniciar Refrigerio
                </CDropdownItem>
              )}
              <CDropdownItem
                as="button"
                type="button"
                className="text-danger fw-semibold"
                onClick={handleSolicitarSalida}
              >
                🚪 Marcar Salida
              </CDropdownItem>
              <CDropdownItem divider />
              <CDropdownItem as="button" type="button" onClick={() => navigate('/rh/marcaciones')}>
                <CIcon icon={cilHistory} className="me-2" />
                Ver Mis Marcaciones
              </CDropdownItem>
            </CDropdownMenu>
          </CDropdown>
        )}

        {estado === 'EN_REFRIGERIO' && (
          <CDropdown variant="btn-group">
            <CDropdownToggle
              color="info"
              size="sm"
              className="fw-bold d-flex align-items-center shadow-sm text-white py-1 px-3"
              disabled={actionLoading}
            >
              {actionLoading ? (
                <CSpinner size="sm" className="me-1" />
              ) : (
                <span className="p-1 rounded-circle bg-white me-2" style={{ width: 8, height: 8 }}></span>
              )}
              En Refrigerio
            </CDropdownToggle>
            <CDropdownMenu>
              <CDropdownItem
                as="button"
                type="button"
                className="text-success fw-bold"
                onClick={() => ejecutarMarcacion('FIN_REFRIGERIO')}
              >
                ✅ Finalizar Refrigerio
              </CDropdownItem>
              <CDropdownItem divider />
              <CDropdownItem as="button" type="button" onClick={() => navigate('/rh/marcaciones')}>
                <CIcon icon={cilHistory} className="me-2" />
                Ver Mis Marcaciones
              </CDropdownItem>
            </CDropdownMenu>
          </CDropdown>
        )}

        {estado === 'JORNADA_FINALIZADA' && (
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            className="fw-semibold d-flex align-items-center py-1 px-2"
            onClick={() => navigate('/rh/marcaciones')}
            title="Su jornada de hoy ha finalizado. Clic para ver historial."
          >
            <CIcon icon={cilCheckCircle} className="me-1 text-success" />
            Jornada Finalizada
          </CButton>
        )}
      </CNavItem>

      {/* Modal de Advertencia de Caja Abierta al Marcar Salida (RN-RH-06) */}
      <CModal visible={modalSalidaCaja} onClose={() => setModalSalidaCaja(false)}>
        <CModalHeader className="bg-warning-subtle text-warning-emphasis">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilWarning} className="me-2 text-warning" />
            Advertencia: Caja de Ventanilla Abierta
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="mb-2">
            Estimado colaborador, el sistema ha detectado que <strong>mantiene una caja física en estado ABIERTA</strong> en esta sucursal.
          </p>
          <div className="alert alert-warning py-2 mb-2 small">
            <strong>Regla RN-RH-06:</strong> Se recomienda realizar el arqueo y cierre diario de caja antes de retirarse para evitar descuadres u omisiones al finalizar su turno.
          </div>
          <p className="mb-0 text-muted small">
            ¿Desea registrar su <strong>SALIDA</strong> de todas formas?
          </p>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={() => setModalSalidaCaja(false)}>
            Cancelar
          </CButton>
          <CButton color="warning" className="fw-bold" onClick={confirmarSalidaConCaja}>
            Sí, Marcar Salida
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default AttendanceQuickButton

