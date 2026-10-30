import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CCard,
  CCardHeader,
  CCardBody,
  CRow,
  CCol,
  CButton,
  CBadge,
  CSpinner,
  CAlert,
  CFormSelect,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilClock,
  cilCheckCircle,
  cilWarning,
  cilReload,
  cilHistory,
  cilCalendar,
  cilUser,
} from '@coreui/icons'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { useSession } from '../../hooks/useSession'
import { asistenciaService } from '../../services/asistenciaService'

/**
 * Vista de Mis Marcaciones de Asistencia (MOD-17 / RN-RH-02)
 *
 * Panel personal del colaborador autenticado para:
 * 1. Monitoreo en vivo de su reloj y estado de la jornada hoy.
 * 2. Acciones contextuales del ciclo continuo (RN-RH-03, RN-RH-04).
 * 3. Alerta de caja física abierta al marcar salida (RN-RH-06).
 * 4. Consulta de bitácora mensual de asistencia y cómputo de horas.
 */
const MisMarcaciones = () => {
  const { token, nombre } = useSession()

  // Reloj digital en vivo
  const [horaActual, setHoraActual] = useState(new Date())

  // Estados de Asistencia Hoy
  const [estadoHoy, setEstadoHoy] = useState(null)
  const [loadingHoy, setLoadingHoy] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [mensaje, setMensaje] = useState(null)

  // Modal para caja abierta (RN-RH-06)
  const [modalCajaAbierta, setModalCajaAbierta] = useState(false)

  // Filtros de historial mensual
  const [mesSeleccionado, setMesSeleccionado] = useState(new Date().getMonth() + 1)
  const [anioSeleccionado, setAnioSeleccionado] = useState(new Date().getFullYear())
  const [historialMes, setHistorialMes] = useState([])
  const [loadingHistorial, setLoadingHistorial] = useState(false)

  // Actualizar reloj cada segundo
  useEffect(() => {
    const timer = setInterval(() => setHoraActual(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Cargar estado de hoy
  const cargarEstadoHoy = useCallback(async () => {
    if (!token) return
    try {
      setLoadingHoy(true)
      const data = await asistenciaService.obtenerEstadoHoy(token)
      setEstadoHoy(data)
    } catch (err) {
      console.error('Error al cargar estado de hoy:', err)
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setLoadingHoy(false)
    }
  }, [token])

  // Cargar historial del mes seleccionado
  const cargarHistorial = useCallback(async () => {
    if (!token) return
    try {
      setLoadingHistorial(true)
      const data = await asistenciaService.listarMisMarcacionesMes(anioSeleccionado, mesSeleccionado, token)
      setHistorialMes(data)
    } catch (err) {
      console.error('Error al cargar historial del mes:', err)
    } finally {
      setLoadingHistorial(false)
    }
  }, [token, anioSeleccionado, mesSeleccionado])

  useEffect(() => {
    cargarEstadoHoy()
    cargarHistorial()

    const handleUpdate = () => {
      cargarEstadoHoy()
      cargarHistorial()
    }
    window.addEventListener('attendance-updated', handleUpdate)

    return () => window.removeEventListener('attendance-updated', handleUpdate)
  }, [cargarEstadoHoy, cargarHistorial])

  // Ejecutar marcación
  const ejecutarMarcacion = async (tipo, observacion = null) => {
    setSubmitting(true)
    setMensaje(null)
    try {
      const res = await asistenciaService.marcarAsistencia(tipo, observacion, token)
      setMensaje({ tipo: 'success', texto: res.mensaje || `Marcación de ${tipo} registrada.` })
      window.dispatchEvent(new CustomEvent('attendance-updated', { detail: { tipo, res } }))
      await cargarEstadoHoy()
      await cargarHistorial()
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  // Pre-validar salida ante caja abierta (RN-RH-06)
  const handleBotonSalida = () => {
    if (estadoHoy?.caja_abierta) {
      setModalCajaAbierta(true)
    } else {
      if (window.confirm('¿Está seguro de registrar su SALIDA y dar por concluida su jornada de hoy?')) {
        ejecutarMarcacion('SALIDA')
      }
    }
  }

  const confirmarSalidaCaja = () => {
    setModalCajaAbierta(false)
    ejecutarMarcacion('SALIDA', 'Salida confirmada por operador con advertencia de caja abierta')
  }

  // Cálculos estadísticos del mes
  const statsMes = useMemo(() => {
    let diasAsistidos = 0
    let totalMinutos = 0
    let incompletos = 0

    historialMes.forEach((item) => {
      if (item.entrada) diasAsistidos++
      if (item.minutos_trabajados) totalMinutos += Number(item.minutos_trabajados)
      if (item.estado_dia === 'INCOMPLETO') incompletos++
    })

    const horas = Math.floor(totalMinutos / 60)
    const minutos = totalMinutos % 60

    return {
      diasAsistidos,
      horasTexto: `${horas}h ${minutos}m`,
      incompletos,
    }
  }, [historialMes])

  const formatearHora = (isoStr) => {
    if (!isoStr) return '—'
    try {
      const date = typeof isoStr === 'string' ? parseISO(isoStr) : isoStr
      return format(date, 'hh:mm:ss a', { locale: es })
    } catch {
      return isoStr
    }
  }

  const estado = estadoHoy?.estado || 'SIN_ENTRADA'

  return (
    <div className="fade-in">
      {/* Encabezado */}
      <CRow className="mb-3 align-items-center">
        <CCol md={8}>
          <h3 className="mb-1 text-primary fw-bold d-flex align-items-center">
            <CIcon icon={cilClock} className="me-2 text-primary" size="xl" />
            Control de Asistencia — Mis Marcaciones
          </h3>
          <p className="text-body-secondary mb-0">
            Registro personal de jornada diaria, control de refrigerio y bitácora de asistencia mensual.
          </p>
        </CCol>
        <CCol md={4} className="text-md-end mt-2 mt-md-0">
          <CButton
            color="primary"
            variant="outline"
            size="sm"
            onClick={() => {
              cargarEstadoHoy()
              cargarHistorial()
            }}
            disabled={loadingHoy || loadingHistorial}
          >
            <CIcon icon={cilReload} className="me-1" />
            Actualizar
          </CButton>
        </CCol>
      </CRow>

      {/* Alerta de feedback */}
      {mensaje && (
        <CAlert
          color={mensaje.tipo}
          dismissible
          onClose={() => setMensaje(null)}
          className="mb-3 d-flex align-items-center shadow-sm"
        >
          <CIcon
            icon={mensaje.tipo === 'success' ? cilCheckCircle : cilWarning}
            className="me-2 flex-shrink-0"
            size="lg"
          />
          <div>{mensaje.texto}</div>
        </CAlert>
      )}

      {/* Tarjeta Principal: Estado del Día y Reloj en Vivo */}
      <CCard className="mb-4 shadow-sm border-0">
        <CCardHeader className="bg-primary text-white py-3">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div className="d-flex align-items-center">
              <CIcon icon={cilUser} className="me-2" />
              <strong className="fs-6">Colaborador: {estadoHoy?.nombre_empleado || nombre || 'Usuario'}</strong>
            </div>
            <div className="badge bg-light text-primary px-3 py-2 fs-6 fw-bold">
              📅 {format(horaActual, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: es })}
            </div>
          </div>
        </CCardHeader>
        <CCardBody className="p-4">
          <CRow className="align-items-center">
            {/* Reloj Digital */}
            <CCol lg={4} className="text-center border-end-lg py-3">
              <div className="text-body-secondary text-uppercase fw-semibold mb-1" style={{ letterSpacing: '2px' }}>
                Hora Actual del Sistema
              </div>
              <div
                className="font-monospace fw-bold text-primary display-5 my-2"
                style={{ letterSpacing: '1px' }}
              >
                {format(horaActual, 'hh:mm:ss')}
                <span className="fs-4 ms-2">{format(horaActual, 'a')}</span>
              </div>
              <div className="text-muted small">
                Sincronizado con el servidor • {horaActual.getSeconds() % 2 === 0 ? '●' : '○'} En vivo
              </div>
            </CCol>

            {/* Estado de la Jornada Hoy */}
            <CCol lg={4} className="text-center py-3 border-end-lg">
              <div className="text-body-secondary text-uppercase fw-semibold mb-2">
                Estado de su Jornada Hoy
              </div>
              {loadingHoy ? (
                <CSpinner color="primary" />
              ) : (
                <>
                  {estado === 'SIN_ENTRADA' && (
                    <CBadge color="warning" className="px-4 py-2 fs-6 text-dark shadow-sm">
                      ⏳ SIN MARCACIÓN DE ENTRADA
                    </CBadge>
                  )}
                  {estado === 'TRABAJANDO' && (
                    <CBadge color="success" className="px-4 py-2 fs-6 shadow-sm">
                      🟢 JORNADA ACTIVA (TRABAJANDO)
                    </CBadge>
                  )}
                  {estado === 'EN_REFRIGERIO' && (
                    <CBadge color="info" className="px-4 py-2 fs-6 shadow-sm">
                      🍽️ EN REFRIGERIO
                    </CBadge>
                  )}
                  {estado === 'JORNADA_FINALIZADA' && (
                    <CBadge color="secondary" className="px-4 py-2 fs-6 shadow-sm">
                      🏁 JORNADA FINALIZADA
                    </CBadge>
                  )}
                </>
              )}
              {estadoHoy?.caja_abierta && (
                <div className="mt-2 text-warning small fw-semibold">
                  ⚠️ Tiene una caja física abierta en la sucursal
                </div>
              )}
            </CCol>

            {/* Botones de Acción Inmediata (RN-RH-03, RN-RH-04) */}
            <CCol lg={4} className="text-center py-3">
              <div className="text-body-secondary text-uppercase fw-semibold mb-2">
                Acción Rápida
              </div>
              <div className="d-grid gap-2 col-10 mx-auto">
                {/* 1. Entrada */}
                {estadoHoy?.puede_marcar_entrada && (
                  <CButton
                    color="warning"
                    size="lg"
                    className="fw-bold text-dark shadow"
                    disabled={submitting}
                    onClick={() => {
                      if (window.confirm('¿Desea registrar su ENTRADA para el día de hoy?')) {
                        ejecutarMarcacion('ENTRADA')
                      }
                    }}
                  >
                    {submitting ? <CSpinner size="sm" className="me-2" /> : '👉 '}
                    Marcar Entrada
                  </CButton>
                )}

                {/* 2. Iniciar Refrigerio */}
                {estadoHoy?.puede_iniciar_refrigerio && (
                  <CButton
                    color="info"
                    size="lg"
                    className="fw-bold text-white shadow-sm"
                    disabled={submitting}
                    onClick={() => {
                      if (window.confirm('¿Desea registrar el INICIO de su refrigerio?')) {
                        ejecutarMarcacion('INICIO_REFRIGERIO')
                      }
                    }}
                  >
                    {submitting ? <CSpinner size="sm" className="me-2" /> : '🍽️ '}
                    Iniciar Refrigerio
                  </CButton>
                )}

                {/* 3. Finalizar Refrigerio */}
                {estadoHoy?.puede_finalizar_refrigerio && (
                  <CButton
                    color="success"
                    size="lg"
                    className="fw-bold text-white shadow"
                    disabled={submitting}
                    onClick={() => {
                      if (window.confirm('¿Desea registrar el FIN de su refrigerio y retomar labores?')) {
                        ejecutarMarcacion('FIN_REFRIGERIO')
                      }
                    }}
                  >
                    {submitting ? <CSpinner size="sm" className="me-2" /> : '✅ '}
                    Terminar Refrigerio
                  </CButton>
                )}

                {/* 4. Marcar Salida */}
                {estadoHoy?.puede_marcar_salida && (
                  <CButton
                    color="danger"
                    size="lg"
                    className="fw-bold text-white shadow-sm"
                    disabled={submitting}
                    onClick={handleBotonSalida}
                  >
                    {submitting ? <CSpinner size="sm" className="me-2" /> : '🚪 '}
                    Marcar Salida
                  </CButton>
                )}

                {/* Jornada Finalizada */}
                {estado === 'JORNADA_FINALIZADA' && (
                  <div className="p-3 bg-body-tertiary rounded text-muted small">
                    ✅ Ha completado todas sus marcas de la jornada hoy.
                  </div>
                )}
              </div>
            </CCol>
          </CRow>

          {/* Fila de Marcas del Día */}
          <hr className="my-4" />
          <h6 className="text-uppercase text-body-secondary fw-bold mb-3 small">
            Marcaciones Registradas en el Día (Hoy: {format(new Date(), 'dd/MM/yyyy')})
          </h6>
          <CRow className="g-3">
            <CCol sm={6} md={3}>
              <div className="p-3 border rounded bg-body-tertiary text-center">
                <span className="small text-muted d-block mb-1">Entrada</span>
                <strong className="fs-5 text-success">
                  {formatearHora(estadoHoy?.hora_entrada)}
                </strong>
              </div>
            </CCol>
            <CCol sm={6} md={3}>
              <div className="p-3 border rounded bg-body-tertiary text-center">
                <span className="small text-muted d-block mb-1">Inicio Refrigerio</span>
                <strong className="fs-5 text-info">
                  {formatearHora(estadoHoy?.hora_inicio_refrigerio)}
                </strong>
              </div>
            </CCol>
            <CCol sm={6} md={3}>
              <div className="p-3 border rounded bg-body-tertiary text-center">
                <span className="small text-muted d-block mb-1">Fin Refrigerio</span>
                <strong className="fs-5 text-primary">
                  {formatearHora(estadoHoy?.hora_fin_refrigerio)}
                </strong>
              </div>
            </CCol>
            <CCol sm={6} md={3}>
              <div className="p-3 border rounded bg-body-tertiary text-center">
                <span className="small text-muted d-block mb-1">Salida</span>
                <strong className="fs-5 text-danger">
                  {formatearHora(estadoHoy?.hora_salida)}
                </strong>
              </div>
            </CCol>
          </CRow>
        </CCardBody>
      </CCard>

      {/* Sección 2: Historial y Bitácora Mensual */}
      <CCard className="shadow-sm border-0">
        <CCardHeader className="bg-body-tertiary py-3">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <h5 className="mb-0 fw-bold d-flex align-items-center">
              <CIcon icon={cilHistory} className="me-2 text-primary" />
              Historial de Asistencia Mensual
            </h5>
            <div className="d-flex align-items-center gap-2">
              <CFormSelect
                size="sm"
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(Number(e.target.value))}
                style={{ width: '150px' }}
              >
                <option value={1}>Enero</option>
                <option value={2}>Febrero</option>
                <option value={3}>Marzo</option>
                <option value={4}>Abril</option>
                <option value={5}>Mayo</option>
                <option value={6}>Junio</option>
                <option value={7}>Julio</option>
                <option value={8}>Agosto</option>
                <option value={9}>Septiembre</option>
                <option value={10}>Octubre</option>
                <option value={11}>Noviembre</option>
                <option value={12}>Diciembre</option>
              </CFormSelect>

              <CFormSelect
                size="sm"
                value={anioSeleccionado}
                onChange={(e) => setAnioSeleccionado(Number(e.target.value))}
                style={{ width: '100px' }}
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </CFormSelect>
            </div>
          </div>
        </CCardHeader>
        <CCardBody className="p-4">
          {/* Tarjetas de Resumen Mensual */}
          <CRow className="g-3 mb-4">
            <CCol md={4}>
              <div className="p-3 border rounded text-center bg-primary-subtle text-primary-emphasis">
                <span className="small d-block mb-1 fw-semibold">Días Asistidos</span>
                <strong className="fs-4">{statsMes.diasAsistidos} días</strong>
              </div>
            </CCol>
            <CCol md={4}>
              <div className="p-3 border rounded text-center bg-success-subtle text-success-emphasis">
                <span className="small d-block mb-1 fw-semibold">Total Horas Trabajadas</span>
                <strong className="fs-4">{statsMes.horasTexto}</strong>
              </div>
            </CCol>
            <CCol md={4}>
              <div className="p-3 border rounded text-center bg-warning-subtle text-warning-emphasis">
                <span className="small d-block mb-1 fw-semibold">Jornadas Incompletas (Sin Salida)</span>
                <strong className="fs-4">{statsMes.incompletos} días</strong>
              </div>
            </CCol>
          </CRow>

          {/* Tabla de Bitácora */}
          {loadingHistorial ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <div className="text-muted mt-2">Cargando marcaciones del mes...</div>
            </div>
          ) : historialMes.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <CIcon icon={cilCalendar} size="3xl" className="mb-2 text-body-tertiary" />
              <p className="mb-0">No se encontraron marcaciones registradas para el período seleccionado.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" className="border">
                <CTableHead className="table-light">
                  <CTableRow>
                    <CTableHeaderCell>Fecha</CTableHeaderCell>
                    <CTableHeaderCell>Entrada</CTableHeaderCell>
                    <CTableHeaderCell>Inicio Ref.</CTableHeaderCell>
                    <CTableHeaderCell>Fin Ref.</CTableHeaderCell>
                    <CTableHeaderCell>Salida</CTableHeaderCell>
                    <CTableHeaderCell>Tiempo Efectivo</CTableHeaderCell>
                    <CTableHeaderCell>Estado</CTableHeaderCell>
                    <CTableHeaderCell>Método</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {historialMes.map((row, idx) => {
                    const horas = Math.floor((row.minutos_trabajados || 0) / 60)
                    const minutos = (row.minutos_trabajados || 0) % 60
                    return (
                      <CTableRow key={idx}>
                        <CTableDataCell className="fw-semibold">
                          {format(parseISO(row.fecha), 'dd/MM/yyyy (EEE)', { locale: es })}
                        </CTableDataCell>
                        <CTableDataCell>{formatearHora(row.entrada)}</CTableDataCell>
                        <CTableDataCell>{formatearHora(row.inicio_refrigerio)}</CTableDataCell>
                        <CTableDataCell>{formatearHora(row.fin_refrigerio)}</CTableDataCell>
                        <CTableDataCell>{formatearHora(row.salida)}</CTableDataCell>
                        <CTableDataCell className="fw-bold text-primary">
                          {row.minutos_trabajados > 0 ? `${horas}h ${minutos}m` : '—'}
                        </CTableDataCell>
                        <CTableDataCell>
                          {row.estado_dia === 'COMPLETO' && (
                            <CBadge color="success">COMPLETO</CBadge>
                          )}
                          {row.estado_dia === 'EN_CURSO' && (
                            <CBadge color="info">EN CURSO</CBadge>
                          )}
                          {row.estado_dia === 'INCOMPLETO' && (
                            <CBadge color="warning" className="text-dark">INCOMPLETO</CBadge>
                          )}
                          {row.estado_dia === 'SIN_MARCA' && (
                            <CBadge color="secondary">SIN MARCA</CBadge>
                          )}
                        </CTableDataCell>
                        <CTableDataCell>
                          <span className="badge bg-secondary-subtle text-secondary small">
                            {row.metodo || 'WEB'}
                          </span>
                          {row.observacion && (
                            <div className="small text-muted text-truncate" style={{ maxWidth: '180px' }} title={row.observacion}>
                              {row.observacion}
                            </div>
                          )}
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                </CTableBody>
              </CTable>
            </div>
          )}
        </CCardBody>
      </CCard>

      {/* Modal de Advertencia de Caja Abierta al Marcar Salida (RN-RH-06) */}
      <CModal visible={modalCajaAbierta} onClose={() => setModalCajaAbierta(false)}>
        <CModalHeader className="bg-warning-subtle text-warning-emphasis">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilWarning} className="me-2 text-warning" />
            Advertencia: Caja de Ventanilla Abierta
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="mb-2">
            Estimado(a) <strong>{nombre || 'Colaborador'}</strong>, el sistema ha detectado que mantiene una <strong>caja física en estado ABIERTA</strong> en sucursal.
          </p>
          <div className="alert alert-warning py-2 mb-2 small">
            <strong>Regla RN-RH-06:</strong> Se recomienda realizar el arqueo y cierre diario de caja antes de retirarse para evitar descuadres u omisiones al finalizar su turno.
          </div>
          <p className="mb-0 text-muted small">
            ¿Desea registrar su <strong>SALIDA</strong> de todas formas?
          </p>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={() => setModalCajaAbierta(false)}>
            Cancelar
          </CButton>
          <CButton color="warning" className="fw-bold" onClick={confirmarSalidaCaja}>
            Sí, Marcar Salida
          </CButton>
        </CModalFooter>
      </CModal>
    </div>
  )
}

export default MisMarcaciones

