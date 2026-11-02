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
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCheckCircle, cilWarning, cilReload, cilHistory } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { asistenciaService } from '../../services/asistenciaService'
import { authService } from '../../services/authService'
import ModalSeleccionSucursal from '../../views/remesas/componentes/ModalSeleccionSucursal'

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
 * Exclusión: Los usuarios con rol 'ADMIN' no registran asistencia operativa.
 * Si un colaborador no tiene sucursal asignada en sesión, se solicita mediante modal antes de marcar.
 */
const AttendanceQuickButton = () => {
  const { token, rol, id_sucursal, setSucursalSession } = useSession()
  const navigate = useNavigate()

  const [estadoData, setEstadoData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [modalSalidaCaja, setModalSalidaCaja] = useState(false)
  const [modalConfirmacion, setModalConfirmacion] = useState({
    visible: false,
    tipo: null,
    titulo: '',
    mensaje: '',
    color: 'primary',
  })
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)
  const [errorModalMsg, setErrorModalMsg] = useState(null)
  const [feedbackMsg, setFeedbackMsg] = useState(null)

  // Cargar estado actual de hoy
  const cargarEstado = useCallback(async () => {
    if (!token || rol === 'ADMIN') {
      setLoading(false)
      return
    }
    try {
      const data = await asistenciaService.obtenerEstadoHoy(token)
      setEstadoData(data)
    } catch (err) {
      console.error('Error al cargar estado de asistencia en header:', err)
    } finally {
      setLoading(false)
    }
  }, [token, rol])

  useEffect(() => {
    if (rol === 'ADMIN') {
      setLoading(false)
      return
    }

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
  }, [cargarEstado, rol])

  // Ejecutar marcación
  const ejecutarMarcacion = async (tipo, observacion = null) => {
    // Si el usuario no tiene sucursal seleccionada, solicitarla antes de marcar
    if (!id_sucursal || id_sucursal === '0' || id_sucursal === 0) {
      setPendingAction({ tipo, observacion })
      setModalSucursalVisible(true)
      return
    }

    setActionLoading(true)
    setFeedbackMsg(null)
    try {
      const res = await asistenciaService.marcarAsistencia(tipo, observacion, token)
      // Disparar evento para que otras vistas se enteren
      window.dispatchEvent(new CustomEvent('attendance-updated', { detail: { tipo, res } }))
      await cargarEstado()
    } catch (err) {
      setErrorModalMsg(err.message || 'Error al registrar marcación.')
    } finally {
      setActionLoading(false)
    }
  }

  // Callback al seleccionar sucursal en el modal
  const handleSucursalSelect = async (suc) => {
    try {
      setActionLoading(true)
      let currentTheme = null
      if (token) {
        const res = await authService.seleccionarSucursal(token, suc.id_sucursal)
        currentTheme = res?.theme_slug
      }
      setSucursalSession(suc.id_sucursal, suc.nombre, currentTheme)
      if (pendingAction) {
        const action = pendingAction
        setPendingAction(null)
        await asistenciaService.marcarAsistencia(action.tipo, action.observacion, token)
        window.dispatchEvent(new CustomEvent('attendance-updated', { detail: { tipo: action.tipo } }))
        await cargarEstado()
      }
    } catch (err) {
      setErrorModalMsg(err.message || 'Error al seleccionar la sucursal.')
    } finally {
      setActionLoading(false)
    }
  }

  // Solicitar confirmación con CModal (sustituye window.confirm)
  const solicitarConfirmacion = (tipo, titulo, mensajeTexto, color = 'primary') => {
    if (!id_sucursal || id_sucursal === '0' || id_sucursal === 0) {
      setPendingAction({ tipo, observacion: null })
      setModalSucursalVisible(true)
      return
    }

    setModalConfirmacion({
      visible: true,
      tipo,
      titulo,
      mensaje: mensajeTexto,
      color,
    })
  }

  const handleConfirmarModal = () => {
    const tipo = modalConfirmacion.tipo
    setModalConfirmacion((prev) => ({ ...prev, visible: false }))
    if (tipo) {
      ejecutarMarcacion(tipo)
    }
  }

  // Pre-validar salida con caja abierta (RN-RH-06)
  const handleSolicitarSalida = () => {
    if (estadoData?.caja_abierta) {
      setModalSalidaCaja(true)
    } else {
      solicitarConfirmacion(
        'SALIDA',
        'Confirmar Salida de Jornada',
        '¿Está seguro de registrar su SALIDA y finalizar su jornada de hoy?',
        'danger'
      )
    }
  }

  const confirmarSalidaConCaja = () => {
    setModalSalidaCaja(false)
    ejecutarMarcacion('SALIDA', 'Salida confirmada por operador con advertencia de caja abierta')
  }

  // Los administradores no marcan asistencia operativa
  if (rol === 'ADMIN') {
    return null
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
              solicitarConfirmacion(
                'ENTRADA',
                'Registrar Entrada',
                '¿Desea registrar su ENTRADA para la jornada del día de hoy?',
                'warning'
              )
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
                  onClick={() =>
                    solicitarConfirmacion(
                      'INICIO_REFRIGERIO',
                      'Iniciar Refrigerio',
                      '¿Desea registrar el INICIO de su refrigerio?',
                      'info'
                    )
                  }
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
                onClick={() =>
                  solicitarConfirmacion(
                    'FIN_REFRIGERIO',
                    'Finalizar Refrigerio',
                    '¿Desea registrar el FIN de su refrigerio y retomar labores?',
                    'success'
                  )
                }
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
          <CAlert color="warning" className="py-2 mb-2 small">
            <strong>Regla RN-RH-06:</strong> Se recomienda realizar el arqueo y cierre diario de caja antes de retirarse para evitar descuadres u omisiones al finalizar su turno.
          </CAlert>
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

      {/* Modal de Confirmación Estilizado CoreUI (reemplazo de window.confirm) */}
      <CModal
        visible={modalConfirmacion.visible}
        onClose={() => setModalConfirmacion((prev) => ({ ...prev, visible: false }))}
        alignment="center"
      >
        <CModalHeader className={`bg-${modalConfirmacion.color} text-${modalConfirmacion.color === 'warning' ? 'dark' : 'white'}`}>
          <CModalTitle className="d-flex align-items-center fs-5">
            <CIcon icon={modalConfirmacion.color === 'danger' ? cilWarning : cilCheckCircle} className="me-2" />
            {modalConfirmacion.titulo}
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="py-4 text-center">
          <p className="fs-6 mb-0 fw-medium">
            {modalConfirmacion.mensaje}
          </p>
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="ghost"
            onClick={() => setModalConfirmacion((prev) => ({ ...prev, visible: false }))}
            disabled={actionLoading}
          >
            Cancelar
          </CButton>
          <CButton
            color={modalConfirmacion.color}
            className={`fw-bold ${modalConfirmacion.color === 'warning' ? 'text-dark' : 'text-white'}`}
            onClick={handleConfirmarModal}
            disabled={actionLoading}
          >
            {actionLoading ? <CSpinner size="sm" className="me-1" /> : null}
            Confirmar
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal para selección de sucursal si el colaborador no tiene una fijada */}
      <ModalSeleccionSucursal
        visible={modalSucursalVisible}
        setVisible={setModalSucursalVisible}
        onSelect={handleSucursalSelect}
      />

      {/* Modal de Error con CAlert */}
      <CModal visible={!!errorModalMsg} onClose={() => setErrorModalMsg(null)} size="sm" alignment="center">
        <CModalHeader className="bg-danger text-white py-2">
          <CModalTitle className="d-flex align-items-center fs-6">
            <CIcon icon={cilWarning} className="me-2" />
            Atención
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="py-3">
          <CAlert color="danger" className="mb-0 small d-flex align-items-center border-0 p-2">
            <div>{errorModalMsg}</div>
          </CAlert>
        </CModalBody>
        <CModalFooter className="py-1">
          <CButton color="secondary" size="sm" onClick={() => setErrorModalMsg(null)}>
            Cerrar
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default AttendanceQuickButton

