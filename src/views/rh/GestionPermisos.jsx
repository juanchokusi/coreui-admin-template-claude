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
  CFormSwitch,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CNav,
  CNavItem,
  CNavLink,
  CTabContent,
  CTabPane,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCalendar,
  cilCheckCircle,
  cilWarning,
  cilReload,
  cilPlus,
  cilUser,
  cilShieldAlt,
  cilBuilding,
} from '@coreui/icons'
import { format, parseISO, differenceInCalendarDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { useSession } from '../../hooks/useSession'
import { asistenciaService } from '../../services/asistenciaService'
import { branchService } from '../../services/branchService'
import { getFechaActualLima } from '../../utils/validaciones'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'

/**
 * Vista de Gestión de Permisos, Vacaciones y Calendario de Feriados (MOD-17 / RN-RH-08, RN-RH-09)
 *
 * Estructurada en 3 pestañas:
 * 1. Mis Solicitudes (personal para todo colaborador).
 * 2. Bandeja de Aprobaciones (supervisión y evaluación con impacto en goce de haber).
 * 3. Calendario de Feriados y Días No Laborables.
 */
const GestionPermisos = () => {
  const limaHoy = getFechaActualLima()
  const anioActual = new Date().getFullYear()
  const { token, rol, nombres, apellidos, id_sucursal: sessionBranchId } = useSession()

  const canManage = rol === 'ADMIN' || rol === 'SUPERVISOR'

  // Pestaña activa ('mis-solicitudes' | 'aprobaciones' | 'feriados')
  const [activeTab, setActiveTab] = useState('mis-solicitudes')

  // Alerta de feedback
  const [mensaje, setMensaje] = useState(null)

  // -------------------------------------------------------------
  // Pestaña 1: Mis Solicitudes
  // -------------------------------------------------------------
  const [misPermisos, setMisPermisos] = useState([])
  const [cargandoMisPermisos, setCargandoMisPermisos] = useState(true)
  const [modalNuevaSolicitud, setModalNuevaSolicitud] = useState(false)
  const [modalSolicitudError, setModalSolicitudError] = useState('')
  const [submittingSolicitud, setSubmittingSolicitud] = useState(false)
  const [formSolicitud, setFormSolicitud] = useState({
    tipo: 'VACACIONES',
    fechaInicio: limaHoy,
    fechaFin: limaHoy,
    motivo: '',
    conGoce: true,
  })

  // -------------------------------------------------------------
  // Pestaña 2: Bandeja de Aprobaciones (Supervisión)
  // -------------------------------------------------------------
  const [sucursales, setSucursales] = useState([])
  const [permisosEmpresa, setPermisosEmpresa] = useState([])
  const [cargandoEmpresa, setCargandoEmpresa] = useState(false)
  const [filtroEstado, setFiltroEstado] = useState('TODOS')
  const [filtroSucursal, setFiltroSucursal] = useState(0)
  const [filtroAnio, setFiltroAnio] = useState(anioActual)

  // Modal de Evaluación de Solicitud
  const [modalEvaluar, setModalEvaluar] = useState(false)
  const [modalEvaluarError, setModalEvaluarError] = useState('')
  const [permisoAEvaluar, setPermisoAEvaluar] = useState(null)
  const [evaluacionForm, setEvaluacionForm] = useState({
    nuevoEstado: 'APROBADO',
    conGoce: true,
    observacion: '',
  })
  const [submittingEvaluacion, setSubmittingEvaluacion] = useState(false)

  // -------------------------------------------------------------
  // Pestaña 3: Calendario de Feriados
  // -------------------------------------------------------------
  const [feriados, setFeriados] = useState([])
  const [cargandoFeriados, setCargandoFeriados] = useState(false)
  const [modalFeriado, setModalFeriado] = useState(false)
  const [modalFeriadoError, setModalFeriadoError] = useState('')
  const [formFeriado, setFormFeriado] = useState({
    fecha: limaHoy,
    motivo: '',
    esNacional: false,
  })
  const [submittingFeriado, setSubmittingFeriado] = useState(false)

  // Cargar mis solicitudes
  const cargarMisPermisos = useCallback(async () => {
    if (!token) return
    try {
      setCargandoMisPermisos(true)
      const data = await asistenciaService.listarMisPermisos(filtroAnio, token)
      setMisPermisos(data || [])
    } catch (err) {
      console.error('Error al cargar mis permisos:', err)
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setCargandoMisPermisos(false)
    }
  }, [token, filtroAnio])

  // Cargar solicitudes de empresa (supervisores)
  const cargarPermisosEmpresa = useCallback(async () => {
    if (!token || !canManage) return
    try {
      setCargandoEmpresa(true)
      const data = await asistenciaService.listarPermisosEmpresa(
        {
          estado: filtroEstado === 'TODOS' ? null : filtroEstado,
          anio: filtroAnio,
          idSucursal: filtroSucursal > 0 ? filtroSucursal : null,
        },
        token
      )
      setPermisosEmpresa(data || [])
    } catch (err) {
      console.error('Error al cargar solicitudes de empresa:', err)
    } finally {
      setCargandoEmpresa(false)
    }
  }, [token, canManage, filtroEstado, filtroAnio, filtroSucursal])

  // Cargar feriados
  const cargarFeriados = useCallback(async () => {
    if (!token) return
    try {
      setCargandoFeriados(true)
      const data = await asistenciaService.listarDiasNoLaborados(filtroAnio, token)
      setFeriados(data || [])
    } catch (err) {
      console.error('Error al cargar feriados:', err)
    } finally {
      setCargandoFeriados(false)
    }
  }, [token, filtroAnio])

  // Cargar sucursales para supervisión
  useEffect(() => {
    if (token && canManage) {
      branchService
        .listarSucursalesActivas(token)
        .then((data) => setSucursales(data || []))
        .catch((e) => console.error('Error sucursales:', e))
    }
  }, [token, canManage])

  useEffect(() => {
    if (activeTab === 'mis-solicitudes') cargarMisPermisos()
    else if (activeTab === 'aprobaciones') cargarPermisosEmpresa()
    else if (activeTab === 'feriados') cargarFeriados()
  }, [activeTab, cargarMisPermisos, cargarPermisosEmpresa, cargarFeriados])

  // Días calculados en el formulario de solicitud
  const diasCalculados = useMemo(() => {
    if (!formSolicitud.fechaInicio || !formSolicitud.fechaFin) return 1
    const d1 = parseISO(formSolicitud.fechaInicio)
    const d2 = parseISO(formSolicitud.fechaFin)
    const diff = differenceInCalendarDays(d2, d1)
    return diff >= 0 ? diff + 1 : 0
  }, [formSolicitud.fechaInicio, formSolicitud.fechaFin])

  // Guardar nueva solicitud
  const handleEnviarSolicitud = async (e) => {
    e.preventDefault()
    setModalSolicitudError('')
    if (diasCalculados <= 0) {
      setModalSolicitudError('La fecha de fin debe ser igual o posterior a la fecha de inicio.')
      return
    }
    if (!formSolicitud.motivo.trim() || formSolicitud.motivo.trim().length < 5) {
      setModalSolicitudError('Debe ingresar un motivo de al menos 5 caracteres.')
      return
    }

    try {
      setSubmittingSolicitud(true)
      const res = await asistenciaService.solicitarPermiso(
        {
          tipo: formSolicitud.tipo,
          fechaInicio: formSolicitud.fechaInicio,
          fechaFin: formSolicitud.fechaFin,
          motivo: formSolicitud.motivo.trim(),
          conGoce: formSolicitud.conGoce,
        },
        token
      )

      setMensaje({ tipo: 'success', texto: res.mensaje || 'Solicitud enviada exitosamente.' })
      setModalNuevaSolicitud(false)
      setFormSolicitud({
        tipo: 'VACACIONES',
        fechaInicio: limaHoy,
        fechaFin: limaHoy,
        motivo: '',
        conGoce: true,
      })
      await cargarMisPermisos()
    } catch (err) {
      setModalSolicitudError(err.message || 'Error al enviar solicitud.')
    } finally {
      setSubmittingSolicitud(false)
    }
  }

  // Abrir modal de evaluación para supervisor
  const abrirModalEvaluar = (permiso) => {
    setPermisoAEvaluar(permiso)
    setModalEvaluarError('')
    setEvaluacionForm({
      nuevoEstado: 'APROBADO',
      conGoce: permiso.con_goce_haber !== undefined ? permiso.con_goce_haber : true,
      observacion: '',
    })
    setModalEvaluar(true)
  }

  // Guardar evaluación (Aprobar / Rechazar)
  const handleGuardarEvaluacion = async (e) => {
    e.preventDefault()
    if (!permisoAEvaluar) return
    setModalEvaluarError('')

    try {
      setSubmittingEvaluacion(true)
      const res = await asistenciaService.evaluarPermiso(
        {
          idPermiso: permisoAEvaluar.id_permiso,
          nuevoEstado: evaluacionForm.nuevoEstado,
          conGoce: evaluacionForm.conGoce,
          observacion: evaluacionForm.observacion.trim() || null,
        },
        token
      )

      setMensaje({ tipo: 'success', texto: res.mensaje || 'Solicitud evaluada exitosamente.' })
      setModalEvaluar(false)
      await cargarPermisosEmpresa()
    } catch (err) {
      setModalEvaluarError(err.message || 'Error al evaluar la solicitud.')
    } finally {
      setSubmittingEvaluacion(false)
    }
  }

  // Guardar nuevo feriado
  const handleGuardarFeriado = async (e) => {
    e.preventDefault()
    setModalFeriadoError('')
    if (!formFeriado.motivo.trim()) {
      setModalFeriadoError('Debe ingresar una descripción del feriado o día no laborable.')
      return
    }

    try {
      setSubmittingFeriado(true)
      const res = await asistenciaService.guardarDiaNoLaborado(formFeriado, token)
      setMensaje({ tipo: 'success', texto: res.mensaje || 'Día no laborable guardado.' })
      setModalFeriado(false)
      setFormFeriado({ fecha: limaHoy, motivo: '', esNacional: false })
      await cargarFeriados()
    } catch (err) {
      setModalFeriadoError(err.message || 'Error al guardar feriado.')
    } finally {
      setSubmittingFeriado(false)
    }
  }

  const renderBadgeEstado = (estado) => {
    switch (estado) {
      case 'APROBADO':
        return <CBadge color="success">✅ APROBADO</CBadge>
      case 'RECHAZADO':
        return <CBadge color="danger">❌ RECHAZADO</CBadge>
      case 'PENDIENTE':
      default:
        return <CBadge color="warning" className="text-dark">⏳ PENDIENTE</CBadge>
    }
  }

  const conteoPendientes = useMemo(() => {
    return permisosEmpresa.filter((p) => p.estado === 'PENDIENTE').length
  }, [permisosEmpresa])

  // Columnas para DataTableGenerico: Mis Solicitudes
  const columnsMisPermisos = useMemo(() => [
    {
      name: 'Tipo',
      selector: (row) => row.tipo_permiso,
      width: '140px',
      sortable: true,
      cell: (row) => (
        <span className="badge bg-primary-subtle text-primary fw-bold">
          {row.tipo_permiso}
        </span>
      ),
    },
    {
      name: 'Período Solicitado',
      selector: (row) => row.fecha_inicio,
      width: '200px',
      sortable: true,
      cell: (row) => (
        <div className="fw-semibold small font-monospace">
          {format(parseISO(row.fecha_inicio), 'dd/MM/yyyy')} al {format(parseISO(row.fecha_fin), 'dd/MM/yyyy')}
        </div>
      ),
    },
    {
      name: 'Días',
      selector: (row) => Number(row.dias) || 0,
      width: '95px',
      center: true,
      sortable: true,
      cell: (row) => <strong>{row.dias} día(s)</strong>,
    },
    {
      name: 'Goce de Haber',
      selector: (row) => (row.con_goce_haber ? 'Con Goce' : 'Sin Goce'),
      width: '130px',
      center: true,
      sortable: true,
      cell: (row) =>
        row.con_goce_haber ? (
          <span className="badge bg-success-subtle text-success">Con Goce</span>
        ) : (
          <span className="badge bg-danger-subtle text-danger">Sin Goce</span>
        ),
    },
    {
      name: 'Motivo / Justificación',
      selector: (row) => row.motivo || '',
      cell: (row) => (
        <span className="text-truncate d-inline-block small text-muted" style={{ maxWidth: '240px' }} title={row.motivo}>
          {row.motivo}
        </span>
      ),
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      width: '125px',
      center: true,
      sortable: true,
      cell: (row) => renderBadgeEstado(row.estado),
    },
    {
      name: 'Resolución',
      selector: (row) => row.aprobador || '',
      width: '190px',
      cell: (row) =>
        row.aprobador ? (
          <div className="small">
            <div className="text-body fw-semibold">{row.aprobador}</div>
            {row.observacion_resolucion && (
              <div className="text-muted fst-italic">"{row.observacion_resolucion}"</div>
            )}
          </div>
        ) : (
          <span className="text-muted small">En espera</span>
        ),
    },
  ], [])

  // Columnas para DataTableGenerico: Bandeja de Supervisión
  const columnsPermisosEmpresa = useMemo(() => [
    {
      name: 'Colaborador',
      selector: (row) => row.nombres_empleado,
      sortable: true,
      cell: (row) => (
        <div>
          <div className="fw-bold text-body">{row.nombres_empleado}</div>
          <div className="small text-muted">{row.cargo} • 📍 {row.nombre_sucursal}</div>
        </div>
      ),
    },
    {
      name: 'Tipo',
      selector: (row) => row.tipo_permiso,
      width: '135px',
      sortable: true,
      cell: (row) => (
        <span className="badge bg-primary-subtle text-primary fw-bold">
          {row.tipo_permiso}
        </span>
      ),
    },
    {
      name: 'Período',
      selector: (row) => row.fecha_inicio,
      width: '190px',
      sortable: true,
      cell: (row) => (
        <div className="fw-semibold small font-monospace">
          {format(parseISO(row.fecha_inicio), 'dd/MM/yyyy')} al {format(parseISO(row.fecha_fin), 'dd/MM/yyyy')}
        </div>
      ),
    },
    {
      name: 'Días',
      selector: (row) => Number(row.dias) || 0,
      width: '90px',
      center: true,
      sortable: true,
      cell: (row) => <strong>{row.dias} día(s)</strong>,
    },
    {
      name: 'Goce de Haber',
      selector: (row) => (row.con_goce_haber ? 'Con Goce' : 'Sin Goce'),
      width: '125px',
      center: true,
      sortable: true,
      cell: (row) =>
        row.con_goce_haber ? (
          <span className="badge bg-success-subtle text-success">Con Goce</span>
        ) : (
          <span className="badge bg-danger-subtle text-danger">Sin Goce</span>
        ),
    },
    {
      name: 'Motivo',
      selector: (row) => row.motivo || '',
      cell: (row) => (
        <span className="text-truncate d-inline-block small text-muted" style={{ maxWidth: '200px' }} title={row.motivo}>
          {row.motivo}
        </span>
      ),
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      width: '125px',
      center: true,
      sortable: true,
      cell: (row) => renderBadgeEstado(row.estado),
    },
    {
      name: 'Acción',
      width: '110px',
      center: true,
      ignoreRowClick: true,
      cell: (row) =>
        row.estado === 'PENDIENTE' ? (
          <CButton
            color="primary"
            size="sm"
            className="fw-bold shadow-sm"
            onClick={() => abrirModalEvaluar(row)}
          >
            ⚖️ Evaluar
          </CButton>
        ) : (
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={() => abrirModalEvaluar(row)}
            title="Revisar o cambiar resolución"
          >
            Editar
          </CButton>
        ),
    },
  ], [])

  // Columnas para DataTableGenerico: Calendario de Feriados
  const columnsFeriados = useMemo(() => [
    {
      name: 'Fecha',
      selector: (row) => row.fecha,
      width: '260px',
      sortable: true,
      cell: (row) => (
        <span className="fw-bold font-monospace text-body">
          {format(parseISO(row.fecha), "dd 'de' MMMM (EEEE)", { locale: es })}
        </span>
      ),
    },
    {
      name: 'Descripción / Festividad',
      selector: (row) => row.motivo,
      sortable: true,
      cell: (row) => <span className="text-body">{row.motivo}</span>,
    },
    {
      name: 'Alcance',
      selector: (row) => (row.es_nacional ? 'Nacional Oficial' : 'Corporativo Empresa'),
      width: '190px',
      center: true,
      sortable: true,
      cell: (row) =>
        row.es_nacional ? (
          <CBadge color="primary">Nacional Oficial</CBadge>
        ) : (
          <CBadge color="info">Corporativo Empresa</CBadge>
        ),
    },
  ], [])

  return (
    <div className="fade-in">
      {/* Encabezado */}
      <CRow className="mb-3 align-items-center">
        <CCol md={8}>
          <h3 className="mb-1 text-primary fw-bold d-flex align-items-center">
            <CIcon icon={cilCalendar} className="me-2 text-primary" size="xl" />
            Control de Personal — Permisos, Vacaciones y Feriados
          </h3>
          <p className="text-body-secondary mb-0">
            Trámite de licencias y vacaciones, evaluación supervisada y calendario oficial de días no laborables (RN-RH-08, RN-RH-09).
          </p>
        </CCol>
        <CCol md={4} className="text-md-end mt-2 mt-md-0 d-flex gap-2 justify-content-md-end">
          {activeTab === 'mis-solicitudes' && (
            <CButton
              color="primary"
              className="fw-bold shadow-sm d-flex align-items-center"
              onClick={() => setModalNuevaSolicitud(true)}
            >
              <CIcon icon={cilPlus} className="me-1" />
              + Solicitar Permiso / Vacaciones
            </CButton>
          )}
          {activeTab === 'feriados' && canManage && (
            <CButton
              color="success"
              className="fw-bold text-white shadow-sm d-flex align-items-center"
              onClick={() => setModalFeriado(true)}
            >
              <CIcon icon={cilPlus} className="me-1" />
              + Registrar Feriado
            </CButton>
          )}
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

      {/* Navegación por Pestañas */}
      <CNav variant="tabs" className="mb-3">
        <CNavItem>
          <CNavLink
            active={activeTab === 'mis-solicitudes'}
            onClick={() => setActiveTab('mis-solicitudes')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center"
          >
            <CIcon icon={cilUser} className="me-2" />
            Mis Solicitudes y Vacaciones
          </CNavLink>
        </CNavItem>

        {canManage && (
          <CNavItem>
            <CNavLink
              active={activeTab === 'aprobaciones'}
              onClick={() => setActiveTab('aprobaciones')}
              style={{ cursor: 'pointer' }}
              className="fw-semibold d-flex align-items-center"
            >
              <CIcon icon={cilShieldAlt} className="me-2" />
              Bandeja de Aprobaciones (Supervisión)
              {conteoPendientes > 0 && (
                <CBadge color="danger" shape="rounded-pill" className="ms-2">
                  {conteoPendientes}
                </CBadge>
              )}
            </CNavLink>
          </CNavItem>
        )}

        <CNavItem>
          <CNavLink
            active={activeTab === 'feriados'}
            onClick={() => setActiveTab('feriados')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center"
          >
            <CIcon icon={cilCalendar} className="me-2" />
            Calendario de Feriados y Días No Laborables
          </CNavLink>
        </CNavItem>
      </CNav>

      <CTabContent>
        {/* ========================================================================= */}
        {/* PESTAÑA 1: MIS SOLICITUDES                                                */}
        {/* ========================================================================= */}
        <CTabPane visible={activeTab === 'mis-solicitudes'}>
          <CardGenerico className="shadow-sm border-0">
            <CCardHeader className="bg-body-tertiary py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div className="fw-bold">
                Historial de Solicitudes de {nombres || 'Colaborador'} ({filtroAnio})
              </div>
              <div className="d-flex align-items-center gap-2">
                <CFormSelect
                  size="sm"
                  value={filtroAnio}
                  onChange={(e) => setFiltroAnio(Number(e.target.value))}
                  style={{ width: '100px' }}
                >
                  <option value={2025}>2025</option>
                  <option value={2026}>2026</option>
                  <option value={2027}>2027</option>
                </CFormSelect>
                <CButton
                  color="secondary"
                  variant="outline"
                  size="sm"
                  onClick={cargarMisPermisos}
                  disabled={cargandoMisPermisos}
                >
                  <CIcon icon={cilReload} />
                </CButton>
              </div>
            </CCardHeader>
            <CCardBody className="p-3">
              <DataTableGenerico
                columns={columnsMisPermisos}
                data={misPermisos}
                cargando={cargandoMisPermisos}
                buscador={true}
                exportar={true}
                nombreExportacion={`mis_permisos_${filtroAnio}`}
                paginationPerPage={10}
                noDataText="No cuenta con solicitudes de permiso o vacaciones en este año."
              />
            </CCardBody>
          </CardGenerico>
        </CTabPane>

        {/* ========================================================================= */}
        {/* PESTAÑA 2: BANDEJA DE APROBACIONES (SUPERVISIÓN)                          */}
        {/* ========================================================================= */}
        {canManage && (
          <CTabPane visible={activeTab === 'aprobaciones'}>
            <CardGenerico className="shadow-sm border-0 mb-3">
              <CCardBody className="p-3">
                <CRow className="g-3 align-items-end">
                  <CCol md={3}>
                    <CFormLabel className="small fw-bold text-muted mb-1">
                      Filtrar por Estado
                    </CFormLabel>
                    <CFormSelect
                      value={filtroEstado}
                      onChange={(e) => setFiltroEstado(e.target.value)}
                    >
                      <option value="TODOS">Todos los Estados</option>
                      <option value="PENDIENTE">⏳ Pendientes de Aprobación</option>
                      <option value="APROBADO">✅ Aprobados</option>
                      <option value="RECHAZADO">❌ Rechazados</option>
                    </CFormSelect>
                  </CCol>

                  <CCol md={4}>
                    <CFormLabel className="small fw-bold text-muted mb-1">
                      <CIcon icon={cilBuilding} className="me-1" />
                      Sucursal
                    </CFormLabel>
                    <CFormSelect
                      value={filtroSucursal}
                      onChange={(e) => setFiltroSucursal(Number(e.target.value))}
                    >
                      <option value={0}>🏢 Todas las Sucursales</option>
                      {sucursales.map((s) => (
                        <option key={s.id_sucursal} value={s.id_sucursal}>
                          📍 {s.nombre}
                        </option>
                      ))}
                    </CFormSelect>
                  </CCol>

                  <CCol md={3}>
                    <CFormLabel className="small fw-bold text-muted mb-1">Año</CFormLabel>
                    <CFormSelect
                      value={filtroAnio}
                      onChange={(e) => setFiltroAnio(Number(e.target.value))}
                    >
                      <option value={2025}>2025</option>
                      <option value={2026}>2026</option>
                      <option value={2027}>2027</option>
                    </CFormSelect>
                  </CCol>

                  <CCol md={2} className="text-end">
                    <CButton
                      color="primary"
                      variant="outline"
                      className="w-100"
                      onClick={cargarPermisosEmpresa}
                      disabled={cargandoEmpresa}
                    >
                      <CIcon icon={cilReload} className="me-1" />
                      Refrescar
                    </CButton>
                  </CCol>
                </CRow>
              </CCardBody>
            </CardGenerico>

            <CardGenerico className="shadow-sm border-0">
              <CCardHeader className="bg-body-tertiary py-3 d-flex justify-content-between align-items-center">
                <div className="fw-bold d-flex align-items-center">
                  <CIcon icon={cilShieldAlt} className="me-2 text-primary" />
                  Solicitudes del Personal de la Empresa
                </div>
                <span className="badge bg-secondary-subtle text-secondary">
                  {permisosEmpresa.length} registro(s)
                </span>
              </CCardHeader>
              <CCardBody className="p-3">
                <DataTableGenerico
                  columns={columnsPermisosEmpresa}
                  data={permisosEmpresa}
                  cargando={cargandoEmpresa}
                  buscador={true}
                  exportar={true}
                  nombreExportacion={`solicitudes_permisos_empresa_${filtroAnio}`}
                  paginationPerPage={10}
                  noDataText="No se encontraron solicitudes con los filtros aplicados."
                />
              </CCardBody>
            </CardGenerico>
          </CTabPane>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 3: CALENDARIO DE FERIADOS Y DÍAS NO LABORABLES                     */}
        {/* ========================================================================= */}
        <CTabPane visible={activeTab === 'feriados'}>
          <CAlert color="info" className="py-2 small mb-3">
            <strong>Regla RN-RH-09:</strong> Los feriados oficiales y días no laborables registrados en este calendario son con goce de haber y <strong>no se descuentan</strong> del cómputo del salario mensual del colaborador.
          </CAlert>

          <CardGenerico className="shadow-sm border-0">
            <CCardHeader className="bg-body-tertiary py-3 d-flex justify-content-between align-items-center">
              <div className="fw-bold d-flex align-items-center">
                <CIcon icon={cilCalendar} className="me-2 text-primary" />
                Feriados y Días No Laborables ({filtroAnio})
              </div>
              <CFormSelect
                size="sm"
                value={filtroAnio}
                onChange={(e) => setFiltroAnio(Number(e.target.value))}
                style={{ width: '100px' }}
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </CFormSelect>
            </CCardHeader>
            <CCardBody className="p-3">
              <DataTableGenerico
                columns={columnsFeriados}
                data={feriados}
                cargando={cargandoFeriados}
                buscador={true}
                exportar={true}
                nombreExportacion={`feriados_${filtroAnioFeriados}`}
                paginationPerPage={15}
                noDataText="No hay feriados registrados para este año."
              />
            </CCardBody>
          </CardGenerico>
        </CTabPane>
      </CTabContent>

      {/* ========================================================================= */}
      {/* MODAL: NUEVA SOLICITUD DE PERMISO / VACACIONES (COLABORADOR)              */}
      {/* ========================================================================= */}
      <CModal visible={modalNuevaSolicitud} onClose={() => setModalNuevaSolicitud(false)}>
        <CModalHeader className="bg-primary text-white">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilCalendar} className="me-2" />
            Nueva Solicitud de Permiso / Vacaciones
          </CModalTitle>
        </CModalHeader>
        <form onSubmit={handleEnviarSolicitud}>
          <CModalBody>
            {modalSolicitudError && (
              <CAlert color="danger" dismissible onClose={() => setModalSolicitudError('')} className="d-flex align-items-center shadow-sm mb-3">
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
                <div>{modalSolicitudError}</div>
              </CAlert>
            )}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Tipo de Solicitud</CFormLabel>
              <CFormSelect
                value={formSolicitud.tipo}
                onChange={(e) => {
                  const val = e.target.value
                  setFormSolicitud({
                    ...formSolicitud,
                    tipo: val,
                    conGoce: val === 'VACACIONES' || val === 'ENFERMEDAD',
                  })
                }}
                required
              >
                <option value="VACACIONES">🏖️ Vacaciones</option>
                <option value="ENFERMEDAD">🏥 Licencia Médica / Enfermedad</option>
                <option value="PERSONAL">👤 Asunto Personal</option>
                <option value="OTRO">📌 Otro Motivo</option>
              </CFormSelect>
            </div>

            <CRow className="g-2 mb-3">
              <CCol md={6}>
                <CFormLabel className="fw-semibold">Fecha de Inicio</CFormLabel>
                <CFormInput
                  type="date"
                  value={formSolicitud.fechaInicio}
                  onChange={(e) => setFormSolicitud({ ...formSolicitud, fechaInicio: e.target.value })}
                  required
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel className="fw-semibold">Fecha de Fin</CFormLabel>
                <CFormInput
                  type="date"
                  value={formSolicitud.fechaFin}
                  onChange={(e) => setFormSolicitud({ ...formSolicitud, fechaFin: e.target.value })}
                  required
                />
              </CCol>
            </CRow>

            {/* Días calculados */}
            <CardGenerico className="py-2 px-3 mb-3 border bg-body-secondary d-flex justify-content-between align-items-center flex-row">
              <span className="small text-body fw-medium">Días Calendario Solicitados:</span>
              <strong className="fs-6 text-primary">{diasCalculados} día(s)</strong>
            </CardGenerico>

            <div className="mb-3">
              <CFormLabel className="fw-semibold">
                Motivo / Sustento de la Solicitud <span className="text-danger">*</span>
              </CFormLabel>
              <CFormTextarea
                rows={3}
                placeholder="Indique detalladamente el motivo o justificación..."
                value={formSolicitud.motivo}
                onChange={(e) => setFormSolicitud({ ...formSolicitud, motivo: e.target.value })}
                required
              />
            </div>

            <div className="mb-2">
              <CFormSwitch
                label="Solicitar Con Goce de Haber (Sujeto a confirmación del supervisor)"
                id="switchConGoce"
                checked={formSolicitud.conGoce}
                onChange={(e) => setFormSolicitud({ ...formSolicitud, conGoce: e.target.checked })}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="ghost" onClick={() => setModalNuevaSolicitud(false)} disabled={submittingSolicitud}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={submittingSolicitud}>
              {submittingSolicitud ? <CSpinner size="sm" className="me-1" /> : <CIcon icon={cilCheckCircle} className="me-1" />}
              Enviar Solicitud
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* ========================================================================= */}
      {/* MODAL: EVALUAR SOLICITUD (SUPERVISOR)                                     */}
      {/* ========================================================================= */}
      <CModal visible={modalEvaluar} onClose={() => setModalEvaluar(false)}>
        <CModalHeader className="bg-primary text-white">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilShieldAlt} className="me-2" />
            Evaluación de Solicitud de Permiso
          </CModalTitle>
        </CModalHeader>
        {permisoAEvaluar && (
          <form onSubmit={handleGuardarEvaluacion}>
            <CModalBody>
              {modalEvaluarError && (
                <CAlert color="danger" dismissible onClose={() => setModalEvaluarError('')} className="d-flex align-items-center shadow-sm mb-3">
                  <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
                  <div>{modalEvaluarError}</div>
                </CAlert>
              )}
              <CardGenerico className="p-3 bg-body-secondary border rounded mb-3">
                <div className="fw-bold fs-6 text-body">{permisoAEvaluar.nombres_empleado}</div>
                <div className="small text-muted">{permisoAEvaluar.cargo} • 📍 {permisoAEvaluar.nombre_sucursal}</div>
                <hr className="my-2" />
                <div className="d-flex justify-content-between small">
                  <span><strong>Tipo:</strong> {permisoAEvaluar.tipo_permiso}</span>
                  <span><strong>Días:</strong> {permisoAEvaluar.dias} día(s)</span>
                </div>
                <div className="small mt-1">
                  <strong>Período:</strong> {format(parseISO(permisoAEvaluar.fecha_inicio), 'dd/MM/yyyy')} al {format(parseISO(permisoAEvaluar.fecha_fin), 'dd/MM/yyyy')}
                </div>
                <div className="small mt-1 fst-italic text-muted">
                  <strong>Motivo:</strong> "{permisoAEvaluar.motivo}"
                </div>
              </CardGenerico>

              {/* Decisión */}
              <div className="mb-3">
                <CFormLabel className="fw-semibold">Resolución</CFormLabel>
                <CFormSelect
                  value={evaluacionForm.nuevoEstado}
                  onChange={(e) => setEvaluacionForm({ ...evaluacionForm, nuevoEstado: e.target.value })}
                  required
                >
                  <option value="APROBADO">✅ APROBAR Solicitud</option>
                  <option value="RECHAZADO">❌ RECHAZAR Solicitud</option>
                </CFormSelect>
              </div>

              {/* Con o Sin Goce de Haber */}
              {evaluacionForm.nuevoEstado === 'APROBADO' && (
                <CardGenerico className="mb-3 p-3 border rounded bg-body-secondary">
                  <CFormSwitch
                    label="¿Aprobado Con Goce de Haber?"
                    id="switchEvalConGoce"
                    checked={evaluacionForm.conGoce}
                    onChange={(e) => setEvaluacionForm({ ...evaluacionForm, conGoce: e.target.checked })}
                  />
                  <div className="small text-muted mt-1">
                    {evaluacionForm.conGoce ? (
                      <span className="text-success">El colaborador cobrará su sueldo completo sin deducción.</span>
                    ) : (
                      <span className="text-danger fw-semibold">
                        Regla RN-RH-09: Se descontarán proporcionalmente {permisoAEvaluar.dias} día(s) del sueldo mensual en la liquidación.
                      </span>
                    )}
                  </div>
                </CardGenerico>
              )}

              {/* Observación / Justificación de la decisión */}
              <div className="mb-2">
                <CFormLabel className="fw-semibold">Nota u Observación de la Resolución</CFormLabel>
                <CFormTextarea
                  rows={2}
                  placeholder="Ingrese una nota informativa o justificación del rechazo/aprobación..."
                  value={evaluacionForm.observacion}
                  onChange={(e) => setEvaluacionForm({ ...evaluacionForm, observacion: e.target.value })}
                />
              </div>
            </CModalBody>
            <CModalFooter>
              <CButton color="secondary" variant="ghost" onClick={() => setModalEvaluar(false)} disabled={submittingEvaluacion}>
                Cancelar
              </CButton>
              <CButton
                color={evaluacionForm.nuevoEstado === 'APROBADO' ? 'success' : 'danger'}
                className="text-white fw-bold"
                type="submit"
                disabled={submittingEvaluacion}
              >
                {submittingEvaluacion ? <CSpinner size="sm" className="me-1" /> : null}
                Confirmar {evaluacionForm.nuevoEstado === 'APROBADO' ? 'Aprobación' : 'Rechazo'}
              </CButton>
            </CModalFooter>
          </form>
        )}
      </CModal>

      {/* ========================================================================= */}
      {/* MODAL: REGISTRAR FERIADO / DÍA NO LABORABLE (ADMIN)                       */}
      {/* ========================================================================= */}
      <CModal visible={modalFeriado} onClose={() => setModalFeriado(false)}>
        <CModalHeader className="bg-success text-white">
          <CModalTitle className="d-flex align-items-center">
            <CIcon icon={cilCalendar} className="me-2" />
            Registrar Feriado / Día No Laborable
          </CModalTitle>
        </CModalHeader>
        <form onSubmit={handleGuardarFeriado}>
          <CModalBody>
            {modalFeriadoError && (
              <CAlert color="danger" dismissible onClose={() => setModalFeriadoError('')} className="d-flex align-items-center shadow-sm mb-3">
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
                <div>{modalFeriadoError}</div>
              </CAlert>
            )}
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Fecha</CFormLabel>
              <CFormInput
                type="date"
                value={formFeriado.fecha}
                onChange={(e) => setFormFeriado({ ...formFeriado, fecha: e.target.value })}
                required
              />
            </div>

            <div className="mb-3">
              <CFormLabel className="fw-semibold">Descripción / Festividad</CFormLabel>
              <CFormInput
                placeholder="Ejemplo: Combate de Angamos, Fiestas Patrias, Aniversario..."
                value={formFeriado.motivo}
                onChange={(e) => setFormFeriado({ ...formFeriado, motivo: e.target.value })}
                required
              />
            </div>

            <div className="mb-2">
              <CFormSwitch
                label="Feriado Nacional Oficial (Aplica a todas las empresas)"
                id="switchNacional"
                checked={formFeriado.esNacional}
                onChange={(e) => setFormFeriado({ ...formFeriado, esNacional: e.target.checked })}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="ghost" onClick={() => setModalFeriado(false)} disabled={submittingFeriado}>
              Cancelar
            </CButton>
            <CButton color="success" className="text-white fw-bold" type="submit" disabled={submittingFeriado}>
              {submittingFeriado ? <CSpinner size="sm" className="me-1" /> : null}
              Guardar Feriado
            </CButton>
          </CModalFooter>
        </form>
      </CModal>
    </div>
  )
}

export default GestionPermisos

