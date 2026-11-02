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
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormTextarea,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CAvatar,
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
  cilCalendar,
  cilUser,
  cilPlus,
  cilSearch,
  cilShieldAlt,
  cilBuilding,
} from '@coreui/icons'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { asistenciaService } from '../../services/asistenciaService'
import { branchService } from '../../services/branchService'
import { getFechaActualLima } from '../../utils/validaciones'
import CardGenerico from '../../components/common/CardGenerico'

/**
 * Vista de Supervisión y Monitoreo de Asistencia (MOD-17 / RN-RH-07)
 *
 * Consola en tiempo real para Administradores y Supervisores:
 * 1. Monitoreo en vivo del personal por sucursal y fecha.
 * 2. Indicadores diarios (presentes, en refrigerio, finalizados, ausentes).
 * 3. Registro excepcional de marcaciones manuales por contingencia con auditoría inmutable.
 */
const GestionAsistencia = () => {
  const limaHoy = getFechaActualLima()
  const { token, rol, id_sucursal: sessionBranchId, sucursal } = useSession()
  const navigate = useNavigate()

  const canManage = rol === 'ADMIN' || rol === 'SUPERVISOR'

  // Filtros
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)
  const [sucursalFiltro, setSucursalFiltro] = useState(sessionBranchId && sessionBranchId !== '0' ? Number(sessionBranchId) : 0)
  const [filtroTexto, setFiltroTexto] = useState('')

  // Datos
  const [sucursales, setSucursales] = useState([])
  const [personalAsistencia, setPersonalAsistencia] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mensaje, setMensaje] = useState(null)

  // Modal Marcación Manual
  const [modalManual, setModalManual] = useState(false)
  const [modalManualError, setModalManualError] = useState('')
  const [submittingManual, setSubmittingManual] = useState(false)
  const [manualForm, setManualForm] = useState({
    idEmpleado: '',
    nombreEmpleado: '',
    idSucursal: '',
    tipo: 'ENTRADA',
    fechaHora: '',
    motivo: '',
  })

  // Cargar lista de sucursales activas
  useEffect(() => {
    if (!token || !canManage) return
    branchService
      .listarSucursalesActivas(token)
      .then((data) => setSucursales(data || []))
      .catch((err) => console.error('Error al listar sucursales:', err))
  }, [token, canManage])

  // Cargar asistencia de la fecha y sucursal
  const cargarAsistencia = useCallback(async () => {
    if (!token) return
    try {
      setCargando(true)
      const data = await asistenciaService.listarAsistenciaSucursalDia(
        sucursalFiltro > 0 ? sucursalFiltro : null,
        fechaSeleccionada,
        token
      )
      setPersonalAsistencia(data || [])
    } catch (err) {
      console.error('Error al cargar consola de asistencia:', err)
      setMensaje({ tipo: 'danger', texto: err.message || 'Error al cargar datos de asistencia.' })
    } finally {
      setCargando(false)
    }
  }, [token, sucursalFiltro, fechaSeleccionada])

  useEffect(() => {
    cargarAsistencia()

    const handleUpdate = () => cargarAsistencia()
    window.addEventListener('attendance-updated', handleUpdate)

    // Auto-refresco cada 2 minutos en vista de supervisión
    const interval = setInterval(cargarAsistencia, 120000)

    return () => {
      window.removeEventListener('attendance-updated', handleUpdate)
      clearInterval(interval)
    }
  }, [cargarAsistencia])

  // KPIs calculados
  const kpis = useMemo(() => {
    const total = personalAsistencia.length
    let trabajando = 0
    let enRefrigerio = 0
    let finalizados = 0
    let sinEntrada = 0

    personalAsistencia.forEach((p) => {
      if (p.estado_asistencia === 'TRABAJANDO') trabajando++
      else if (p.estado_asistencia === 'EN_REFRIGERIO') enRefrigerio++
      else if (p.estado_asistencia === 'JORNADA_FINALIZADA') finalizados++
      else sinEntrada++
    })

    return { total, trabajando, enRefrigerio, finalizados, sinEntrada }
  }, [personalAsistencia])

  // Filtrado en vivo por texto (nombre, cargo, sucursal)
  const personalFiltrado = useMemo(() => {
    if (!filtroTexto.trim()) return personalAsistencia
    const q = filtroTexto.toLowerCase()
    return personalAsistencia.filter(
      (p) =>
        `${p.nombres} ${p.apellidos}`.toLowerCase().includes(q) ||
        (p.cargo && p.cargo.toLowerCase().includes(q)) ||
        (p.nombre_sucursal && p.nombre_sucursal.toLowerCase().includes(q))
    )
  }, [personalAsistencia, filtroTexto])

  // Abrir modal de marcación manual
  const abrirModalManual = (empleado = null) => {
    // Generar formato ISO local para datetime-local
    const ahora = new Date()
    const tzOffset = ahora.getTimezoneOffset() * 60000
    const localISOTime = new Date(ahora.getTime() - tzOffset).toISOString().slice(0, 16)

    setModalManualError('')
    setManualForm({
      idEmpleado: empleado ? empleado.id_empleado : (personalAsistencia[0]?.id_empleado || ''),
      nombreEmpleado: empleado ? `${empleado.nombres} ${empleado.apellidos}` : '',
      idSucursal: empleado ? empleado.id_sucursal : (sucursalFiltro > 0 ? sucursalFiltro : (sucursales[0]?.id_sucursal || '')),
      tipo: 'ENTRADA',
      fechaHora: localISOTime,
      motivo: '',
    })
    setModalManual(true)
  }

  // Guardar marcación manual
  const handleGuardarManual = async (e) => {
    e.preventDefault()
    setModalManualError('')
    if (!manualForm.idEmpleado) {
      setModalManualError('Debe seleccionar un colaborador.')
      return
    }
    if (!manualForm.idSucursal) {
      setModalManualError('Debe indicar la sucursal de la marcación.')
      return
    }
    if (!manualForm.motivo.trim() || manualForm.motivo.trim().length < 5) {
      setModalManualError('Debe ingresar un motivo o justificación de contingencia válido (mínimo 5 caracteres).')
      return
    }

    try {
      setSubmittingManual(true)
      const res = await asistenciaService.registrarMarcacionManual({
        idEmpleado: manualForm.idEmpleado,
        idSucursal: manualForm.idSucursal,
        tipo: manualForm.tipo,
        fechaHora: manualForm.fechaHora,
        motivo: manualForm.motivo.trim(),
      }, token)

      setMensaje({ tipo: 'success', texto: res.mensaje || 'Marcación manual registrada exitosamente.' })
      setModalManual(false)
      window.dispatchEvent(new CustomEvent('attendance-updated'))
      await cargarAsistencia()
    } catch (err) {
      setModalManualError(err.message || 'Error al registrar marcación manual.')
    } finally {
      setSubmittingManual(false)
    }
  }

  const formatearHora = (isoStr) => {
    if (!isoStr) return '—'
    try {
      const date = typeof isoStr === 'string' ? parseISO(isoStr) : isoStr
      return format(date, 'hh:mm:ss a', { locale: es })
    } catch {
      return isoStr
    }
  }

  // Restricción para no supervisores
  if (!canManage) {
    return (
      <CardGenerico className="text-center p-5 shadow-sm border-warning">
        <CCardBody>
          <CIcon icon={cilShieldAlt} size="3xl" className="text-warning mb-3" />
          <h4 className="fw-bold text-dark">Acceso Restringido a Supervisión</h4>
          <p className="text-muted mx-auto" style={{ maxWidth: '500px' }}>
            La consola de gestión y supervisión de asistencia está reservada exclusivamente para usuarios con rol de <strong>Supervisor</strong> o <strong>Administrador</strong>.
          </p>
          <CButton color="primary" onClick={() => navigate('/rh/marcaciones')}>
            Ir a Mis Marcaciones Personales
          </CButton>
        </CCardBody>
      </CardGenerico>
    )
  }

  return (
    <div className="fade-in">
      {/* Encabezado */}
      <CRow className="mb-3 align-items-center">
        <CCol md={7}>
          <h3 className="mb-1 text-primary fw-bold d-flex align-items-center">
            <CIcon icon={cilShieldAlt} className="me-2 text-primary" size="xl" />
            Control de Personal — Supervisión de Asistencia
          </h3>
          <p className="text-body-secondary mb-0">
            Monitoreo en tiempo real del estado de jornada por sucursal y registro de marcaciones manuales de contingencia (RN-RH-07).
          </p>
        </CCol>
        <CCol md={5} className="text-md-end mt-2 mt-md-0 d-flex gap-2 justify-content-md-end">
          <CButton
            color="success"
            className="fw-bold text-white shadow-sm d-flex align-items-center"
            onClick={() => abrirModalManual()}
          >
            <CIcon icon={cilPlus} className="me-1" />
            + Marcación Manual
          </CButton>
          <CButton
            color="primary"
            variant="outline"
            onClick={cargarAsistencia}
            disabled={cargando}
            title="Refrescar estado en vivo"
          >
            <CIcon icon={cilReload} className="me-1" />
            Refrescar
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

      {/* Tarjetas KPI de Estado Diario */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}>
          <div className="p-3 border rounded shadow-sm bg-body-tertiary text-center">
            <span className="small text-muted d-block mb-1 fw-semibold">Personal Programado</span>
            <strong className="fs-3 text-primary">{kpis.total}</strong>
            <span className="text-muted small d-block">Colaboradores</span>
          </div>
        </CCol>
        <CCol sm={6} lg={3}>
          <div className="p-3 border rounded shadow-sm bg-success-subtle text-success-emphasis text-center">
            <span className="small d-block mb-1 fw-semibold">Trabajando (Activos)</span>
            <strong className="fs-3 text-success">{kpis.trabajando}</strong>
            <span className="text-success small d-block">En ventanilla / oficina</span>
          </div>
        </CCol>
        <CCol sm={6} lg={3}>
          <div className="p-3 border rounded shadow-sm bg-info-subtle text-info-emphasis text-center">
            <span className="small d-block mb-1 fw-semibold">En Refrigerio</span>
            <strong className="fs-3 text-info">{kpis.enRefrigerio}</strong>
            <span className="text-info small d-block">Pausa de alimentos</span>
          </div>
        </CCol>
        <CCol sm={6} lg={3}>
          <div className="p-3 border rounded shadow-sm bg-warning-subtle text-warning-emphasis text-center">
            <span className="small d-block mb-1 fw-semibold">Sin Entrada Hoy</span>
            <strong className="fs-3 text-warning">{kpis.sinEntrada}</strong>
            <span className="text-warning small d-block">Pendientes de check-in</span>
          </div>
        </CCol>
      </CRow>

      {/* Barra de Filtros */}
      <CardGenerico className="mb-4 shadow-sm border-0">
        <CCardBody className="p-3">
          <CRow className="g-3 align-items-end">
            {/* Filtro Sucursal */}
            <CCol md={4}>
              <CFormLabel className="small fw-bold text-muted mb-1">
                <CIcon icon={cilBuilding} className="me-1" />
                Sucursal de Alcance
              </CFormLabel>
              <CFormSelect
                value={sucursalFiltro}
                onChange={(e) => setSucursalFiltro(Number(e.target.value))}
              >
                <option value={0}>🏢 Todas las Sucursales (Consolidado Empresa)</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    📍 {s.nombre}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            {/* Filtro Fecha */}
            <CCol md={3}>
              <CFormLabel className="small fw-bold text-muted mb-1">
                <CIcon icon={cilCalendar} className="me-1" />
                Fecha de Consulta
              </CFormLabel>
              <CFormInput
                type="date"
                value={fechaSeleccionada}
                onChange={(e) => setFechaSeleccionada(e.target.value || limaHoy)}
              />
            </CCol>

            {/* Buscador de Colaborador */}
            <CCol md={5}>
              <CFormLabel className="small fw-bold text-muted mb-1">
                <CIcon icon={cilSearch} className="me-1" />
                Buscar Colaborador
              </CFormLabel>
              <CFormInput
                placeholder="Filtrar por nombres, cargo o sede..."
                value={filtroTexto}
                onChange={(e) => setFiltroTexto(e.target.value)}
              />
            </CCol>
          </CRow>
        </CCardBody>
      </CardGenerico>

      {/* Tabla de Monitoreo de Asistencia */}
      <CardGenerico className="shadow-sm border-0">
        <CCardHeader className="bg-body-tertiary py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="fw-bold d-flex align-items-center">
            <CIcon icon={cilClock} className="me-2 text-primary" />
            Bitácora de Asistencia del Día — {format(parseISO(fechaSeleccionada), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: es })}
          </div>
          <span className="badge bg-secondary-subtle text-secondary">
            {personalFiltrado.length} colaborador(es)
          </span>
        </CCardHeader>
        <CCardBody className="p-0">
          {cargando ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <div className="text-muted mt-2">Cargando consola de asistencia en vivo...</div>
            </div>
          ) : personalFiltrado.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <CIcon icon={cilUser} size="3xl" className="mb-2 text-body-tertiary" />
              <p className="mb-0">No se encontraron colaboradores para los filtros seleccionados.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" className="mb-0 border-top">
                <CTableHead className="table-light">
                  <CTableRow>
                    <CTableHeaderCell>Colaborador</CTableHeaderCell>
                    <CTableHeaderCell>Sucursal</CTableHeaderCell>
                    <CTableHeaderCell>Entrada</CTableHeaderCell>
                    <CTableHeaderCell>Refrigerio</CTableHeaderCell>
                    <CTableHeaderCell>Salida</CTableHeaderCell>
                    <CTableHeaderCell>Tiempo Efectivo</CTableHeaderCell>
                    <CTableHeaderCell>Estado de Hoy</CTableHeaderCell>
                    <CTableHeaderCell>Método / Auditoría</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Acción</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {personalFiltrado.map((p) => {
                    const horas = Math.floor((p.minutos_trabajados || 0) / 60)
                    const minutos = (p.minutos_trabajados || 0) % 60

                    return (
                      <CTableRow key={p.id_empleado}>
                        <CTableDataCell>
                          <div className="d-flex align-items-center">
                            <CAvatar
                              size="md"
                              src={p.foto_url}
                              className="me-2 bg-primary-subtle text-primary fw-bold"
                            >
                              {!p.foto_url && (p.nombres ? p.nombres[0] : 'U')}
                            </CAvatar>
                            <div>
                              <div className="fw-bold">{p.nombres} {p.apellidos}</div>
                              <div className="small text-muted">{p.cargo || p.rol}</div>
                            </div>
                          </div>
                        </CTableDataCell>

                        <CTableDataCell>
                          <span className="badge bg-secondary-subtle text-secondary">
                            📍 {p.nombre_sucursal}
                          </span>
                        </CTableDataCell>

                        <CTableDataCell>
                          {p.entrada ? (
                            <strong className="text-success">{formatearHora(p.entrada)}</strong>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell>
                          {p.inicio_refrigerio ? (
                            <div className="small">
                              <span className="text-info">{formatearHora(p.inicio_refrigerio)}</span>
                              {p.fin_refrigerio ? (
                                <>
                                  <span className="mx-1 text-muted">→</span>
                                  <span className="text-primary">{formatearHora(p.fin_refrigerio)}</span>
                                </>
                              ) : (
                                <span className="ms-1 badge bg-info-subtle text-info">En curso</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell>
                          {p.salida ? (
                            <strong className="text-danger">{formatearHora(p.salida)}</strong>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell className="fw-bold text-primary">
                          {p.minutos_trabajados > 0 ? `${horas}h ${minutos}m` : '—'}
                        </CTableDataCell>

                        <CTableDataCell>
                          {p.estado_asistencia === 'TRABAJANDO' && (
                            <CBadge color="success" className="px-2 py-1">🟢 TRABAJANDO</CBadge>
                          )}
                          {p.estado_asistencia === 'EN_REFRIGERIO' && (
                            <CBadge color="info" className="px-2 py-1">🍽️ EN REFRIGERIO</CBadge>
                          )}
                          {p.estado_asistencia === 'JORNADA_FINALIZADA' && (
                            <CBadge color="secondary" className="px-2 py-1">🏁 FINALIZADA</CBadge>
                          )}
                          {p.estado_asistencia === 'SIN_ENTRADA' && (
                            <CBadge color="warning" className="px-2 py-1 text-dark">⏳ SIN ENTRADA</CBadge>
                          )}
                        </CTableDataCell>

                        <CTableDataCell>
                          <div>
                            <span className={`badge ${p.metodo === 'MANUAL' ? 'bg-warning text-dark' : 'bg-light text-secondary'} small`}>
                              {p.metodo}
                            </span>
                            {p.registrado_por && (
                              <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                                Por: {p.registrado_por}
                              </div>
                            )}
                            {p.observacion && (
                              <div className="small text-truncate text-muted" style={{ maxWidth: '140px' }} title={p.observacion}>
                                📝 {p.observacion}
                              </div>
                            )}
                          </div>
                        </CTableDataCell>

                        <CTableDataCell className="text-end">
                          <CButton
                            color="secondary"
                            variant="outline"
                            size="sm"
                            onClick={() => abrirModalManual(p)}
                            title="Registrar marcación manual por contingencia"
                          >
                            <CIcon icon={cilPlus} className="me-1" />
                            Marca
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                </CTableBody>
              </CTable>
            </div>
          )}
        </CCardBody>
      </CardGenerico>

      {/* Modal de Marcación Manual por Contingencia (RN-RH-07) */}
      <CModal visible={modalManual} onClose={() => setModalManual(false)}>
        <CModalHeader className="bg-primary text-white">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilPlus} className="me-2" />
            Marcación Manual por Contingencia (RN-RH-07)
          </CModalTitle>
        </CModalHeader>
        <form onSubmit={handleGuardarManual}>
          <CModalBody>
            {modalManualError && (
              <CAlert color="danger" dismissible onClose={() => setModalManualError('')} className="d-flex align-items-center shadow-sm mb-3">
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
                <div>{modalManualError}</div>
              </CAlert>
            )}

            <CAlert color="info" className="py-2 small mb-3">
              <strong>Regla RN-RH-07:</strong> Uso exclusivo para contingencias (corte de fluido eléctrico, fallo de equipo o comisión de trabajo fuera de oficina). La marcación quedará inmutablemente auditada bajo su usuario supervisor.
            </CAlert>

            {/* Empleado */}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Colaborador Destino</CFormLabel>
              <CFormSelect
                value={manualForm.idEmpleado}
                onChange={(e) => {
                  const emp = personalAsistencia.find((p) => p.id_empleado === Number(e.target.value))
                  setManualForm({
                    ...manualForm,
                    idEmpleado: e.target.value,
                    idSucursal: emp ? emp.id_sucursal : manualForm.idSucursal,
                  })
                }}
                required
              >
                <option value="">-- Seleccione Colaborador --</option>
                {personalAsistencia.map((p) => (
                  <option key={p.id_empleado} value={p.id_empleado}>
                    {p.nombres} {p.apellidos} ({p.cargo || p.rol})
                  </option>
                ))}
              </CFormSelect>
            </div>

            {/* Sucursal */}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Sucursal</CFormLabel>
              <CFormSelect
                value={manualForm.idSucursal}
                onChange={(e) => setManualForm({ ...manualForm, idSucursal: e.target.value })}
                required
              >
                <option value="">-- Seleccione Sucursal --</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    📍 {s.nombre}
                  </option>
                ))}
              </CFormSelect>
            </div>

            {/* Tipo de Marcación */}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Tipo de Marcación</CFormLabel>
              <CFormSelect
                value={manualForm.tipo}
                onChange={(e) => setManualForm({ ...manualForm, tipo: e.target.value })}
                required
              >
                <option value="ENTRADA">👉 ENTRADA (Inicio de Jornada)</option>
                <option value="INICIO_REFRIGERIO">🍽️ INICIO_REFRIGERIO (Pausa de Comida)</option>
                <option value="FIN_REFRIGERIO">✅ FIN_REFRIGERIO (Retorno a Labores)</option>
                <option value="SALIDA">🚪 SALIDA (Fin de Jornada)</option>
              </CFormSelect>
            </div>

            {/* Fecha y Hora */}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Fecha y Hora de la Marcación</CFormLabel>
              <CFormInput
                type="datetime-local"
                value={manualForm.fechaHora}
                onChange={(e) => setManualForm({ ...manualForm, fechaHora: e.target.value })}
                required
              />
            </div>

            {/* Motivo Obligatorio */}
            <div className="mb-2">
              <CFormLabel className="fw-semibold">
                Motivo / Justificación Obligatoria <span className="text-danger">*</span>
              </CFormLabel>
              <CFormTextarea
                rows={3}
                placeholder="Ejemplo: Corte imprevisto de fluido eléctrico en la sucursal de 8:30 a 9:15..."
                value={manualForm.motivo}
                onChange={(e) => setManualForm({ ...manualForm, motivo: e.target.value })}
                required
              />
              <div className="small text-muted mt-1">Mínimo 5 caracteres para sustentar la auditoría.</div>
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="ghost" onClick={() => setModalManual(false)} disabled={submittingManual}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={submittingManual}>
              {submittingManual ? <CSpinner size="sm" className="me-1" /> : <CIcon icon={cilCheckCircle} className="me-1" />}
              Guardar Marcación Manual
            </CButton>
          </CModalFooter>
        </form>
      </CModal>
    </div>
  )
}

export default GestionAsistencia

