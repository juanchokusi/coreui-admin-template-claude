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
  cilBan,
  cilWarning,
  cilSearch,
  cilCloudDownload,
  cilFilter,
  cilCalendar,
  cilMoney,
  cilBuilding,
} from '@coreui/icons'
import { useSession } from '../../../hooks/useSession'
import { auditoriaService } from '../../../services/auditoriaService'
import { branchService } from '../../../services/branchService'
import { formatMoneySoles } from '../../../utils/validaciones'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'

const MODULOS_CATALOGO = [
  { value: 'TODOS', label: 'Todos los Módulos' },
  { value: 'REMESAS', label: 'Remesas / Giros' },
  { value: 'CAJA_FISICA', label: 'Movimientos de Caja' },
  { value: 'AGENTE_BANCARIO', label: 'Agentes Bancarios' },
  { value: 'COMPROBANTES', label: 'Comprobantes Fiscales' },
  { value: 'CUENTAS_BANCARIAS', label: 'Cuentas Corporativas' },
]

export const TabBitacoraAnulaciones = () => {
  const { token } = useSession()

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)
  const [exportando, setExportando] = useState(false)

  const [sucursales, setSucursales] = useState([])
  const [anulaciones, setAnulaciones] = useState([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [kpis, setKpis] = useState({
    total_anulaciones: 0,
    total_monto_pen: 0,
    total_monto_usd: 0,
    count_remesas: 0,
    count_caja: 0,
    count_agente: 0,
    count_comprobantes: 0,
    count_cuentas: 0,
  })

  // Filtros de búsqueda
  const [filtros, setFiltros] = useState({
    fecha_inicio: '',
    fecha_fin: '',
    modulo: 'TODOS',
    id_sucursal: '',
    busqueda: '',
  })

  // Cargar sucursales
  useEffect(() => {
    if (!token) return
    branchService
      .listarSucursales(token)
      .then((data) => setSucursales((data || []).filter((s) => s.activo !== false)))
      .catch((err) => console.warn('Error al cargar sucursales:', err))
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
        modulo: filtros.modulo !== 'TODOS' ? filtros.modulo : undefined,
        id_sucursal: filtros.id_sucursal ? Number(filtros.id_sucursal) : undefined,
        busqueda: filtros.busqueda || undefined,
        limit: 100,
        offset: 0,
      }

      const res = await auditoriaService.obtenerAnulacionesConsolidadas(token, payload)
      if (res?.exito) {
        setAnulaciones(res.anulaciones || [])
        setTotalRegistros(res.total || 0)
        setKpis(res.kpis || {})
      } else {
        setErrorMsg(res?.mensaje || 'Error al obtener bitácora de anulaciones.')
      }
    } catch (err) {
      console.error('Error al consultar anulaciones:', err)
      setErrorMsg(err.message || 'Error de conexión con el servidor.')
    } finally {
      setLoading(false)
    }
  }, [token, filtros])

  useEffect(() => {
    ejecutarConsulta()
  }, []) // Inicial al montar

  const handleInputChange = (field, value) => {
    setFiltros((prev) => ({ ...prev, [field]: value }))
  }

  const handleLimpiarFiltros = () => {
    setFiltros({
      fecha_inicio: '',
      fecha_fin: '',
      modulo: 'TODOS',
      id_sucursal: '',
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
    if (anulaciones.length === 0) {
      setErrorMsg('No hay registros de anulaciones para exportar en la vista actual.')
      return
    }
    setExportando(true)
    try {
      const exito = auditoriaService.exportarAnulacionesCSV(
        anulaciones,
        `bitacora_anulaciones_${new Date().toISOString().slice(0, 10)}.csv`
      )
      if (exito) {
        setExitoMsg('Bitácora de anulaciones exportada a CSV/Excel con codificación UTF-8 BOM.')
      }
    } catch (err) {
      setErrorMsg('Error al exportar: ' + err.message)
    } finally {
      setExportando(false)
    }
  }

  // Badge de Módulo
  const renderBadgeModulo = (mod) => {
    switch (mod) {
      case 'REMESAS':
        return <CBadge color="warning" className="text-dark">REMESAS</CBadge>
      case 'CAJA_FISICA':
        return <CBadge color="success">CAJA FÍSICA</CBadge>
      case 'AGENTE_BANCARIO':
        return <CBadge color="info">AGENTE BANCARIO</CBadge>
      case 'COMPROBANTES':
        return <CBadge color="danger">FACTURACIÓN</CBadge>
      case 'CUENTAS_BANCARIAS':
        return <CBadge color="primary">CUENTAS EMPRESA</CBadge>
      default:
        return <CBadge color="secondary">{mod}</CBadge>
    }
  }

  // Definición de Columnas de DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Módulo',
        selector: (row) => row.modulo,
        sortable: true,
        width: '130px',
        cell: (row) => renderBadgeModulo(row.modulo),
      },
      {
        name: 'Código / Ref.',
        selector: (row) => row.codigo_operacion,
        sortable: true,
        width: '160px',
        cell: (row) => (
          <div>
            <span className="fw-bold font-monospace text-primary">{row.codigo_operacion}</span>
            <div className="small text-body-secondary">{row.tipo_operacion}</div>
          </div>
        ),
      },
      {
        name: 'Sucursal',
        selector: (row) => row.sucursal_nombre,
        sortable: true,
        cell: (row) => <span className="fw-semibold text-body">{row.sucursal_nombre}</span>,
      },
      {
        name: 'Monto Anulado',
        selector: (row) => Number(row.monto || 0),
        sortable: true,
        cell: (row) => (
          <span className="fw-bold text-danger fs-6">
            {row.moneda === 'USD' ? `$ ${Number(row.monto).toFixed(2)}` : formatMoneySoles(row.monto)}
          </span>
        ),
      },
      {
        name: 'Fecha y Hora Anulación',
        selector: (row) => row.fecha_anulacion,
        sortable: true,
        cell: (row) => (
          <div className="small">
            <span className="fw-semibold">
              {row.fecha_anulacion ? new Date(row.fecha_anulacion).toLocaleDateString() : '-'}
            </span>{' '}
            <span className="text-body-secondary">
              {row.fecha_anulacion ? new Date(row.fecha_anulacion).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
            </span>
          </div>
        ),
      },
      {
        name: 'Responsable',
        selector: (row) => row.responsable_nombre,
        sortable: true,
        cell: (row) => (
          <span className="text-body small fw-medium">{row.responsable_nombre || 'Sistema'}</span>
        ),
      },
      {
        name: 'Motivo de Anulación',
        selector: (row) => row.motivo_anulacion,
        cell: (row) => (
          <div
            className="text-truncate small text-body-secondary"
            style={{ maxWidth: '240px' }}
            title={row.motivo_anulacion}
          >
            {row.motivo_anulacion || 'Sin motivo registrado'}
          </div>
        ),
      },
    ],
    []
  )

  // Componente Expandible para ver detalles extra de auditoría
  const ExpandedComponent = ({ data }) => {
    const extra = data.detalles_extra || {}
    return (
      <FilaExpandibleGenerica>
        <CRow className="g-3">
          <CCol md={6}>
            <div className="fw-bold small text-body mb-2">Detalles Técnicos de la Operación Original:</div>
            <div className="bg-body-secondary p-3 rounded small font-monospace">
              <div><strong>ID Registro:</strong> {data.id_referencia}</div>
              <div><strong>Tipo:</strong> {data.tipo_operacion}</div>
              <div><strong>Fecha de Creación:</strong> {data.fecha_operacion ? new Date(data.fecha_operacion).toLocaleString() : '-'}</div>
              <div><strong>Fecha de Anulación:</strong> {data.fecha_anulacion ? new Date(data.fecha_anulacion).toLocaleString() : '-'}</div>
              <div><strong>Sucursal:</strong> {data.sucursal_nombre}</div>
            </div>
          </CCol>
          <CCol md={6}>
            <div className="fw-bold small text-body mb-2">Motivo y Metadatos del Negocio:</div>
            <div className="p-3 border rounded bg-body small">
              <div className="text-danger fw-semibold mb-2">
                Motivo / Justificación Registrada:
              </div>
              <div className="p-2 bg-body-tertiary rounded mb-2 text-wrap" style={{ whiteSpace: 'pre-wrap' }}>
                {data.motivo_anulacion || 'Sin justificación detallada'}
              </div>
              {Object.keys(extra).length > 0 && (
                <div className="mt-2 pt-2 border-top">
                  <span className="text-body-secondary fw-semibold">Parámetros Adicionales:</span>
                  <div className="d-flex flex-wrap gap-2 mt-1">
                    {Object.entries(extra).map(([k, v]) => (
                      <CBadge key={k} color="secondary" className="p-1 font-monospace">
                        {k}: {String(v)}
                      </CBadge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CCol>
        </CRow>
      </FilaExpandibleGenerica>
    )
  }

  return (
    <div>
      {/* Mensajes de Alerta */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilWarning} />
          <span>{errorMsg}</span>
        </CAlert>
      )}

      {exitoMsg && (
        <CAlert color="success" dismissible onClose={() => setExitoMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilBan} />
          <span>{exitoMsg}</span>
        </CAlert>
      )}

      {/* Tarjetas KPI de Anulaciones */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-danger h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Total Anulaciones</div>
                  <div className="fs-4 fw-bold text-danger">{kpis.total_anulaciones || 0}</div>
                  <div className="small text-body-secondary mt-1">En el período consultado</div>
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
                  <div className="text-body-secondary small fw-semibold text-uppercase">Monto Soles (PEN)</div>
                  <div className="fs-4 fw-bold text-warning-emphasis">
                    {formatMoneySoles(kpis.total_monto_pen || 0)}
                  </div>
                  <div className="small text-body-secondary mt-1">Revertido o cancelado</div>
                </div>
                <div className="p-3 bg-warning-subtle text-warning rounded-circle">
                  <CIcon icon={cilMoney} size="xl" />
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
                  <div className="text-body-secondary small fw-semibold text-uppercase">Monto Dólares (USD)</div>
                  <div className="fs-4 fw-bold text-info">
                    $ {Number(kpis.total_monto_usd || 0).toFixed(2)}
                  </div>
                  <div className="small text-body-secondary mt-1">Divisa internacional</div>
                </div>
                <div className="p-3 bg-info-subtle text-info rounded-circle">
                  <CIcon icon={cilMoney} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-secondary h-100">
            <CCardBody className="p-3">
              <div className="text-body-secondary small fw-semibold text-uppercase mb-1">Desglose por Módulo</div>
              <div className="d-flex flex-wrap gap-1" style={{ fontSize: '0.75rem' }}>
                <span className="badge bg-warning-subtle text-dark">Remesas: {kpis.count_remesas || 0}</span>
                <span className="badge bg-success-subtle text-success">Caja: {kpis.count_caja || 0}</span>
                <span className="badge bg-info-subtle text-info">Agente: {kpis.count_agente || 0}</span>
                <span className="badge bg-danger-subtle text-danger">Fact: {kpis.count_comprobantes || 0}</span>
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Panel de Filtros */}
      <CardGenerico
        title="Filtros de Auditoría y Búsqueda"
        subtitle="Consulta unificada de anulaciones en toda la red con trazabilidad inmutable (RN-AUD-01 y RN-AUD-02)."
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
              disabled={loading || exportando || anulaciones.length === 0}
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
              <CFormLabel className="small fw-semibold text-body">Módulo / Origen:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.modulo}
                onChange={(e) => handleInputChange('modulo', e.target.value)}
              >
                {MODULOS_CATALOGO.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Sucursal:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.id_sucursal}
                onChange={(e) => handleInputChange('id_sucursal', e.target.value)}
              >
                <option value="">Todas las sucursales</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    {s.nombre}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Anulación Desde:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_inicio}
                onChange={(e) => handleInputChange('fecha_inicio', e.target.value)}
              />
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Anulación Hasta:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_fin}
                onChange={(e) => handleInputChange('fecha_fin', e.target.value)}
              />
            </CCol>

            <CCol md={12}>
              <CFormLabel className="small fw-semibold text-body">Buscador Forense:</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="Buscar por código de operación, motivo de anulación o nombre del cajero responsable..."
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
              Buscar Anulaciones
            </CButton>
          </div>
        </CForm>
      </CardGenerico>

      {/* Tabla de Resultados */}
      <CardGenerico
        title="Bitácora Histórica de Anulaciones y Contra-asientos"
        subtitle={`Total de registros encontrados: ${totalRegistros} anulaciones registradas.`}
        icon={cilBan}
        className="shadow-sm"
      >
        <DataTableGenerico
          data={anulaciones}
          columns={columns}
          cargando={loading}
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          noDataText="No se encontraron operaciones anuladas con los criterios aplicados."
        />
      </CardGenerico>
    </div>
  )
}
export default TabBitacoraAnulaciones

