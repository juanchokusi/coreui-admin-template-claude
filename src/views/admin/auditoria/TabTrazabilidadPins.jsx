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
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilLockLocked,
  cilLockUnlocked,
  cilWarning,
  cilSearch,
  cilCloudDownload,
  cilFilter,
  cilPlus,
  cilBan,
  cilCheckCircle,
  cilCopy,
} from '@coreui/icons'
import { useSession } from '../../../hooks/useSession'
import { auditoriaService } from '../../../services/auditoriaService'
import { mensajeriaService } from '../../../services/mensajeriaService'
import { branchService } from '../../../services/branchService'
import { employeeService } from '../../../services/employeeService'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'

const ACCIONES_CATALOGO = [
  { valor: 'TODOS', etiqueta: 'Todas las Acciones' },
  { valor: 'GENERICO', etiqueta: 'PIN Genérico (Comodín)' },
  { valor: 'APERTURA_CAJA', etiqueta: 'Apertura de Caja (Descuadre)' },
  { valor: 'ANULACION_REMESA', etiqueta: 'Anulación de Remesa / Giro' },
  { valor: 'ANULACION_MOVIMIENTO_CAJA', etiqueta: 'Anulación Movimiento Caja' },
  { valor: 'ANULACION_AGENTE', etiqueta: 'Anulación Operación Agente' },
  { valor: 'OTRO', etiqueta: 'Otra Autorización Justificada' },
]

