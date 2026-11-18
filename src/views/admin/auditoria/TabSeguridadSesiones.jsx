import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CRow,
  CCol,
  CCard,
  CCardBody,
  CForm,
  CFormLabel,
  CFormInput,
  CFormSelect,
  CButton,
  CButtonGroup,
  CBadge,
  CAlert,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilWarning,
  cilSearch,
  cilCloudDownload,
  cilFilter,
  cilShieldAlt,
  cilUser,
  cilBan,
} from '@coreui/icons'
import { useSession } from '../../../hooks/useSession'
import { auditoriaService } from '../../../services/auditoriaService'
import { employeeService } from '../../../services/employeeService'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'

const EVENTOS_CATALOGO = [
  { value: 'TODOS', label: 'Todos los Eventos' },
  { value: 'CIERRE_FORZOSO_ADMIN', label: 'Cierre Forzoso de Caja (Torre de Control)' },
  { value: 'BLOQUEO_INTENTOS', label: 'Bloqueo de Cuenta (Intentos Fallidos)' },
  { value: 'REINGRESO_CIERRE_PREVIO', label: 'Reingreso Forzoso de Sesión' },
  { value: 'LOGIN_EXITOSO', label: 'Inicio de Sesión Exitoso' },
  { value: 'LOGIN_FALLIDO', label: 'Intento de Login Fallido' },
  { value: 'LOGOUT', label: 'Cierre de Sesión' },
]

