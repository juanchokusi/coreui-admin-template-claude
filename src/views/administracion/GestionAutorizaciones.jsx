import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CRow,
  CCol,
  CForm,
  CFormLabel,
  CFormInput,
  CFormTextarea,
  CButton,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CNav,
  CNavItem,
  CNavLink,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilLockLocked,
  cilEnvelopeOpen,
  cilCheckCircle,
  cilWarning,
  cilBan,
  cilReload,
} from '@coreui/icons'
import { format } from 'date-fns'

import { useSession } from '../../hooks/useSession'
import { mensajeriaService } from '../../services/mensajeriaService'
import { branchService } from '../../services/branchService'
import { employeeService } from '../../services/employeeService'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import SelectGenerico from '../../components/common/SelectGenerico'

const ACCIONES_CATALOGO = [
  { valor: 'GENERICO', etiqueta: 'PIN Genérico de Sucursal (Comodín)' },
  { valor: 'APERTURA_CAJA', etiqueta: 'Apertura de Caja (Descuadre)' },
  { valor: 'ANULACION_REMESA', etiqueta: 'Anulación de Remesa / Giro' },
  { valor: 'ANULACION_MOVIMIENTO_CAJA', etiqueta: 'Anulación de Movimiento de Caja' },
  { valor: 'ANULACION_AGENTE', etiqueta: 'Anulación Operación Agente' },
  { valor: 'OTRO', etiqueta: 'Otra Autorización (Justificada)' },
]

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }
  componentDidCatch(error, errorInfo) {
    console.error('Error capturado en GestionAutorizaciones:', error, errorInfo)
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="alert alert-danger m-3" role="alert">
          <h5 className="alert-heading fw-bold">Ocurrió un error al cargar el módulo</h5>
          <p className="mb-2">{this.state.error?.message || 'Error inesperado de renderizado.'}</p>
          <button
            className="btn btn-outline-danger btn-sm"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Reintentar
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export const GestionAutorizaciones = () => {
  const { token, id_sucursal, rol } = useSession()

  // Pestaña activa: 'PIN' o 'MENSAJE'
  const [tabActiva, setTabActiva] = useState('PIN')

  // Catálogos
  const [sucursales, setSucursales] = useState([])
  const [empleados, setEmpleados] = useState([])
  const [loadingCatalogos, setLoadingCatalogos] = useState(false)

  // Formulario Emisión de PIN
  const [formPin, setFormPin] = useState({
    id_sucursal: id_sucursal ? String(id_sucursal) : '',
    id_empleado_destino: '',
    accion: 'GENERICO',
    motivo: '',
  })

  // Formulario Mensaje Informativo
  const [formMensaje, setFormMensaje] = useState({
    id_sucursal: id_sucursal ? String(id_sucursal) : '',
    id_empleado_receptor: '',
    titulo: '',
    contenido: '',
  })

  const [loadingEmitir, setLoadingEmitir] = useState(false)
  const [alerta, setAlerta] = useState(null)

  // Modal de éxito al generar PIN
  const [pinGenerado, setPinGenerado] = useState(null)
  const [modalPinVisible, setModalPinVisible] = useState(false)
  const [copiado, setCopiado] = useState(false)

  // Modal para revocar
  const [pinParaRevocar, setPinParaRevocar] = useState(null)
  const [motivoRevocacion, setMotivoRevocacion] = useState('')
  const [loadingRevocar, setLoadingRevocar] = useState(false)

  // Historial y Auditoría
  const [autorizaciones, setAutorizaciones] = useState([])
  const [filtroSucursal, setFiltroSucursal] = useState(id_sucursal ? String(id_sucursal) : '')
  const [filtroEstado, setFiltroEstado] = useState('TODOS')
  const [filtroFecha, setFiltroFecha] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [loadingTabla, setLoadingTabla] = useState(false)

  // 1. Cargar Sucursales y Empleados
  const cargarCatalogos = useCallback(async () => {
    if (!token) return
    setLoadingCatalogos(true)
    try {
      // Usar listarSucursales para obtener todas las sedes de la empresa sin auto-excluir la de sesión
      let sucData = []
      try {
        sucData = await branchService.listarSucursales(token)
      } catch {
        sucData = await branchService.listarSucursalesActivas(token, 0)
      }

      let empData = []
      try {
        empData = await employeeService.listarEmpleados(token)
      } catch (e) {
        console.warn('Aviso al cargar empleados:', e)
      }

      const sucursalesValidas = (sucData || []).filter((s) => s.activo !== false)
      setSucursales(sucursalesValidas)
      setEmpleados(empData || [])

      setFormPin((prev) => {
        if (!prev.id_sucursal && sucursalesValidas.length > 0) {
          return { ...prev, id_sucursal: String(sucursalesValidas[0].id_sucursal) }
        }
        return prev
      })

      setFormMensaje((prev) => {
        if (!prev.id_sucursal && sucursalesValidas.length > 0) {
          return { ...prev, id_sucursal: String(sucursalesValidas[0].id_sucursal) }
        }
        return prev
      })

      setFiltroSucursal((prev) => {
        if (!prev && sucursalesValidas.length > 0) {
          return String(sucursalesValidas[0].id_sucursal)
        }
        return prev
      })
    } catch (err) {
      console.error('Error al cargar catálogos:', err)
      setAlerta({ tipo: 'warning', mensaje: 'No se pudieron sincronizar todos los catálogos.' })
    } finally {
      setLoadingCatalogos(false)
    }
  }, [token])

  // 2. Cargar Historial de Autorizaciones
  const cargarAutorizaciones = useCallback(async () => {
    if (!token) return
    setLoadingTabla(true)
    try {
      const res = await mensajeriaService.listarAutorizacionesSupervisor(token, {
        id_sucursal: filtroSucursal ? parseInt(filtroSucursal, 10) : null,
        fecha: filtroFecha || null,
      })
      setAutorizaciones(res.autorizaciones || [])
    } catch (err) {
      console.warn('Aviso al cargar historial de autorizaciones:', err.message)
      setAutorizaciones([])
    } finally {
      setLoadingTabla(false)
    }
  }, [token, filtroSucursal, filtroFecha])

  useEffect(() => {
    cargarCatalogos()
  }, [cargarCatalogos])

  useEffect(() => {
    cargarAutorizaciones()
  }, [cargarAutorizaciones])

  // Opciones para SelectGenerico
  const sucursalOptions = useMemo(
    () =>
      sucursales.map((s) => ({
        value: String(s.id_sucursal),
        label: `${s.nombre} (${s.codigo || s.id_sucursal})`,
      })),
    [sucursales],
  )

  const empleadosFiltrados = useMemo(
    () => empleados.filter((emp) => emp.activo !== false),
    [empleados],
  )

  const empleadoOptions = useMemo(
    () =>
      empleadosFiltrados.map((emp) => ({
        value: String(emp.id_empleado),
        label: `${emp.nombres} ${emp.apellidos} (${emp.rol || 'EMPLEADO'})`,
      })),
    [empleadosFiltrados],
  )

  const accionOptions = useMemo(
    () =>
      ACCIONES_CATALOGO.map((a) => ({
        value: a.valor,
        label: a.etiqueta,
      })),
    [],
  )

  const filtroSucursalOptions = useMemo(
    () => [
      { value: '', label: 'Todas las sucursales' },
      ...sucursales.map((s) => ({
        value: String(s.id_sucursal),
        label: s.nombre,
      })),
    ],
    [sucursales],
  )

  const filtroEstadoOptions = useMemo(
    () => [
      { value: 'TODOS', label: 'Todos los estados' },
      { value: 'ACTIVO', label: 'ACTIVOS' },
      { value: 'CONSUMIDO', label: 'CONSUMIDOS' },
      { value: 'REVOCADO', label: 'REVOCADOS' },
      { value: 'EXPIRADO', label: 'EXPIRADOS' },
    ],
    [],
  )

  // Manejador Emisión PIN
  const handleGenerarPin = async (e) => {
    e.preventDefault()
    if (!formPin.id_sucursal || !formPin.id_empleado_destino) {
      setAlerta({ tipo: 'warning', mensaje: 'Debes seleccionar la sucursal y el cajero de destino.' })
      return
    }
    if (!formPin.motivo.trim()) {
      setAlerta({ tipo: 'warning', mensaje: 'El motivo de la autorización es obligatorio.' })
      return
    }

    setLoadingEmitir(true)
    try {
      const res = await mensajeriaService.generarPinAutorizacion(token, {
        id_sucursal: parseInt(formPin.id_sucursal, 10),
        id_empleado_destino: parseInt(formPin.id_empleado_destino, 10),
        accion: formPin.accion,
        motivo: formPin.motivo.trim(),
      })

      setPinGenerado(res)
      setModalPinVisible(true)
      setAlerta({ tipo: 'success', mensaje: 'Código PIN generado y enviado exitosamente al cajero.' })

      setFormPin((prev) => ({ ...prev, motivo: '' }))
      cargarAutorizaciones()
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message || 'Error al generar el PIN.' })
    } finally {
      setLoadingEmitir(false)
    }
  }

  // Manejador Enviar Mensaje
  const handleEnviarMensaje = async (e) => {
    e.preventDefault()
    if (!formMensaje.id_sucursal || !formMensaje.id_empleado_receptor) {
      setAlerta({ tipo: 'warning', mensaje: 'Selecciona la sucursal y el receptor.' })
      return
    }
    if (!formMensaje.titulo.trim() || !formMensaje.contenido.trim()) {
      setAlerta({ tipo: 'warning', mensaje: 'El asunto y el contenido son obligatorios.' })
      return
    }

    setLoadingEmitir(true)
    try {
      await mensajeriaService.enviarMensajeInformativo(token, {
        id_sucursal: parseInt(formMensaje.id_sucursal, 10),
        id_empleado_receptor: parseInt(formMensaje.id_empleado_receptor, 10),
        titulo: formMensaje.titulo.trim(),
        contenido: formMensaje.contenido.trim(),
      })

      setAlerta({ tipo: 'success', mensaje: 'Mensaje informativo enviado con éxito.' })
      setFormMensaje((prev) => ({ ...prev, titulo: '', contenido: '' }))
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message || 'Error al enviar el mensaje.' })
    } finally {
      setLoadingEmitir(false)
    }
  }

  // Manejador Revocar PIN
  const handleConfirmarRevocar = async () => {
    if (!pinParaRevocar) return
    setLoadingRevocar(true)
    try {
      await mensajeriaService.revocarPin(token, pinParaRevocar.id_codigo, motivoRevocacion)
      setAlerta({ tipo: 'info', mensaje: `Código ${pinParaRevocar.codigo} revocado exitosamente.` })
      setPinParaRevocar(null)
      setMotivoRevocacion('')
      cargarAutorizaciones()
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message || 'Error al revocar el código.' })
    } finally {
      setLoadingRevocar(false)
    }
  }

  const copiarPinAlPortapapeles = async (texto) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch (err) {
      console.error('Error al copiar:', err)
    }
  }

  // Columnas para DataTableGenerico
  const columnas = useMemo(
    () => [
      {
        name: 'PIN',
        selector: (row) => row.codigo,
        sortable: true,
        width: '115px',
        cell: (row) => (
          <span className="font-monospace fw-bold fs-6 text-primary" style={{ letterSpacing: '1px' }}>
            {row.codigo}
          </span>
        ),
      },
      {
        name: 'Acción Autorizada',
        selector: (row) => row.accion,
        sortable: true,
        width: '180px',
        cell: (row) => {
          const item = ACCIONES_CATALOGO.find((a) => a.valor === row.accion)
          return <CBadge color="info">{item ? item.etiqueta.split(' (')[0] : row.accion}</CBadge>
        },
      },
      {
        name: 'Sucursal',
        selector: (row) => row.sucursal_nombre,
        sortable: true,
        width: '140px',
      },
      {
        name: 'Cajero Destino',
        selector: (row) => row.destino_nombre,
        sortable: true,
      },
      {
        name: 'Motivo',
        selector: (row) => row.motivo,
        cell: (row) => (
          <span className="small text-truncate" title={row.motivo} style={{ maxWidth: '240px' }}>
            {row.motivo}
          </span>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        sortable: true,
        width: '120px',
        cell: (row) => {
          switch (row.estado) {
            case 'ACTIVO':
              return <CBadge color="success">ACTIVO</CBadge>
            case 'CONSUMIDO':
              return (
                <CBadge color="info" title={`Consumido: ${row.consumido_en || ''}`}>
                  CONSUMIDO
                </CBadge>
              )
            case 'REVOCADO':
              return <CBadge color="danger">REVOCADO</CBadge>
            case 'EXPIRADO':
              return <CBadge color="secondary">EXPIRADO</CBadge>
            default:
              return <CBadge color="secondary">{row.estado}</CBadge>
          }
        },
      },
      {
        name: 'Acciones',
        width: '105px',
        cell: (row) =>
          row.estado === 'ACTIVO' ? (
            <CButton
              color="danger"
              variant="outline"
              size="sm"
              onClick={() => setPinParaRevocar(row)}
              title="Revocar código antes de que sea usado"
            >
              <CIcon icon={cilBan} size="sm" className="me-1" /> Revocar
            </CButton>
          ) : (
            <span className="small text-muted">—</span>
          ),
      },
    ],
    [],
  )

  // Filtrado por estado
  const datosFiltrados = useMemo(() => {
    return autorizaciones.filter((item) => {
      if (filtroEstado === 'TODOS') return true
      return item.estado === filtroEstado
    })
  }, [autorizaciones, filtroEstado])

  return (
    <div className="container-fluid px-0">
      {alerta && (
        <AutoDismissAlert
          color={alerta.tipo}
          onClose={() => setAlerta(null)}
        >
          {alerta.mensaje}
        </AutoDismissAlert>
      )}

      {/* TARJETA 1: EMISIÓN RÁPIDA DE AUTORIZACIÓN / MENSAJES */}
      <CCard className="mb-4 border-0 shadow-sm">
        <CCardHeader className="bg-body-secondary py-3 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center">
            <CIcon icon={cilLockLocked} className="text-primary me-2" size="lg" />
            <h5 className="mb-0 fw-bold">Panel de Emisión de Códigos PIN y Mensajería</h5>
          </div>
          <CBadge color="primary" className="py-2 px-3">
            Rol: {rol}
          </CBadge>
        </CCardHeader>

        <CCardBody className="p-4">
          <CNav variant="tabs" className="mb-4">
            <CNavItem>
              <CNavLink
                active={tabActiva === 'PIN'}
                onClick={() => setTabActiva('PIN')}
                style={{ cursor: 'pointer' }}
                className="fw-semibold"
              >
                <CIcon icon={cilLockLocked} className="me-2" />
                Generar Código PIN de Autorización
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={tabActiva === 'MENSAJE'}
                onClick={() => setTabActiva('MENSAJE')}
                style={{ cursor: 'pointer' }}
                className="fw-semibold"
              >
                <CIcon icon={cilEnvelopeOpen} className="me-2" />
                Enviar Mensaje Informativo
              </CNavLink>
            </CNavItem>
          </CNav>

          {/* TAB 1: GENERADOR DE PIN */}
          {tabActiva === 'PIN' && (
            <CForm onSubmit={handleGenerarPin}>
              <CRow className="g-3">
                <CCol md={6} lg={4}>
                  <CFormLabel className="fw-semibold small">Sucursal Autorizada *</CFormLabel>
                  <SelectGenerico
                    options={sucursalOptions}
                    value={sucursalOptions.find((o) => String(o.value) === String(formPin.id_sucursal)) || null}
                    onChange={(opt) => setFormPin((prev) => ({ ...prev, id_sucursal: opt ? opt.value : '' }))}
                    placeholder="Selecciona sucursal..."
                    isClearable={false}
                    isSearchable
                    isLoading={loadingCatalogos}
                  />
                </CCol>

                <CCol md={6} lg={4}>
                  <CFormLabel className="fw-semibold small">Cajero / Empleado Destino *</CFormLabel>
                  <SelectGenerico
                    options={empleadoOptions}
                    value={empleadoOptions.find((o) => String(o.value) === String(formPin.id_empleado_destino)) || null}
                    onChange={(opt) =>
                      setFormPin((prev) => ({ ...prev, id_empleado_destino: opt ? opt.value : '' }))
                    }
                    placeholder="Selecciona cajero..."
                    isClearable
                    isSearchable
                    isLoading={loadingCatalogos}
                  />
                </CCol>

                <CCol md={12} lg={4}>
                  <CFormLabel className="fw-semibold small">Tipo de Acción Autorizada *</CFormLabel>
                  <SelectGenerico
                    options={accionOptions}
                    value={accionOptions.find((o) => o.value === formPin.accion) || accionOptions[0]}
                    onChange={(opt) => setFormPin((prev) => ({ ...prev, accion: opt ? opt.value : 'GENERICO' }))}
                    placeholder="Tipo de acción..."
                    isClearable={false}
                    isSearchable
                  />
                </CCol>

                <CCol xs={12}>
                  <CFormLabel className="fw-semibold small">
                    Motivo / Justificación de la Autorización *
                  </CFormLabel>
                  <CFormTextarea
                    rows={2}
                    placeholder="Ej: Autorizado por descuadre en arqueo inicial de caja / Anulación solicitada por cliente..."
                    value={formPin.motivo}
                    onChange={(e) => setFormPin({ ...formPin, motivo: e.target.value })}
                    required
                  />
                  <div className="form-text small">
                    Este PIN será de un solo uso, exclusivo para el cajero seleccionado y vencerá al
                    cierre de turno o a las 23:59:59 del día de hoy.
                  </div>
                </CCol>

                <CCol xs={12} className="d-flex justify-content-end">
                  <CButton
                    type="submit"
                    color="primary"
                    disabled={loadingEmitir}
                    className="px-4 py-2 fw-semibold shadow-sm"
                  >
                    {loadingEmitir ? (
                      <>
                        <CSpinner size="sm" className="me-2" />
                        Generando Código...
                      </>
                    ) : (
                      <>
                        <CIcon icon={cilLockLocked} className="me-2" />
                        Generar y Notificar PIN
                      </>
                    )}
                  </CButton>
                </CCol>
              </CRow>
            </CForm>
          )}

          {/* TAB 2: MENSAJE INFORMATIVO */}
          {tabActiva === 'MENSAJE' && (
            <CForm onSubmit={handleEnviarMensaje}>
              <CRow className="g-3">
                <CCol md={6}>
                  <CFormLabel className="fw-semibold small">Sucursal Destino *</CFormLabel>
                  <SelectGenerico
                    options={sucursalOptions}
                    value={sucursalOptions.find((o) => String(o.value) === String(formMensaje.id_sucursal)) || null}
                    onChange={(opt) =>
                      setFormMensaje((prev) => ({ ...prev, id_sucursal: opt ? opt.value : '' }))
                    }
                    placeholder="Selecciona sucursal..."
                    isClearable={false}
                    isSearchable
                    isLoading={loadingCatalogos}
                  />
                </CCol>

                <CCol md={6}>
                  <CFormLabel className="fw-semibold small">Receptor *</CFormLabel>
                  <SelectGenerico
                    options={empleadoOptions}
                    value={
                      empleadoOptions.find((o) => String(o.value) === String(formMensaje.id_empleado_receptor)) || null
                    }
                    onChange={(opt) =>
                      setFormMensaje((prev) => ({ ...prev, id_empleado_receptor: opt ? opt.value : '' }))
                    }
                    placeholder="Selecciona destinatario..."
                    isClearable
                    isSearchable
                    isLoading={loadingCatalogos}
                  />
                </CCol>

                <CCol xs={12}>
                  <CFormLabel className="fw-semibold small">Asunto / Título *</CFormLabel>
                  <CFormInput
                    placeholder="Ej: Mantenimiento programado o aviso importante"
                    value={formMensaje.titulo}
                    onChange={(e) => setFormMensaje({ ...formMensaje, titulo: e.target.value })}
                    required
                  />
                </CCol>

                <CCol xs={12}>
                  <CFormLabel className="fw-semibold small">Contenido del Mensaje *</CFormLabel>
                  <CFormTextarea
                    rows={3}
                    placeholder="Escribe el cuerpo del comunicado..."
                    value={formMensaje.contenido}
                    onChange={(e) => setFormMensaje({ ...formMensaje, contenido: e.target.value })}
                    required
                  />
                </CCol>

                <CCol xs={12} className="d-flex justify-content-end">
                  <CButton
                    type="submit"
                    color="primary"
                    disabled={loadingEmitir}
                    className="px-4 py-2 fw-semibold"
                  >
                    {loadingEmitir ? <CSpinner size="sm" /> : 'Enviar Comunicado'}
                  </CButton>
                </CCol>
              </CRow>
            </CForm>
          )}
        </CCardBody>
      </CCard>

      {/* TARJETA 2: TABLA Y AUDITORÍA DE PINS EMITIDOS */}
      <CCard className="border-0 shadow-sm">
        <CCardHeader className="bg-body-secondary py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center">
            <h6 className="mb-0 fw-bold">Historial y Auditoría de Autorizaciones</h6>
          </div>
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={cargarAutorizaciones}
            disabled={loadingTabla}
          >
            <CIcon icon={cilReload} spin={loadingTabla || undefined} className="me-1" />
            Actualizar
          </CButton>
        </CCardHeader>

        <CCardBody>
          {/* Barra de Filtros con SelectGenerico */}
          <CRow className="g-3 mb-4 align-items-end">
            <CCol md={4} lg={4}>
              <CFormLabel className="small fw-semibold mb-1">Filtrar por Sucursal</CFormLabel>
              <SelectGenerico
                options={filtroSucursalOptions}
                value={
                  filtroSucursalOptions.find((o) => o.value === (filtroSucursal === '0' ? '' : String(filtroSucursal || ''))) ||
                  filtroSucursalOptions[0]
                }
                onChange={(opt) => setFiltroSucursal(opt ? opt.value : '')}
                placeholder="Todas las sucursales..."
                isClearable
                isSearchable
              />
            </CCol>

            <CCol md={4} lg={4}>
              <CFormLabel className="small fw-semibold mb-1">Filtrar por Fecha</CFormLabel>
              <CFormInput
                type="date"
                value={filtroFecha}
                onChange={(e) => setFiltroFecha(e.target.value)}
              />
            </CCol>

            <CCol md={4} lg={4}>
              <CFormLabel className="small fw-semibold mb-1">Estado de Autorización</CFormLabel>
              <SelectGenerico
                options={filtroEstadoOptions}
                value={filtroEstadoOptions.find((o) => o.value === filtroEstado) || filtroEstadoOptions[0]}
                onChange={(opt) => setFiltroEstado(opt ? opt.value : 'TODOS')}
                placeholder="Filtrar por estado..."
                isClearable={false}
                isSearchable={false}
              />
            </CCol>
          </CRow>

          {/* Tabla Estandarizada con DataTableGenerico */}
          <DataTableGenerico
            columns={columnas}
            data={datosFiltrados}
            cargando={loadingTabla}
            keyField="id_codigo"
            buscador={true}
            exportar={true}
            nombreExportacion="auditoria_autorizaciones_pin"
            mostrarNumeracion={true}
            noDataText="No se encontraron registros de autorizaciones para los filtros seleccionados."
            paginationPerPage={15}
          />
        </CCardBody>
      </CCard>

      {/* MODAL 1: CÓDIGO GENERADO EXITOSAMENTE */}
      <CModal visible={modalPinVisible} onClose={() => setModalPinVisible(false)} alignment="center">
        <CModalHeader className="bg-success text-white">
          <CModalTitle className="fs-5 d-flex align-items-center">
            <CIcon icon={cilCheckCircle} className="me-2" />
            ¡Código PIN Generado con Éxito!
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center p-4">
          <p className="text-muted small mb-2">
            Código emitido para <strong>{pinGenerado?.destinatario}</strong>
          </p>

          <div
            className="p-3 my-3 rounded border bg-light-subtle d-flex flex-column align-items-center justify-content-center"
            style={{ border: '2px dashed var(--cui-primary)' }}
          >
            <span
              className="font-monospace fw-bold display-4 text-primary user-select-all"
              style={{ letterSpacing: '8px' }}
            >
              {pinGenerado?.codigo}
            </span>
          </div>

          <CButton
            color="primary"
            className="px-4 py-2 fw-semibold mb-3"
            onClick={() => copiarPinAlPortapapeles(pinGenerado?.codigo)}
          >
            {copiado ? '✓ ¡PIN Copiado al Portapapeles!' : 'Copiar Código PIN'}
          </CButton>

          <div className="alert alert-info py-2 px-3 small text-start mb-0">
            <strong>Detalles de Seguridad:</strong>
            <ul className="mb-0 ps-3">
              <li>El PIN ya fue enviado a la bandeja del cajero en el sistema.</li>
              <li>Es de un solo uso y vencerá automáticamente al cierre de turno.</li>
              <li>Puedes dictárselo por teléfono o radio si es urgente.</li>
            </ul>
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalPinVisible(false)}>
            Cerrar
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL 2: CONFIRMAR REVOCACIÓN */}
      <CModal
        visible={!!pinParaRevocar}
        onClose={() => setPinParaRevocar(null)}
        alignment="center"
      >
        <CModalHeader className="bg-danger text-white">
          <CModalTitle className="fs-5">
            <CIcon icon={cilWarning} className="me-2" />
            Revocar Código de Autorización
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>
            ¿Estás seguro de que deseas anular el código{' '}
            <strong className="font-monospace text-danger fs-5">{pinParaRevocar?.codigo}</strong>?
          </p>
          <p className="small text-muted mb-3">
            Destinatario: {pinParaRevocar?.destino_nombre} | Acción: {pinParaRevocar?.accion}
          </p>

          <CFormLabel className="small fw-semibold">Motivo de revocación (opcional):</CFormLabel>
          <CFormInput
            placeholder="Ej: Operación cancelada por el cliente..."
            value={motivoRevocacion}
            onChange={(e) => setMotivoRevocacion(e.target.value)}
          />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setPinParaRevocar(null)}>
            Cancelar
          </CButton>
          <CButton
            color="danger"
            disabled={loadingRevocar}
            onClick={handleConfirmarRevocar}
          >
            {loadingRevocar ? <CSpinner size="sm" /> : 'Confirmar Revocación'}
          </CButton>
        </CModalFooter>
      </CModal>
    </div>
  )
}

const GestionAutorizacionesConBoundary = (props) => (
  <ErrorBoundary>
    <GestionAutorizaciones {...props} />
  </ErrorBoundary>
)

export default GestionAutorizacionesConBoundary