export const TabTrazabilidadPins = () => {
  const { token, id_sucursal } = useSession()

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)
  const [exportando, setExportando] = useState(false)

  const [sucursales, setSucursales] = useState([])
  const [empleados, setEmpleados] = useState([])
  const [pins, setPins] = useState([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [kpis, setKpis] = useState({
    total_pins: 0,
    activos: 0,
    consumidos: 0,
    revocados: 0,
    expirados: 0,
  })

  // Filtros
  const [filtros, setFiltros] = useState({
    fecha_inicio: '',
    fecha_fin: '',
    estado: 'TODOS',
    accion: 'TODOS',
    id_sucursal: '',
    busqueda: '',
  })

  // Modal para Emitir PIN
  const [modalEmitirVisible, setModalEmitirVisible] = useState(false)
  const [formEmitir, setFormEmitir] = useState({
    id_sucursal: '',
    id_empleado_destino: '',
    accion: 'GENERICO',
    motivo: '',
  })
  const [loadingEmitir, setLoadingEmitir] = useState(false)
  const [pinGenerado, setPinGenerado] = useState(null)
  const [modalPinVisible, setModalPinVisible] = useState(false)
  const [copiado, setCopiado] = useState(false)

  // Modal para Revocar PIN
  const [pinParaRevocar, setPinParaRevocar] = useState(null)
  const [motivoRevocar, setMotivoRevocar] = useState('')
  const [loadingRevocar, setLoadingRevocar] = useState(false)

  // Cargar catálogos
  useEffect(() => {
    if (!token) return
    Promise.all([
      branchService.listarSucursales(token).catch(() => []),
      employeeService.listarEmpleados(token).catch(() => []),
    ]).then(([sucs, emps]) => {
      const sucsValidas = (sucs || []).filter((s) => s.activo !== false)
      setSucursales(sucsValidas)
      setEmpleados((emps || []).filter((e) => e.activo !== false))
      if (sucsValidas.length > 0) {
        setFormEmitir((prev) => ({
          ...prev,
          id_sucursal: id_sucursal ? String(id_sucursal) : String(sucsValidas[0].id_sucursal),
        }))
      }
    })
  }, [token, id_sucursal])

  // Consultar PINs
  const ejecutarConsulta = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const payload = {
        fecha_inicio: filtros.fecha_inicio || undefined,
        fecha_fin: filtros.fecha_fin || undefined,
        estado: filtros.estado !== 'TODOS' ? filtros.estado : undefined,
        accion: filtros.accion !== 'TODOS' ? filtros.accion : undefined,
        id_sucursal: filtros.id_sucursal ? Number(filtros.id_sucursal) : undefined,
        busqueda: filtros.busqueda || undefined,
        limit: 100,
        offset: 0,
      }

      const res = await auditoriaService.obtenerAuditoriaPins(token, payload)
      if (res?.exito) {
        setPins(res.pins || [])
        setTotalRegistros(res.total || 0)
        setKpis(res.kpis || {})
      } else {
        setErrorMsg(res?.mensaje || 'Error al obtener trazabilidad de PINs.')
      }
    } catch (err) {
      console.error('Error al listar PINs:', err)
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
      estado: 'TODOS',
      accion: 'TODOS',
      id_sucursal: '',
      busqueda: '',
    })
  }

  // Atajos de Fecha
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
    if (pins.length === 0) {
      setErrorMsg('No hay códigos PIN para exportar en la vista actual.')
      return
    }
    setExportando(true)
    try {
      const exito = auditoriaService.exportarPinsCSV(
        pins,
        `trazabilidad_pins_${new Date().toISOString().slice(0, 10)}.csv`
      )
      if (exito) {
        setExitoMsg('Reporte de PINs exportado a CSV/Excel con cabecera UTF-8 BOM.')
      }
    } catch (err) {
      setErrorMsg('Error al exportar: ' + err.message)
    } finally {
      setExportando(false)
    }
  }

  // Emisión de PIN
  const handleEmitirPin = async (e) => {
    e.preventDefault()
    if (!token) return
    if (!formEmitir.id_sucursal || !formEmitir.id_empleado_destino) {
      setErrorMsg('Debes seleccionar la sucursal y el empleado destino.')
      return
    }
    if (!formEmitir.motivo.trim()) {
      setErrorMsg('Debes registrar un motivo o justificación para generar el PIN.')
      return
    }

    setLoadingEmitir(true)
    setErrorMsg(null)
    try {
      const res = await mensajeriaService.generarCodigoAutorizacion(token, {
        id_sucursal: parseInt(formEmitir.id_sucursal, 10),
        id_empleado_destino: parseInt(formEmitir.id_empleado_destino, 10),
        accion: formEmitir.accion,
        motivo: formEmitir.motivo.trim(),
      })

      if (res?.exito) {
        setPinGenerado({
          codigo: res.codigo,
          accion: formEmitir.accion,
          expira_en: res.expira_en,
        })
        setModalEmitirVisible(false)
        setModalPinVisible(true)
        setFormEmitir((prev) => ({ ...prev, motivo: '' }))
        await ejecutarConsulta()
      } else {
        setErrorMsg(res?.mensaje || 'Error al generar PIN.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al conectar con el servidor.')
    } finally {
      setLoadingEmitir(false)
    }
  }

  // Revocación de PIN
  const handleConfirmarRevocacion = async (e) => {
    e.preventDefault()
    if (!pinParaRevocar || !token) return
    if (!motivoRevocar.trim()) {
      setErrorMsg('Debes registrar el motivo de revocación.')
      return
    }

    setLoadingRevocar(true)
    try {
      const res = await mensajeriaService.revocarPin(
        token,
        pinParaRevocar.id_codigo,
        motivoRevocar.trim()
      )
      if (res?.exito) {
        setExitoMsg(`Código PIN #${pinParaRevocar.codigo} revocado con éxito.`)
        setPinParaRevocar(null)
        setMotivoRevocar('')
        await ejecutarConsulta()
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo revocar el código.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al revocar el código.')
    } finally {
      setLoadingRevocar(false)
    }
  }

  // Copiar PIN al portapapeles
  const copiarPin = (codigo) => {
    navigator.clipboard.writeText(codigo)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2500)
  }

  // Render Badge Estado
  const renderBadgeEstado = (estado) => {
    switch (estado) {
      case 'ACTIVO':
        return <CBadge color="success" className="px-2 py-1">ACTIVO</CBadge>
      case 'CONSUMIDO':
        return <CBadge color="primary" className="px-2 py-1">CONSUMIDO</CBadge>
      case 'REVOCADO':
        return <CBadge color="danger" className="px-2 py-1">REVOCADO</CBadge>
      case 'EXPIRADO':
        return <CBadge color="dark" className="px-2 py-1">EXPIRADO</CBadge>
      default:
        return <CBadge color="secondary">{estado}</CBadge>
    }
  }

  // Columnas DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Código PIN',
        selector: (row) => row.codigo,
        sortable: true,
        width: '130px',
        cell: (row) => (
          <div className="d-flex align-items-center gap-1">
            <span className="fw-bold font-monospace text-primary fs-6">{row.codigo}</span>
            {row.estado === 'ACTIVO' && (
              <CButton
                color="light"
                size="sm"
                className="py-0 px-1 border-0"
                onClick={() => copiarPin(row.codigo)}
                title="Copiar código PIN"
              >
                <CIcon icon={cilCopy} size="sm" className="text-secondary" />
              </CButton>
            )}
          </div>
        ),
      },
      {
        name: 'Acción Autorizada',
        selector: (row) => row.accion,
        sortable: true,
        width: '180px',
        cell: (row) => (
          <span className="badge bg-secondary-subtle text-secondary-emphasis">
            {row.accion}
          </span>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        sortable: true,
        width: '120px',
        cell: (row) => renderBadgeEstado(row.estado),
      },
      {
        name: 'Sucursal',
        selector: (row) => row.sucursal_nombre,
        sortable: true,
        cell: (row) => <span className="small fw-semibold">{row.sucursal_nombre}</span>,
      },
      {
        name: 'Emisor (Supervisor)',
        selector: (row) => row.emisor_nombre,
        sortable: true,
        cell: (row) => <span className="small text-body">{row.emisor_nombre}</span>,
      },
      {
        name: 'Destino (Cajero)',
        selector: (row) => row.destino_nombre,
        sortable: true,
        cell: (row) => <span className="small fw-medium text-body">{row.destino_nombre}</span>,
      },
      {
        name: 'Fecha Emisión',
        selector: (row) => row.created_at,
        sortable: true,
        cell: (row) => (
          <div className="small text-body-secondary">
            {row.created_at ? new Date(row.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '-'}
          </div>
        ),
      },
      {
        name: 'Acciones',
        width: '100px',
        center: true,
        cell: (row) => (
          <div>
            {row.estado === 'ACTIVO' ? (
              <CButton
                color="danger"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPinParaRevocar(row)
                  setMotivoRevocar('')
                }}
                className="py-0 px-2 fw-semibold"
                title="Revocar PIN activo (RN-PIN-04)"
              >
                <CIcon icon={cilBan} size="sm" />
                Revocar
              </CButton>
            ) : (
              <span className="small text-body-tertiary">-</span>
            )}
          </div>
        ),
      },
    ],
    []
  )

  // Fila Expandible con trazabilidad de consumo
  const ExpandedComponent = ({ data }) => {
    return (
      <FilaExpandibleGenerica>
        <CRow className="g-3">
          <CCol md={6}>
            <div className="fw-bold small text-body mb-2">Datos de Emisión y Justificación:</div>
            <div className="bg-body-secondary p-3 rounded small">
              <div><strong>ID Código:</strong> {data.id_codigo}</div>
              <div><strong>Motivo / Justificación:</strong></div>
              <div className="mt-1 p-2 bg-body rounded font-monospace">{data.motivo || 'Sin motivo'}</div>
              <div className="mt-2"><strong>Fecha de Expiración Máxima:</strong> {data.expira_en ? new Date(data.expira_en).toLocaleString() : '-'}</div>
            </div>
          </CCol>

          <CCol md={6}>
            <div className="fw-bold small text-body mb-2">Trazabilidad de Consumo en Ventanilla:</div>
            {data.estado === 'CONSUMIDO' ? (
              <div className="bg-primary-subtle p-3 rounded small text-primary-emphasis border border-primary-subtle">
                <div><strong>Consumido por:</strong> {data.consumido_por_nombre || 'Cajero asignado'}</div>
                <div><strong>Fecha y Hora de Consumo:</strong> {data.consumido_en ? new Date(data.consumido_en).toLocaleString() : '-'}</div>
                <div><strong>Operación Desbloqueada:</strong> <span className="font-monospace fw-bold">{data.referencia_operacion || 'No especificada'}</span></div>
                {data.id_caja_consumo && <div><strong>Caja Física:</strong> #{data.id_caja_consumo}</div>}
              </div>
            ) : (
              <div className="bg-body-secondary p-3 rounded small text-body-secondary">
                {data.estado === 'ACTIVO' && 'Este PIN aún no ha sido consumido en ventanilla.'}
                {data.estado === 'REVOCADO' && 'Este PIN fue cancelado/revocado administrativamente.'}
                {data.estado === 'EXPIRADO' && 'Este PIN expiró al cierre del turno o fin de jornada (RN-PIN-04).'}
              </div>
            )}
          </CCol>
        </CRow>
      </FilaExpandibleGenerica>
    )
  }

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
          <CIcon icon={cilCheckCircle} />
          <span>{exitoMsg}</span>
        </CAlert>
      )}

      {/* Tarjetas KPI de PINs */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-primary h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">Total Emitidos</div>
                  <div className="fs-4 fw-bold text-primary">{kpis.total_pins || 0}</div>
                  <div className="small text-body-secondary mt-1">Histórico consultado</div>
                </div>
                <div className="p-3 bg-primary-subtle text-primary rounded-circle">
                  <CIcon icon={cilLockLocked} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        <CCol sm={6} lg={3}>
          <CCard className="shadow-sm border-0 border-start border-4 border-success h-100">
            <CCardBody className="p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="text-body-secondary small fw-semibold text-uppercase">PINs Activos</div>
                  <div className="fs-4 fw-bold text-success">{kpis.activos || 0}</div>
                  <div className="small text-body-secondary mt-1">Disponibles para uso</div>
                </div>
                <div className="p-3 bg-success-subtle text-success rounded-circle">
                  <CIcon icon={cilLockUnlocked} size="xl" />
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
                  <div className="text-body-secondary small fw-semibold text-uppercase">Consumidos</div>
                  <div className="fs-4 fw-bold text-info">{kpis.consumidos || 0}</div>
                  <div className="small text-body-secondary mt-1">Validados en ventanilla</div>
                </div>
                <div className="p-3 bg-info-subtle text-info rounded-circle">
                  <CIcon icon={cilCheckCircle} size="xl" />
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
                  <div className="text-body-secondary small fw-semibold text-uppercase">Revocados / Expirados</div>
                  <div className="fs-4 fw-bold text-danger">{(kpis.revocados || 0) + (kpis.expirados || 0)}</div>
                  <div className="small text-body-secondary mt-1">Invalidados / Fin de jornada</div>
                </div>
                <div className="p-3 bg-danger-subtle text-danger rounded-circle">
                  <CIcon icon={cilBan} size="xl" />
                </div>
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Panel de Filtros */}
      <CardGenerico
        title="Filtros de Trazabilidad de PINs"
        subtitle="Monitor forense del ciclo de vida de autorizaciones por clave segura (RN-PIN-01 a RN-PIN-05)."
        icon={cilFilter}
        className="shadow-sm mb-4"
        headerActions={
          <div className="d-flex gap-2">
            <CButton
              color="primary"
              size="sm"
              onClick={() => setModalEmitirVisible(true)}
              className="d-flex align-items-center gap-1"
            >
              <CIcon icon={cilPlus} />
              Emitir Nuevo PIN
            </CButton>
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
              disabled={loading || exportando || pins.length === 0}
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
              <CFormLabel className="small fw-semibold text-body">Estado:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.estado}
                onChange={(e) => handleInputChange('estado', e.target.value)}
              >
                <option value="TODOS">Todos los Estados</option>
                <option value="ACTIVO">ACTIVOS</option>
                <option value="CONSUMIDO">CONSUMIDOS</option>
                <option value="REVOCADO">REVOCADOS</option>
                <option value="EXPIRADO">EXPIRADOS</option>
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Acción Autorizada:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.accion}
                onChange={(e) => handleInputChange('accion', e.target.value)}
              >
                {ACCIONES_CATALOGO.map((a) => (
                  <option key={a.valor} value={a.valor}>
                    {a.etiqueta}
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

            <CCol md={9}>
              <CFormLabel className="small fw-semibold text-body">Buscador:</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="Buscar por código PIN (6 dígitos), cajero destino, supervisor o motivo..."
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
              Buscar PINs
            </CButton>
          </div>
        </CForm>
      </CardGenerico>

      {/* Grilla de Resultados */}
      <CardGenerico
        title="Bitácora de Códigos PIN de Autorización"
        subtitle={`Total de registros encontrados: ${totalRegistros} autorizaciones emitidas.`}
        icon={cilLockLocked}
        className="shadow-sm"
      >
        <DataTableGenerico
          data={pins}
          columns={columns}
          cargando={loading}
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          noDataText="No se encontraron códigos PIN con los criterios aplicados."
        />
      </CardGenerico>

      {/* Modal para Emitir Nuevo PIN */}
      <CModal
        visible={modalEmitirVisible}
        onClose={() => setModalEmitirVisible(false)}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilPlus} className="text-primary" />
            Emisión de Código PIN de Autorización (MOD-19)
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleEmitirPin}>
          <CModalBody>
            <p className="small text-body-secondary mb-3">
              Genera un código seguro de 6 dígitos alfanuméricos de un solo uso para que un cajero autorice un evento crítico.
            </p>
            <CRow className="g-3">
              <CCol md={6}>
                <CFormLabel className="small fw-semibold text-body">Sucursal Destino:</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={formEmitir.id_sucursal}
                  onChange={(e) => setFormEmitir((prev) => ({ ...prev, id_sucursal: e.target.value }))}
                  required
                >
                  <option value="">Selecciona sucursal</option>
                  {sucursales.map((s) => (
                    <option key={s.id_sucursal} value={s.id_sucursal}>
                      {s.nombre}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={6}>
                <CFormLabel className="small fw-semibold text-body">Cajero / Empleado Destino:</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={formEmitir.id_empleado_destino}
                  onChange={(e) => setFormEmitir((prev) => ({ ...prev, id_empleado_destino: e.target.value }))}
                  required
                >
                  <option value="">Selecciona empleado</option>
                  {empleados.map((emp) => (
                    <option key={emp.id_empleado} value={emp.id_empleado}>
                      {emp.nombres} {emp.apellidos} ({emp.rol || 'EMPLEADO'})
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={12}>
                <CFormLabel className="small fw-semibold text-body">Acción Autorizada:</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={formEmitir.accion}
                  onChange={(e) => setFormEmitir((prev) => ({ ...prev, accion: e.target.value }))}
                >
                  {ACCIONES_CATALOGO.filter((a) => a.valor !== 'TODOS').map((a) => (
                    <option key={a.valor} value={a.valor}>
                      {a.etiqueta}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={12}>
                <CFormLabel className="small fw-semibold text-body">Justificación / Motivo Obligatorio:</CFormLabel>
                <CFormInput
                  size="sm"
                  placeholder="Ej. Anulación solicitada por error de digitación en monto..."
                  value={formEmitir.motivo}
                  onChange={(e) => setFormEmitir((prev) => ({ ...prev, motivo: e.target.value }))}
                  required
                />
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="ghost" onClick={() => setModalEmitirVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={loadingEmitir}>
              {loadingEmitir ? <CSpinner size="sm" /> : 'Generar y Notificar PIN'}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Modal Éxito Emisión PIN */}
      <CModal
        visible={modalPinVisible}
        onClose={() => setModalPinVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilCheckCircle} className="text-success" />
            Código PIN Generado Exitosamente
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center py-4">
          <div className="small text-body-secondary mb-2">
            Proporciona este código seguro al cajero autorizado:
          </div>
          <div className="display-4 fw-bold font-monospace text-primary tracking-wider my-3">
            {pinGenerado?.codigo}
          </div>
          <CButton
            color="outline-primary"
            size="sm"
            onClick={() => copiarPin(pinGenerado?.codigo)}
            className="d-inline-flex align-items-center gap-1 mb-2"
          >
            <CIcon icon={cilCopy} />
            {copiado ? '¡Copiado!' : 'Copiar PIN'}
          </CButton>
          <div className="small text-body-tertiary">
            Válido exclusivamente para la acción <strong>{pinGenerado?.accion}</strong> durante el turno de hoy.
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="primary" onClick={() => setModalPinVisible(false)}>
            Entendido
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal para Revocar PIN */}
      <CModal
        visible={!!pinParaRevocar}
        onClose={() => setPinParaRevocar(null)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle className="fs-6 d-flex align-items-center gap-2 text-danger">
            <CIcon icon={cilBan} />
            Revocar Código PIN de Autorización
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleConfirmarRevocacion}>
          <CModalBody>
            <p className="small text-body-secondary mb-3">
              ¿Estás seguro de revocar el código <strong>#{pinParaRevocar?.codigo}</strong> emitido para <strong>{pinParaRevocar?.destino_nombre}</strong>?
              Una vez revocado, no podrá ser utilizado en ventanilla.
            </p>
            <CFormLabel className="small fw-semibold text-body">Motivo de Revocación:</CFormLabel>
            <CFormInput
              size="sm"
              placeholder="Ej. Ya no es requerida la anulación..."
              value={motivoRevocar}
              onChange={(e) => setMotivoRevocar(e.target.value)}
              required
            />
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" variant="ghost" onClick={() => setPinParaRevocar(null)}>
              Cancelar
            </CButton>
            <CButton color="danger" type="submit" disabled={loadingRevocar}>
              {loadingRevocar ? <CSpinner size="sm" /> : 'Confirmar Revocación'}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </div>
  )
}
export default TabTrazabilidadPins

