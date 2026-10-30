import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormTextarea,
  CAlert,
  CBadge,
  CSpinner,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CInputGroup,
  CInputGroupText,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSearch,
  cilReload,
  cilPrint,
  cilBan,
  cilSwapVertical,
  cilPlus,
  cilLockLocked,
  cilCheckCircle,
  cilWarning,
  cilDescription,
} from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { facturacionService } from '../../services/facturacionService'
import { branchService } from '../../services/branchService'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../components/common/FilaExpandibleGenerica'
import CardGenerico from '../../components/common/CardGenerico'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import ModalImprimirComprobante from './ModalImprimirComprobante'
import {
  tienePermiso,
  getFechaActualLima,
  formatMoneyDivisa,
  aCentavosEnteros,
  deCentavosAMonto,
} from '../../utils/validaciones'

const obtenerFechaHaceDias = (dias = 30) => {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - dias)
  const year = fecha.getFullYear()
  const month = String(fecha.getMonth() + 1).padStart(2, '0')
  const day = String(fecha.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const HistorialFacturacion = () => {
  const navigate = useNavigate()
  const limaHoy = getFechaActualLima()
  const {
    token,
    rol,
    id_sucursal: sessionBranchId,
    nombre_sucursal: sessionBranchName,
    nombre_empresa: sessionCompanyName,
  } = useSession()

  const esAdminOSupervisor = tienePermiso(rol, ['ADMIN', 'SUPERVISOR'])

  // Catálogos y contexto
  const [sucursales, setSucursales] = useState([])
  const [contexto, setContexto] = useState(null)

  // Filtros de consulta
  const [sucursalFiltro, setSucursalFiltro] = useState(
    esAdminOSupervisor ? 0 : Number(sessionBranchId || 0)
  )
  const [idTipoFiltro, setIdTipoFiltro] = useState(0)
  const [serieFiltro, setSerieFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('')
  const [monedaFiltro, setMonedaFiltro] = useState('')
  const [fechaDesde, setFechaDesde] = useState(obtenerFechaHaceDias(30))
  const [fechaHasta, setFechaHasta] = useState(limaHoy)
  const [busqueda, setBusqueda] = useState('')

  // Datos y resumen
  const [comprobantes, setComprobantes] = useState([])
  const [resumen, setResumen] = useState({
    cantidad_total: 0,
    cantidad_emitidos: 0,
    cantidad_anulados: 0,
    pen_gravado: 0,
    pen_exonerado: 0,
    pen_inafecto: 0,
    pen_igv: 0,
    pen_total: 0,
    usd_gravado: 0,
    usd_exonerado: 0,
    usd_inafecto: 0,
    usd_igv: 0,
    usd_total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [alert, setAlert] = useState({ visible: false, color: 'info', message: '' })

  // Modal Impresión (80mm / A4 / WhatsApp)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [idComprobanteImprimir, setIdComprobanteImprimir] = useState(null)

  // Modal Nota de Crédito (07) / Débito (08)
  const [modalNotaVisible, setModalNotaVisible] = useState(false)
  const [compReferenciaNota, setCompReferenciaNota] = useState(null)
  const [seriesSucursalRef, setSeriesSucursalRef] = useState([])
  const [tiposComprobanteRef, setTiposComprobanteRef] = useState([])
  const [cargandoSeriesNota, setCargandoSeriesNota] = useState(false)
  const [codigoSunatNota, setCodigoSunatNota] = useState('07')
  const [idTipoNota, setIdTipoNota] = useState('')
  const [idNumeracionNota, setIdNumeracionNota] = useState('')
  const [correlativoManualNota, setCorrelativoManualNota] = useState('')
  const [motivoNota, setMotivoNota] = useState('')
  const [pinNota, setPinNota] = useState('')
  const [emitiendoNota, setEmitiendoNota] = useState(false)

  // Modal Anulación Directa de Ticket Interno (00)
  const [modalAnularTicketVisible, setModalAnularTicketVisible] = useState(false)
  const [ticketAAnular, setTicketAAnular] = useState(null)
  const [motivoAnularTicket, setMotivoAnularTicket] = useState('')
  const [pinAnularTicket, setPinAnularTicket] = useState('')
  const [anulandoTicket, setAnulandoTicket] = useState(false)

  const mostrarAlerta = (color, message) => {
    setAlert({ visible: true, color, message })
  }

  // Cargar sucursales y contexto base
  const cargarCatalogosBase = useCallback(async () => {
    if (!token) return
    try {
      const [ctxData, branchesData] = await Promise.all([
        facturacionService.obtenerContextoEmision(token, sessionBranchId || null),
        esAdminOSupervisor ? branchService.getBranches(token) : Promise.resolve([]),
      ])
      setContexto(ctxData)
      if (esAdminOSupervisor && Array.isArray(branchesData)) {
        setSucursales(branchesData.filter((b) => b.estado !== false))
      }
    } catch (err) {
      console.error('Error cargando catálogos de facturación:', err)
    }
  }, [token, sessionBranchId, esAdminOSupervisor])

  const cargarComprobantes = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const idSucursalEfectiva = esAdminOSupervisor
        ? sucursalFiltro > 0
          ? sucursalFiltro
          : null
        : Number(sessionBranchId || 0)

      const res = await facturacionService.listarComprobantes(token, {
        idSucursal: idSucursalEfectiva,
        idTipoComprobante: idTipoFiltro > 0 ? idTipoFiltro : null,
        estado: estadoFiltro || null,
        moneda: monedaFiltro || null,
        fechaDesde: fechaDesde || null,
        fechaHasta: fechaHasta || null,
        busqueda: busqueda || null,
      })

      setComprobantes(res.datos || [])
      if (res.resumen) {
        setResumen(res.resumen)
      }
    } catch (err) {
      mostrarAlerta('danger', err.message || 'Error al consultar el historial de comprobantes.')
    } finally {
      setLoading(false)
    }
  }, [
    token,
    esAdminOSupervisor,
    sucursalFiltro,
    sessionBranchId,
    idTipoFiltro,
    estadoFiltro,
    monedaFiltro,
    fechaDesde,
    fechaHasta,
    busqueda,
  ])

  useEffect(() => {
    cargarCatalogosBase()
  }, [cargarCatalogosBase])

  useEffect(() => {
    cargarComprobantes()
  }, [cargarComprobantes])

  // Filtrado adicional en cliente por serie si se especificó
  const comprobantesMostrados = useMemo(() => {
    if (!serieFiltro.trim()) return comprobantes
    const sf = serieFiltro.trim().toUpperCase()
    return comprobantes.filter((c) => String(c.serie || '').toUpperCase().includes(sf))
  }, [comprobantes, serieFiltro])

  const tiposComprobante = useMemo(() => {
    return Array.isArray(contexto?.tipos_comprobante) ? contexto.tipos_comprobante : []
  }, [contexto])

  // Apertura del Modal para emitir Nota de Crédito (07) / Débito (08)
  const abrirModalNotaCreditoDebito = async (row) => {
    setCompReferenciaNota(row)
    setCodigoSunatNota('07')
    setMotivoNota('')
    setPinNota('')
    setCorrelativoManualNota('')
    setModalNotaVisible(true)
    setCargandoSeriesNota(true)

    try {
      const ctxSucursal = await facturacionService.obtenerContextoEmision(
        token,
        row.id_sucursal || sessionBranchId
      )
      const tipos = Array.isArray(ctxSucursal?.tipos_comprobante)
        ? ctxSucursal.tipos_comprobante.filter(
            (t) => t.codigo_sunat === '07' || t.codigo_sunat === '08'
          )
        : []
      const series = Array.isArray(ctxSucursal?.series_activas)
        ? ctxSucursal.series_activas.filter(
            (s) => Number(s.id_sucursal) === Number(row.id_sucursal)
          )
        : []

      setTiposComprobanteRef(tipos)
      setSeriesSucursalRef(series)

      const tipoNC = tipos.find((t) => t.codigo_sunat === '07') || tipos[0]
      if (tipoNC) {
        setIdTipoNota(String(tipoNC.id_tipo_comprobante))
        setCodigoSunatNota(tipoNC.codigo_sunat)
        const primeraSerie = series.find(
          (s) => Number(s.id_tipo_comprobante) === Number(tipoNC.id_tipo_comprobante)
        )
        setIdNumeracionNota(primeraSerie ? String(primeraSerie.id_numeracion) : '')
      } else {
        setIdTipoNota('')
        setIdNumeracionNota('')
      }
    } catch (err) {
      mostrarAlerta(
        'danger',
        err.message || 'No se pudieron cargar las series para Nota de Crédito/Débito.'
      )
    } finally {
      setCargandoSeriesNota(false)
    }
  }

  // Cambiar entre Nota de Crédito (07) y Nota de Débito (08)
  const handleCambioTipoNota = (nuevoIdTipo) => {
    setIdTipoNota(nuevoIdTipo)
    setCorrelativoManualNota('')
    const tipoObj = tiposComprobanteRef.find(
      (t) => Number(t.id_tipo_comprobante) === Number(nuevoIdTipo)
    )
    if (tipoObj) {
      setCodigoSunatNota(tipoObj.codigo_sunat)
    }
    const primeraSerie = seriesSucursalRef.find(
      (s) => Number(s.id_tipo_comprobante) === Number(nuevoIdTipo)
    )
    setIdNumeracionNota(primeraSerie ? String(primeraSerie.id_numeracion) : '')
  }

  const seriesParaTipoNotaActual = useMemo(() => {
    if (!idTipoNota) return []
    return seriesSucursalRef.filter(
      (s) => Number(s.id_tipo_comprobante) === Number(idTipoNota)
    )
  }, [seriesSucursalRef, idTipoNota])

  const serieNotaSeleccionadaObj = useMemo(() => {
    return (
      seriesParaTipoNotaActual.find(
        (s) => Number(s.id_numeracion) === Number(idNumeracionNota)
      ) || null
    )
  }, [seriesParaTipoNotaActual, idNumeracionNota])

  const confirmarEmisionNota = async () => {
    if (!compReferenciaNota) return
    if (!idTipoNota || !idNumeracionNota) {
      mostrarAlerta(
        'warning',
        'Debe seleccionar un tipo de Nota y una serie activa configurada en la sucursal.'
      )
      return
    }
    if (motivoNota.trim().length < 5) {
      mostrarAlerta(
        'warning',
        'Debe ingresar un motivo detallado (mínimo 5 caracteres) para la Nota (RN-AUD-02).'
      )
      return
    }
    if (
      serieNotaSeleccionadaObj?.es_contingencia &&
      !/^[0-9]{1,8}$/.test(correlativoManualNota.trim())
    ) {
      mostrarAlerta(
        'warning',
        'La serie seleccionada es de contingencia: ingrese el correlativo físico (1 a 8 dígitos) (RN-FAC-18).'
      )
      return
    }
    if (!esAdminOSupervisor && !pinNota.trim()) {
      mostrarAlerta(
        'warning',
        'Como operador de ventanilla debe ingresar el PIN de autorización de un Supervisor (RN-FAC-21).'
      )
      return
    }

    setEmitiendoNota(true)
    try {
      const res = await facturacionService.emitirNotaCreditoDebito(token, {
        idComprobanteReferencia: compReferenciaNota.id_comprobante,
        idTipoComprobante: Number(idTipoNota),
        idNumeracion: Number(idNumeracionNota),
        motivo: motivoNota.trim(),
        codigoPin: !esAdminOSupervisor ? pinNota.trim() : null,
        correlativoManual: serieNotaSeleccionadaObj?.es_contingencia
          ? correlativoManualNota.trim()
          : null,
      })

      setModalNotaVisible(false)
      setCompReferenciaNota(null)
      mostrarAlerta(
        'success',
        res?.mensaje || `Nota ${res?.numero_completo || ''} emitida correctamente.`
      )
      await cargarComprobantes()

      if (res?.id_comprobante) {
        setIdComprobanteImprimir(res.id_comprobante)
        setModalImprimirVisible(true)
      }
    } catch (err) {
      mostrarAlerta('danger', err.message || 'Error al emitir la Nota de Crédito/Débito.')
    } finally {
      setEmitiendoNota(false)
    }
  }

  // Apertura del Modal para Anular Ticket Interno (00) del mismo día
  const abrirModalAnularTicket = (row) => {
    setTicketAAnular(row)
    setMotivoAnularTicket('')
    setPinAnularTicket('')
    setModalAnularTicketVisible(true)
  }

  const confirmarAnulacionTicket = async () => {
    if (!ticketAAnular) return
    if (motivoAnularTicket.trim().length < 5) {
      mostrarAlerta(
        'warning',
        'Debe ingresar un motivo de anulación válido (mínimo 5 caracteres) (RN-AUD-02).'
      )
      return
    }
    if (!esAdminOSupervisor && !pinAnularTicket.trim()) {
      mostrarAlerta(
        'warning',
        'Como operador de ventanilla debe ingresar el PIN de autorización de un Supervisor (RN-FAC-21).'
      )
      return
    }

    setAnulandoTicket(true)
    try {
      const res = await facturacionService.anularComprobanteInterno(token, {
        idComprobante: ticketAAnular.id_comprobante,
        motivo: motivoAnularTicket.trim(),
        codigoPin: !esAdminOSupervisor ? pinAnularTicket.trim() : null,
      })

      setModalAnularTicketVisible(false)
      setTicketAAnular(null)
      mostrarAlerta('success', res?.mensaje || 'Ticket interno anulado correctamente.')
      await cargarComprobantes()
    } catch (err) {
      mostrarAlerta('danger', err.message || 'Error al anular el ticket interno.')
    } finally {
      setAnulandoTicket(false)
    }
  }

  const getBadgeColorCodigoSunat = (codigo) => {
    switch (codigo) {
      case '01':
        return 'primary'
      case '03':
        return 'info'
      case '07':
        return 'warning'
      case '08':
        return 'dark'
      default:
        return 'secondary'
    }
  }

  const getBadgeColorEstadoSunat = (estadoSunat) => {
    switch (estadoSunat) {
      case 'ACEPTADO':
        return 'success'
      case 'OBSERVADO':
        return 'warning'
      case 'RECHAZADO':
      case 'ANULADO':
        return 'danger'
      case 'NO_APLICA':
        return 'secondary'
      default:
        return 'info'
    }
  }

  const accionesFila = [
    {
      id: 'imprimir',
      icono: cilPrint,
      color: 'secondary',
      title: 'Ver / Imprimir (80mm o A4) / Enviar WhatsApp',
      onClick: (row) => {
        setIdComprobanteImprimir(row.id_comprobante)
        setModalImprimirVisible(true)
      },
    },
    {
      id: 'emitir_nota',
      icono: cilSwapVertical,
      color: 'warning',
      title: 'Emitir Nota de Crédito (Anular) / Nota de Débito',
      disabled: (row) =>
        row.estado !== 'EMITIDO' ||
        (row.codigo_sunat !== '01' && row.codigo_sunat !== '03'),
      onClick: (row) => {
        if (
          row.estado !== 'EMITIDO' ||
          (row.codigo_sunat !== '01' && row.codigo_sunat !== '03')
        ) {
          return
        }
        abrirModalNotaCreditoDebito(row)
      },
    },
    {
      id: 'anular_ticket',
      icono: cilBan,
      color: 'danger',
      title: 'Anular Ticket Interno (solo el mismo día de emisión)',
      disabled: (row) =>
        row.estado !== 'EMITIDO' ||
        row.codigo_sunat !== '00' ||
        String(row.fecha_emision) !== limaHoy,
      onClick: (row) => {
        if (
          row.estado !== 'EMITIDO' ||
          row.codigo_sunat !== '00' ||
          String(row.fecha_emision) !== limaHoy
        ) {
          return
        }
        abrirModalAnularTicket(row)
      },
    },
  ]

  const columns = [
    {
      name: 'Fecha / Hora',
      selector: (row) => row.fecha_emision,
      sortable: true,
      width: '120px',
      cell: (row) => (
        <div className="py-1">
          <div className="fw-semibold">{row.fecha_emision}</div>
          <div className="small text-medium-emphasis">{row.hora_emision || '-'}</div>
        </div>
      ),
    },
    {
      name: 'Comprobante',
      selector: (row) => row.numero_completo,
      sortable: true,
      minWidth: '170px',
      cell: (row) => (
        <div className="py-1">
          <div className="d-flex align-items-center gap-1 flex-wrap">
            <CBadge color={getBadgeColorCodigoSunat(row.codigo_sunat)}>
              {row.codigo_sunat}
            </CBadge>
            <strong className="text-nowrap">{row.numero_completo}</strong>
          </div>
          <div className="small text-medium-emphasis">{row.tipo_comprobante_nombre}</div>
          {row.comprobante_referencia_numero && (
            <div className="small text-warning fw-semibold">
              Ref: {row.comprobante_referencia_numero}
            </div>
          )}
        </div>
      ),
    },
    {
      name: 'Remesa / Sede',
      selector: (row) => row.codigo_remesa,
      sortable: true,
      minWidth: '145px',
      cell: (row) => (
        <div className="py-1">
          <div className="fw-semibold">{row.codigo_remesa || '-'}</div>
          <div className="small text-medium-emphasis">{row.sucursal_nombre || '-'}</div>
        </div>
      ),
    },
    {
      name: 'Cliente Receptor',
      selector: (row) => row.cliente_denominacion,
      sortable: true,
      minWidth: '210px',
      wrap: true,
      cell: (row) => (
        <div className="py-1">
          <div className="fw-semibold">{row.cliente_denominacion}</div>
          <div className="small text-medium-emphasis">
            {row.cliente_tipo_documento}: {row.cliente_numero_documento}
          </div>
        </div>
      ),
    },
    {
      name: 'Importes',
      selector: (row) => Number(row.monto_total || 0),
      sortable: true,
      right: true,
      minWidth: '155px',
      cell: (row) => {
        const base = deCentavosAMonto(
          aCentavosEnteros(row.monto_gravado) +
            aCentavosEnteros(row.monto_exonerado) +
            aCentavosEnteros(row.monto_inafecto)
        )
        return (
          <div className="text-end text-nowrap py-1">
            <div className="small text-medium-emphasis">
              Base: {formatMoneyDivisa(base, row.moneda)}
            </div>
            <div className="small text-medium-emphasis">
              IGV: {formatMoneyDivisa(row.total_igv, row.moneda)}
            </div>
            <div className="fw-bold text-primary">
              Total: {formatMoneyDivisa(row.monto_total, row.moneda)}
            </div>
          </div>
        )
      },
    },
    {
      name: 'Estado / SUNAT',
      selector: (row) => row.estado,
      sortable: true,
      width: '135px',
      cell: (row) => (
        <div className="d-flex flex-column align-items-start gap-1 py-1">
          <CBadge color={row.estado === 'EMITIDO' ? 'success' : 'danger'}>
            {row.estado}
          </CBadge>
          <CBadge color={getBadgeColorEstadoSunat(row.estado_sunat)} shape="rounded-pill">
            {row.estado_sunat || 'PENDIENTE'}
          </CBadge>
        </div>
      ),
    },
  ]

  const ExpandedComponent = ({ data }) => (
    <FilaExpandibleGenerica>
      <CRow className="g-3">
        <CCol md={4}>
          <p className="mb-1">
            <strong>ID Comprobante:</strong> #{data.id_comprobante}
          </p>
          <p className="mb-1">
            <strong>Forma de Pago:</strong> {data.forma_pago || 'CONTADO'}
          </p>
          <p className="mb-1">
            <strong>Moneda / T.C.:</strong> {data.moneda}{' '}
            {data.moneda === 'USD' && Number(data.tipo_cambio || 0) > 0
              ? `(T.C. ${Number(data.tipo_cambio).toFixed(4)})`
              : ''}
          </p>
          <p className="mb-0">
            <strong>Tasa IGV:</strong> {Number(data.porcentaje_igv ?? 18).toFixed(2)}%
          </p>
        </CCol>
        <CCol md={4}>
          <p className="mb-1">
            <strong>Op. Gravada:</strong> {formatMoneyDivisa(data.monto_gravado, data.moneda)}
          </p>
          <p className="mb-1">
            <strong>Op. Exonerada:</strong> {formatMoneyDivisa(data.monto_exonerado, data.moneda)}
          </p>
          <p className="mb-1">
            <strong>Op. Inafecta:</strong> {formatMoneyDivisa(data.monto_inafecto, data.moneda)}
          </p>
          <p className="mb-0">
            <strong>Dirección Cliente:</strong> {data.cliente_direccion || 'No registrada'}
          </p>
        </CCol>
        <CCol md={4}>
          <p className="mb-1">
            <strong>Emitido Por:</strong> {data.emitido_por_nombre || '-'}
          </p>
          <p className="mb-1">
            <strong>Caja Vinculada:</strong> {data.id_caja ? `Turno #${data.id_caja}` : 'Sin caja (Supervisor/Admin)'}
          </p>
          {data.motivo_anulacion && (
            <>
              <p className="mb-1 text-danger">
                <strong>Motivo Anulación / Nota:</strong> {data.motivo_anulacion}
              </p>
              {data.anulado_por_nombre && (
                <p className="mb-0 small text-medium-emphasis">
                  <strong>Anulado Por:</strong> {data.anulado_por_nombre}{' '}
                  {data.fecha_anulacion
                    ? `(${new Date(data.fecha_anulacion).toLocaleString()})`
                    : ''}
                </p>
              )}
            </>
          )}
        </CCol>
      </CRow>
    </FilaExpandibleGenerica>
  )

  const penExonInaf = deCentavosAMonto(
    aCentavosEnteros(resumen.pen_exonerado) + aCentavosEnteros(resumen.pen_inafecto)
  )
  const usdExonInaf = deCentavosAMonto(
    aCentavosEnteros(resumen.usd_exonerado) + aCentavosEnteros(resumen.usd_inafecto)
  )

  return (
    <>
      {alert.visible && (
        <AutoDismissAlert
          color={alert.color}
          message={alert.message}
          onClose={() => setAlert({ ...alert, visible: false })}
        />
      )}

      {/* Encabezado y Acciones Rápidas */}
      <CCard className="mb-3 shadow-sm border-0">
        <CCardBody className="py-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h5 className="mb-1 fw-bold d-flex align-items-center gap-2">
              <CIcon icon={cilDescription} className="text-primary" />
              <span>Historial de Facturación y Notas de Crédito/Débito</span>
            </h5>
            <div className="small text-medium-emphasis">
              Empresa: <strong>{sessionCompanyName || '-'}</strong> | Alcance:{' '}
              <strong>
                {esAdminOSupervisor
                  ? 'Todas las sucursales de la empresa'
                  : `Sucursal activa (${sessionBranchName || `#${sessionBranchId}`})`}
              </strong>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <CButton
              color="primary"
              size="sm"
              className="d-flex align-items-center gap-1 fw-semibold"
              onClick={() => navigate('/facturacion/emitir')}
            >
              <CIcon icon={cilPlus} size="sm" />
              <span>Emitir Comprobante</span>
            </CButton>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={cargarComprobantes}
              disabled={loading}
            >
              <CIcon icon={cilReload} className="me-1" />
              Actualizar
            </CButton>
          </div>
        </CCardBody>
      </CCard>

      {/* Tarjetas de Resumen Monetario por Divisa (PEN y USD) */}
      <CRow className="g-3 mb-3">
        <CCol md={4}>
          <CardGenerico className="h-100 p-3 border-start border-4 border-primary shadow-sm">
            <div className="small text-medium-emphasis fw-semibold text-uppercase mb-1">
              Comprobantes en el Periodo
            </div>
            <div className="d-flex justify-content-between align-items-baseline">
              <h4 className="mb-0 fw-bold">{resumen.cantidad_total}</h4>
              <div className="d-flex gap-2">
                <CBadge color="success">Vigentes: {resumen.cantidad_emitidos}</CBadge>
                <CBadge color="danger">Anulados: {resumen.cantidad_anulados}</CBadge>
              </div>
            </div>
            <div className="small text-medium-emphasis mt-2">
              Incluye Facturas, Boletas, Notas y Tickets Internos
            </div>
          </CardGenerico>
        </CCol>

        <CCol md={4}>
          <CardGenerico className="h-100 p-3 border-start border-4 border-success shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small text-medium-emphasis fw-semibold text-uppercase">
                Total Vigente Soles (PEN)
              </span>
              <CBadge color="success">PEN</CBadge>
            </div>
            <h4 className="mb-1 fw-bold text-success">
              {formatMoneyDivisa(resumen.pen_total, 'PEN')}
            </h4>
            <div className="d-flex justify-content-between small text-medium-emphasis">
              <span>Grav.: {formatMoneyDivisa(resumen.pen_gravado, 'PEN')}</span>
              <span>Exon/Inaf.: {formatMoneyDivisa(penExonInaf, 'PEN')}</span>
              <span>IGV: {formatMoneyDivisa(resumen.pen_igv, 'PEN')}</span>
            </div>
          </CardGenerico>
        </CCol>

        <CCol md={4}>
          <CardGenerico className="h-100 p-3 border-start border-4 border-info shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="small text-medium-emphasis fw-semibold text-uppercase">
                Total Vigente Dólares (USD)
              </span>
              <CBadge color="info">USD</CBadge>
            </div>
            <h4 className="mb-1 fw-bold text-info">
              {formatMoneyDivisa(resumen.usd_total, 'USD')}
            </h4>
            <div className="d-flex justify-content-between small text-medium-emphasis">
              <span>Grav.: {formatMoneyDivisa(resumen.usd_gravado, 'USD')}</span>
              <span>Exon/Inaf.: {formatMoneyDivisa(usdExonInaf, 'USD')}</span>
              <span>IGV: {formatMoneyDivisa(resumen.usd_igv, 'USD')}</span>
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Filtros y Tabla Principal */}
      <CCard className="shadow-sm border-0">
        <CCardHeader className="py-3">
          <CRow className="g-2 align-items-end">
            {esAdminOSupervisor && (
              <CCol xs={12} sm={6} md={2}>
                <CFormLabel className="small mb-1 fw-semibold">Sucursal</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={sucursalFiltro}
                  onChange={(e) => setSucursalFiltro(Number(e.target.value))}
                >
                  <option value={0}>Todas</option>
                  {sucursales.map((s) => (
                    <option key={s.id_sucursal} value={s.id_sucursal}>
                      {s.nombre}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>
            )}

            <CCol xs={12} sm={6} md={2}>
              <CFormLabel className="small mb-1 fw-semibold">Tipo CPE</CFormLabel>
              <CFormSelect
                size="sm"
                value={idTipoFiltro}
                onChange={(e) => setIdTipoFiltro(Number(e.target.value))}
              >
                <option value={0}>Todos</option>
                {tiposComprobante.map((t) => (
                  <option key={t.id_tipo_comprobante} value={t.id_tipo_comprobante}>
                    [{t.codigo_sunat}] {t.nombre}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol xs={6} sm={4} md={1}>
              <CFormLabel className="small mb-1 fw-semibold">Serie</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="B001..."
                value={serieFiltro}
                onChange={(e) => setSerieFiltro(e.target.value)}
              />
            </CCol>

            <CCol xs={6} sm={4} md={1}>
              <CFormLabel className="small mb-1 fw-semibold">Moneda</CFormLabel>
              <CFormSelect
                size="sm"
                value={monedaFiltro}
                onChange={(e) => setMonedaFiltro(e.target.value)}
              >
                <option value="">Todas</option>
                <option value="PEN">PEN</option>
                <option value="USD">USD</option>
              </CFormSelect>
            </CCol>

            <CCol xs={6} sm={4} md={2}>
              <CFormLabel className="small mb-1 fw-semibold">Estado</CFormLabel>
              <CFormSelect
                size="sm"
                value={estadoFiltro}
                onChange={(e) => setEstadoFiltro(e.target.value)}
              >
                <option value="">Todos</option>
                <option value="EMITIDO">EMITIDO</option>
                <option value="ANULADO">ANULADO</option>
              </CFormSelect>
            </CCol>

            <CCol xs={6} sm={6} md={2}>
              <CFormLabel className="small mb-1 fw-semibold">Desde</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={fechaDesde}
                max={fechaHasta || limaHoy}
                onChange={(e) => setFechaDesde(e.target.value)}
              />
            </CCol>

            <CCol xs={6} sm={6} md={2}>
              <CFormLabel className="small mb-1 fw-semibold">Hasta</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={fechaHasta}
                max={limaHoy}
                onChange={(e) => setFechaHasta(e.target.value)}
              />
            </CCol>

            <CCol xs={12} md={esAdminOSupervisor ? 12 : 2}>
              <CInputGroup size="sm">
                <CInputGroupText>
                  <CIcon icon={cilSearch} />
                </CInputGroupText>
                <CFormInput
                  placeholder="Buscar por serie-correlativo, código de remesa, RUC/DNI o razón social..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </CInputGroup>
            </CCol>
          </CRow>
        </CCardHeader>

        <CCardBody>
          <DataTableGenerico
            columns={columns}
            data={comprobantesMostrados}
            cargando={loading}
            buscador={true}
            exportar={true}
            nombreExportacion="historial_comprobantes"
            mostrarNumeracion={true}
            accionesFila={accionesFila}
            maxColumnasAcciones={3}
            paginationPerPage={15}
            expandableRows
            expandableRowsComponent={ExpandedComponent}
            noDataText="No se encontraron comprobantes con los filtros seleccionados."
          />
        </CCardBody>
      </CCard>

      {/* Modal Emitir Nota de Crédito (07) / Nota de Débito (08) (RN-FAC-19 a RN-FAC-21) */}
      <CModal
        visible={modalNotaVisible}
        onClose={() => !emitiendoNota && setModalNotaVisible(false)}
        backdrop="static"
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle className="d-flex align-items-center gap-2">
            <CIcon icon={cilSwapVertical} className="text-warning" />
            <span>Emitir Nota de Crédito / Débito</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {compReferenciaNota && (
            <>
              <CardGenerico className="p-3 mb-3 border">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <div className="small text-medium-emphasis">Comprobante Afectado:</div>
                    <div className="fw-bold">
                      {compReferenciaNota.tipo_comprobante_nombre} —{' '}
                      <span className="text-primary">{compReferenciaNota.numero_completo}</span>
                    </div>
                    <div className="small text-medium-emphasis">
                      Cliente: {compReferenciaNota.cliente_denominacion} (
                      {compReferenciaNota.cliente_tipo_documento}:{' '}
                      {compReferenciaNota.cliente_numero_documento})
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="small text-medium-emphasis">Importe Total:</div>
                    <div className="fs-5 fw-bold text-primary">
                      {formatMoneyDivisa(
                        compReferenciaNota.monto_total,
                        compReferenciaNota.moneda
                      )}
                    </div>
                    <div className="small text-medium-emphasis">
                      Sucursal: {compReferenciaNota.sucursal_nombre}
                    </div>
                  </div>
                </div>
              </CardGenerico>

              {codigoSunatNota === '07' && (
                <CAlert color="warning" className="small py-2">
                  <CIcon icon={cilWarning} className="me-1" />
                  <strong>Efecto de la Nota de Crédito (07):</strong> Anulará contablemente el
                  comprobante <strong>{compReferenciaNota.numero_completo}</strong> y dejará
                  libre la remesa <strong>{compReferenciaNota.codigo_remesa}</strong> para que
                  pueda emitirse un nuevo comprobante si corresponde (`RN-FAC-06`, `RN-FAC-19`).
                </CAlert>
              )}

              {cargandoSeriesNota ? (
                <div className="text-center py-4">
                  <CSpinner color="primary" size="sm" />
                  <span className="ms-2 small">
                    Cargando tipos y series de Notas para la sucursal...
                  </span>
                </div>
              ) : tiposComprobanteRef.length === 0 ? (
                <CAlert color="danger" className="small">
                  No existen tipos de comprobante con código SUNAT <strong>07</strong> (Nota de
                  Crédito) o <strong>08</strong> (Nota de Débito) activos en el catálogo de esta
                  empresa. Un Administrador debe habilitarlos en{' '}
                  <strong>Administración &gt; Comprobantes</strong>.
                </CAlert>
              ) : (
                <CRow className="g-3">
                  <CCol md={6}>
                    <CFormLabel className="small fw-semibold">Tipo de Nota *</CFormLabel>
                    <CFormSelect
                      value={idTipoNota}
                      onChange={(e) => handleCambioTipoNota(e.target.value)}
                      disabled={emitiendoNota}
                    >
                      {tiposComprobanteRef.map((t) => (
                        <option key={t.id_tipo_comprobante} value={t.id_tipo_comprobante}>
                          [{t.codigo_sunat}] {t.nombre}
                        </option>
                      ))}
                    </CFormSelect>
                  </CCol>

                  <CCol md={6}>
                    <CFormLabel className="small fw-semibold">
                      Serie Activa ({compReferenciaNota.sucursal_nombre}) *
                    </CFormLabel>
                    <CFormSelect
                      value={idNumeracionNota}
                      onChange={(e) => setIdNumeracionNota(e.target.value)}
                      disabled={emitiendoNota || seriesParaTipoNotaActual.length === 0}
                    >
                      {seriesParaTipoNotaActual.length === 0 ? (
                        <option value="">Sin series activas para este tipo en la sede</option>
                      ) : (
                        seriesParaTipoNotaActual.map((s) => (
                          <option key={s.id_numeracion} value={s.id_numeracion}>
                            Serie {s.serie}{' '}
                            {s.es_contingencia
                              ? '(Contingencia Manual)'
                              : `(Sig: ${s.siguiente_correlativo})`}
                          </option>
                        ))
                      )}
                    </CFormSelect>
                  </CCol>

                  {serieNotaSeleccionadaObj?.es_contingencia && (
                    <CCol md={6}>
                      <CFormLabel className="small fw-semibold text-warning">
                        Correlativo Físico Manual (Contingencia) *
                      </CFormLabel>
                      <CFormInput
                        placeholder="Ej: 00000015"
                        maxLength={8}
                        value={correlativoManualNota}
                        onChange={(e) =>
                          setCorrelativoManualNota(e.target.value.replace(/\D/g, ''))
                        }
                        disabled={emitiendoNota}
                      />
                    </CCol>
                  )}

                  {!esAdminOSupervisor && (
                    <CCol md={serieNotaSeleccionadaObj?.es_contingencia ? 6 : 12}>
                      <CFormLabel className="small fw-semibold text-danger">
                        <CIcon icon={cilLockLocked} size="sm" className="me-1" />
                        PIN de Autorización de Supervisor (`ANULACION_COMPROBANTE`) *
                      </CFormLabel>
                      <CFormInput
                        placeholder="Ingrese el código PIN de 6 caracteres..."
                        maxLength={10}
                        value={pinNota}
                        onChange={(e) => setPinNota(e.target.value.toUpperCase())}
                        disabled={emitiendoNota}
                      />
                    </CCol>
                  )}

                  <CCol xs={12}>
                    <CFormTextarea
                      label="Motivo de emisión de la Nota (Obligatorio, mín. 5 caracteres) *"
                      rows={3}
                      placeholder="Describa el motivo de la anulación o ajuste..."
                      value={motivoNota}
                      onChange={(e) => setMotivoNota(e.target.value)}
                      disabled={emitiendoNota}
                    />
                  </CCol>
                </CRow>
              )}
            </>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="outline"
            onClick={() => setModalNotaVisible(false)}
            disabled={emitiendoNota}
          >
            Cancelar
          </CButton>
          <CButton
            color="warning"
            className="fw-semibold"
            onClick={confirmarEmisionNota}
            disabled={
              emitiendoNota ||
              cargandoSeriesNota ||
              !idTipoNota ||
              !idNumeracionNota ||
              motivoNota.trim().length < 5
            }
          >
            {emitiendoNota ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Emitiendo...
              </>
            ) : (
              <>
                <CIcon icon={cilCheckCircle} className="me-1" />
                Confirmar y Emitir Nota
              </>
            )}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal Anular Ticket Interno (00) del mismo día (RN-FAC-19 a RN-FAC-21) */}
      <CModal
        visible={modalAnularTicketVisible}
        onClose={() => !anulandoTicket && setModalAnularTicketVisible(false)}
        backdrop="static"
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle className="d-flex align-items-center gap-2 text-danger">
            <CIcon icon={cilBan} />
            <span>Anular Ticket Interno</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {ticketAAnular && (
            <>
              <p className="mb-2">
                ¿Está seguro de anular el Ticket Interno{' '}
                <strong>{ticketAAnular.numero_completo}</strong> por{' '}
                <strong>
                  {formatMoneyDivisa(ticketAAnular.monto_total, ticketAAnular.moneda)}
                </strong>
                ?
              </p>
              <CAlert color="info" className="small py-2">
                La anulación directa de un Ticket Interno solo está permitida el mismo día de su
                emisión (`RN-FAC-20`) y no anula la remesa asociada (`RN-FAC-22`).
              </CAlert>

              {!esAdminOSupervisor && (
                <div className="mb-3">
                  <CFormLabel className="small fw-semibold text-danger">
                    <CIcon icon={cilLockLocked} size="sm" className="me-1" />
                    PIN de Autorización de Supervisor (`ANULACION_COMPROBANTE`) *
                  </CFormLabel>
                  <CFormInput
                    placeholder="Ingrese el código PIN..."
                    maxLength={10}
                    value={pinAnularTicket}
                    onChange={(e) => setPinAnularTicket(e.target.value.toUpperCase())}
                    disabled={anulandoTicket}
                  />
                </div>
              )}

              <CFormTextarea
                label="Motivo de anulación (Obligatorio, mín. 5 caracteres) *"
                rows={3}
                placeholder="Indique el motivo por el cual anula este ticket interno..."
                value={motivoAnularTicket}
                onChange={(e) => setMotivoAnularTicket(e.target.value)}
                disabled={anulandoTicket}
              />
            </>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="outline"
            onClick={() => setModalAnularTicketVisible(false)}
            disabled={anulandoTicket}
          >
            Cancelar
          </CButton>
          <CButton
            color="danger"
            onClick={confirmarAnulacionTicket}
            disabled={anulandoTicket || motivoAnularTicket.trim().length < 5}
          >
            {anulandoTicket ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Anulando...
              </>
            ) : (
              'Confirmar Anulación'
            )}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal Imprimir Comprobante (Ticket 80mm / PDF A4 / WhatsApp) */}
      {modalImprimirVisible && (
        <ModalImprimirComprobante
          visible={modalImprimirVisible}
          idComprobante={idComprobanteImprimir}
          onClose={() => {
            setModalImprimirVisible(false)
            setIdComprobanteImprimir(null)
          }}
        />
      )}
    </>
  )
}

export default HistorialFacturacion