export const TabSeguridadSesiones = () => {
  const { token } = useSession()

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)
  const [exportando, setExportando] = useState(false)

  const [empleados, setEmpleados] = useState([])
  const [sesiones, setSesiones] = useState([])
  const [totalRegistros, setTotalRegistros] = useState(0)

  // Filtros
  const [filtros, setFiltros] = useState({
    fecha_inicio: '',
    fecha_fin: '',
    evento: 'TODOS',
    id_empleado: '',
    busqueda: '',
  })

  // Cargar empleados para filtro
  useEffect(() => {
    if (!token) return
    employeeService
      .listarEmpleados(token)
      .then((data) => setEmpleados((data || []).filter((e) => e.activo !== false)))
      .catch((err) => console.warn('Error al cargar empleados:', err))
  }, [token])

  // Ejecutar consulta
  const ejecutarConsulta = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const payload = {
        fecha_inicio: filtros.fecha_inicio || undefined,
        fecha_fin: filtros.fecha_fin || undefined,
        evento: filtros.evento !== 'TODOS' ? filtros.evento : undefined,
        id_empleado: filtros.id_empleado ? Number(filtros.id_empleado) : undefined,
        busqueda: filtros.busqueda || undefined,
        limit: 100,
        offset: 0,
      }

      const res = await auditoriaService.obtenerAuditoriaSesiones(token, payload)
      if (res?.exito) {
        setSesiones(res.sesiones || [])
        setTotalRegistros(res.total || 0)
      } else {
        setErrorMsg(res?.mensaje || 'Error al obtener bitácora de seguridad.')
      }
    } catch (err) {
      console.error('Error al listar eventos de seguridad:', err)
      setErrorMsg(err.message || 'Error de conexión.')
    } finally {
      setLoading(false)
    }
  }, [token, filtros])

  useEffect(() => {
    ejecutarConsulta()
  }, [])

  const handleInputChange = (field, value) => {
    setFiltros((prev) => ({ ...prev, [field]: value }))
  }

  const handleLimpiarFiltros = () => {
    setFiltros({
      fecha_inicio: '',
      fecha_fin: '',
      evento: 'TODOS',
      id_empleado: '',
      busqueda: '',
    })
  }

  // Atajos rápidos de fecha
  const aplicarAtajoFecha = (dias) => {
    const fin = new Date().toISOString().split('T')[0]
    let ini = fin
    if (dias === 0) {
      ini = fin
    } else if (dias === 1) {
      ini = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    } else if (dias === 7) {
      ini = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    } else if (dias === 'mes') {
      const now = new Date()
      ini = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
    }
    setFiltros((prev) => ({ ...prev, fecha_inicio: ini, fecha_fin: fin }))
  }

  // Exportar Excel
  const handleExportarExcel = () => {
    if (sesiones.length === 0) {
      setErrorMsg('No hay eventos de auditoría para exportar.')
      return
    }
    setExportando(true)
    try {
      const exito = auditoriaService.exportarSesionesCSV(
        sesiones,
        `auditoria_seguridad_sesiones_${new Date().toISOString().slice(0, 10)}.csv`
      )
      if (exito) {
        setExitoMsg('Bitácora de seguridad exportada exitosamente con codificación UTF-8 BOM.')
      }
    } catch (err) {
      setErrorMsg('Error al exportar: ' + err.message)
    } finally {
      setExportando(false)
    }
  }

  // Render Badge de Evento
  const renderBadgeEvento = (evento) => {
    switch (evento) {
      case 'CIERRE_FORZOSO_ADMIN':
        return <CBadge color="danger" className="px-2 py-1">CIERRE FORZOSO ADMIN</CBadge>
      case 'BLOQUEO_INTENTOS':
        return <CBadge color="warning" className="text-dark px-2 py-1">BLOQUEO INTENTOS</CBadge>
      case 'REINGRESO_CIERRE_PREVIO':
        return <CBadge color="info" className="px-2 py-1">REINGRESO FORZOSO</CBadge>
      case 'LOGIN_EXITOSO':
        return <CBadge color="success" className="px-2 py-1">LOGIN EXITOSO</CBadge>
      case 'LOGIN_FALLIDO':
        return <CBadge color="danger" className="px-2 py-1">LOGIN FALLIDO</CBadge>
      case 'LOGOUT':
        return <CBadge color="secondary" className="px-2 py-1">LOGOUT</CBadge>
      default:
        return <CBadge color="secondary">{evento}</CBadge>
    }
  }

  // KPIs calculados
  const kpis = useMemo(() => {
    const cierres = sesiones.filter((s) => s.evento === 'CIERRE_FORZOSO_ADMIN').length
    const bloqueos = sesiones.filter((s) => s.evento === 'BLOQUEO_INTENTOS').length
    const reingresos = sesiones.filter((s) => s.evento === 'REINGRESO_CIERRE_PREVIO').length
    return { cierres, bloqueos, reingresos }
  }, [sesiones])

  // Columnas DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Evento',
        selector: (row) => row.evento,
        sortable: true,
        width: '180px',
        cell: (row) => renderBadgeEvento(row.evento),
      },
      {
        name: 'Empleado / Usuario',
        selector: (row) => row.empleado_nombre,
        sortable: true,
        width: '200px',
        cell: (row) => (
          <div>
            <span className="fw-semibold text-body">{row.empleado_nombre || 'Desconocido'}</span>
            <div className="small text-body-secondary font-monospace">
              {row.codigo_empleado || '-'} | {row.empleado_rol || '-'}
            </div>
          </div>
        ),
      },
      {
        name: 'IP / Dispositivo',
        selector: (row) => row.ip_address,
        sortable: true,
        width: '160px',
        cell: (row) => (
          <div className="small font-monospace">
            <div>{row.ip_address || '-'}</div>
            {row.nombre_pc && <div className="text-body-secondary">{row.nombre_pc}</div>}
          </div>
        ),
      },
      {
        name: 'Fecha y Hora',
        selector: (row) => row.created_at,
        sortable: true,
        width: '160px',
        cell: (row) => (
          <div className="small">
            <span className="fw-semibold">
              {row.created_at ? new Date(row.created_at).toLocaleDateString() : '-'}
            </span>{' '}
            <span className="text-body-secondary">
              {row.created_at ? new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
            </span>
          </div>
        ),
      },
      {
        name: 'Descripción y Detalle Forense',
        selector: (row) => row.descripcion,
        cell: (row) => (
          <div className="small font-monospace text-wrap py-1" style={{ whiteSpace: 'pre-wrap' }}>
            {row.descripcion || 'Sin descripción registrada'}
          </div>
        ),
      },
    ],
    []
  )

  return (
    <div>
      {/* Alertas */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilWarning} />
          <span>{errorMsg}</span>
        </CAlert>
      )}

      {exitoMsg && (
        <CAlert color="success" dismissible onClose={() => setExitoMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilShieldAlt} />
          <span>{exitoMsg}</span>
        </CAlert>
      )}

      {/* Tarjetas KPI de Seguridad */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-primary h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Total Eventos</div>
                  <div className="fs-4 fw-bold text-primary">{totalRegistros}</div>
                  <div className="small text-body-secondary mt-1">Registros en el log</div>
                </div>
                <div className="p-3 bg-primary-subtle text-primary rounded-circle">
                  <CIcon icon={cilShieldAlt} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-danger h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Cierres Forzosos</div>
                  <div className="fs-4 fw-bold text-danger">{kpis.cierres}</div>
                  <div className="small text-body-secondary mt-1">Cajas huérfanas cerradas</div>
                </div>
                <div className="p-3 bg-danger-subtle text-danger rounded-circle">
                  <CIcon icon={cilBan} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-warning h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Bloqueos de Cuenta</div>
                  <div className="fs-4 fw-bold text-warning-emphasis">{kpis.bloqueos}</div>
                  <div className="small text-body-secondary mt-1">Por intentos fallidos</div>
                </div>
                <div className="p-3 bg-warning-subtle text-warning rounded-circle">
                  <CIcon icon={cilWarning} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-info h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Reingresos Detectados</div>
                  <div className="fs-4 fw-bold text-info">{kpis.reingresos}</div>
                  <div className="small text-body-secondary mt-1">Sesiones forzadas</div>
                </div>
                <div className="p-3 bg-info-subtle text-info rounded-circle">
                  <CIcon icon={cilUser} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Panel de Filtros */}
      <CardGenerico
        title="Filtros de Seguridad y Sesiones"
        subtitle="Monitoreo inmutable de eventos sensibles de autenticación y caja (RN-LOG-07, RN-LOG-08)."
        icon={cilFilter}
        className="shadow-sm mb-4"
        headerActions={
          <div className="d-flex gap-2">
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={handleLimpiarFiltros}
              disabled={loading}
            >
              Limpiar
            </CButton>
            <CButton
              color="success"
              variant="outline"
              size="sm"
              onClick={handleExportarExcel}
              disabled={loading || exportando || sesiones.length === 0}
              className="d-flex align-items-center gap-1 text-success"
              title="Descargar en formato CSV/Excel con codificación UTF-8 BOM"
            >
              <CIcon icon={cilCloudDownload} />
              Exportar Excel
            </CButton>
          </div>
        }
      >
        <CForm
          onSubmit={(e) => {
            e.preventDefault()
            ejecutarConsulta()
          }}
        >
          <CRow className="g-2">
            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Tipo de Evento:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.evento}
                onChange={(e) => handleInputChange('evento', e.target.value)}
              >
                {EVENTOS_CATALOGO.map((ev) => (
                  <option key={ev.value} value={ev.value}>
                    {ev.label}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Empleado / Usuario:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.id_empleado}
                onChange={(e) => handleInputChange('id_empleado', e.target.value)}
              >
                <option value="">Todos los empleados</option>
                {empleados.map((emp) => (
                  <option key={emp.id_empleado} value={emp.id_empleado}>
                    {emp.nombres} {emp.apellidos} ({emp.codigo_empleado})
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Desde:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_inicio}
                onChange={(e) => handleInputChange('fecha_inicio', e.target.value)}
              />
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Hasta:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_fin}
                onChange={(e) => handleInputChange('fecha_fin', e.target.value)}
              />
            </CCol>

            <CCol md={12}>
              <CFormLabel className="small fw-semibold text-body">Búsqueda Rápida:</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="Buscar por dirección IP, detalle o nombre de usuario..."
                value={filtros.busqueda}
                onChange={(e) => handleInputChange('busqueda', e.target.value)}
              />
            </CCol>
          </CRow>

          {/* Atajos de Fecha y Botón Buscar */}
          <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 pt-2 border-top">
            <div className="d-flex align-items-center gap-2">
              <span className="small text-body-secondary">Atajos de Fecha:</span>
              <CButtonGroup size="sm">
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(0)}>
                  Hoy
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(1)}>
                  Ayer
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(7)}>
                  7 días
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha('mes')}>
                  Este mes
                </CButton>
              </CButtonGroup>
            </div>

            <CButton
              color="primary"
              size="sm"
              type="submit"
              disabled={loading}
              className="d-flex align-items-center gap-1 px-4"
            >
              {loading ? <CSpinner size="sm" /> : <CIcon icon={cilSearch} />}
              Buscar Eventos
            </CButton>
          </div>
        </CForm>
      </CardGenerico>

      {/* Grilla de Resultados */}
      <CardGenerico
        title="Bitácora Forense de Seguridad y Sesiones"
        subtitle={`Total de eventos registrados: ${totalRegistros} eventos inmutables.`}
        icon={cilShieldAlt}
        className="shadow-sm"
      >
        <DataTableGenerico
          data={sesiones}
          columns={columns}
          cargando={loading}
          noDataText="No se encontraron eventos de seguridad con los criterios aplicados."
        />
      </CardGenerico>
    </div>
  )
}
export default TabSeguridadSesiones

