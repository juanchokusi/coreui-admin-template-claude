import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CButtonGroup,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSearch,
  cilReload,
  cilPrint,
  cilCloudDownload,
  cilSpreadsheet,
  cilHistory,
  cilPlus,
} from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import { facturacionService } from '../../services/facturacionService'
import { branchService } from '../../services/branchService'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../components/common/FilaExpandibleGenerica'
import CardGenerico from '../../components/common/CardGenerico'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import ModalImprimirComprobante from '../facturacion/ModalImprimirComprobante'
import {
  tienePermiso,
  getFechaActualLima,
  formatMoneyDivisa,
  aCentavosEnteros,
  deCentavosAMonto,
} from '../../utils/validaciones'

const formatearFechaISO = (dateObj) => {
  const year = dateObj.getFullYear()
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const obtenerRangoMesActual = () => {
  const ahora = new Date()
  const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), 1)
  return {
    desde: formatearFechaISO(inicio),
    hasta: getFechaActualLima(),
  }
}

const obtenerRangoMesAnterior = () => {
  const ahora = new Date()
  const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1)
  const fin = new Date(ahora.getFullYear(), ahora.getMonth(), 0)
  return {
    desde: formatearFechaISO(inicio),
    hasta: formatearFechaISO(fin),
  }
}

const obtenerRangoUltimosDias = (dias = 30) => {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - dias)
  return {
    desde: formatearFechaISO(fecha),
    hasta: getFechaActualLima(),
  }
}

const ReporteFacturacion = () => {
  const navigate = useNavigate()
  const limaHoy = getFechaActualLima()
  const rangoInicialMes = obtenerRangoMesActual()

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
  const [periodoRapido, setPeriodoRapido] = useState('MES_ACTUAL')
  const [sucursalFiltro, setSucursalFiltro] = useState(
    esAdminOSupervisor ? 0 : Number(sessionBranchId || 0)
  )
  const [alcanceTributario, setAlcanceTributario] = useState('TODOS') // 'TODOS' | 'SOLO_FISCALES' | 'SOLO_INTERNOS'
  const [idTipoFiltro, setIdTipoFiltro] = useState(0)
  const [serieFiltro, setSerieFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('')
  const [monedaFiltro, setMonedaFiltro] = useState('')
  const [fechaDesde, setFechaDesde] = useState(rangoInicialMes.desde)
  const [fechaHasta, setFechaHasta] = useState(rangoInicialMes.hasta)
  const [busqueda, setBusqueda] = useState('')

  // Datos
  const [comprobantes, setComprobantes] = useState([])
  const [loading, setLoading] = useState(true)
  const [alert, setAlert] = useState({ visible: false, color: 'info', message: '' })

  // Modal de Impresión (80mm / A4 / WhatsApp)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [idComprobanteImprimir, setIdComprobanteImprimir] = useState(null)

  const mostrarAlerta = useCallback((color, message) => {
    setAlert({ visible: true, color, message })
  }, [])

  // Cargar sucursales para ADMIN/SUPERVISOR
  useEffect(() => {
    const cargarSucursales = async () => {
      if (!token || !esAdminOSupervisor) return
      const res = await branchService.listarSucursales(token)
      if (res.exito) {
        setSucursales((res.datos || []).filter((s) => s.estado))
      }
    }
    cargarSucursales()
  }, [token, esAdminOSupervisor])

  // Cargar catálogo de tipos y series para los selectores
  useEffect(() => {
    const cargarCatalogos = async () => {
      if (!token) return
      const idSucursalCtx =
        sucursalFiltro && Number(sucursalFiltro) > 0
          ? Number(sucursalFiltro)
          : Number(sessionBranchId || 0) || null
      const res = await facturacionService.obtenerContextoEmision(token, idSucursalCtx)
      if (res.exito && res.datos) {
        setContexto(res.datos)
      }
    }
    cargarCatalogos()
  }, [token, sucursalFiltro, sessionBranchId])

  const consultarRegistroVentas = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await facturacionService.listarComprobantes(token, {
        idSucursal: sucursalFiltro && Number(sucursalFiltro) > 0 ? Number(sucursalFiltro) : null,
        idTipoComprobante: idTipoFiltro && Number(idTipoFiltro) > 0 ? Number(idTipoFiltro) : null,
        serie: serieFiltro || null,
        estado: estadoFiltro || null,
        moneda: monedaFiltro || null,
        fechaDesde: fechaDesde || null,
        fechaHasta: fechaHasta || null,
        busqueda: busqueda.trim() || null,
      })

      if (res.exito) {
        setComprobantes(res.datos || [])
      } else {
        mostrarAlerta('danger', res.mensaje || 'No se pudo cargar el Registro de Ventas.')
      }
    } catch (error) {
      mostrarAlerta('danger', error.message || 'Error al consultar el Registro de Ventas.')
    } finally {
      setLoading(false)
    }
  }, [
    token,
    sucursalFiltro,
    idTipoFiltro,
    serieFiltro,
    estadoFiltro,
    monedaFiltro,
    fechaDesde,
    fechaHasta,
    busqueda,
    mostrarAlerta,
  ])

  useEffect(() => {
    consultarRegistroVentas()
  }, [consultarRegistroVentas])

  // Aplicar filtro de alcance tributario ('TODOS' | 'SOLO_FISCALES' | 'SOLO_INTERNOS')
  const registrosFiltrados = useMemo(() => {
    return (comprobantes || []).filter((item) => {
      if (alcanceTributario === 'SOLO_FISCALES') {
        return item.codigo_sunat !== '00'
      }
      if (alcanceTributario === 'SOLO_INTERNOS') {
        return item.codigo_sunat === '00'
      }
      return true
    })
  }, [comprobantes, alcanceTributario])

  // Cálculo contable neto en centavos enteros (RN-FIN-01, RN-FAC-26)
  // Nota de Crédito ('07') resta (-1); Factura ('01'), Boleta ('03'), Nota de Débito ('08') y Ticket ('00') suman (+1)
  // Los comprobantes ANULADOS no suman ni restan en los totales contables vigentes.
  const totalesContables = useMemo(() => {
    const acc = {
      totalRegistros: registrosFiltrados.length,
      vigentesCount: 0,
      notasCreditoCount: 0,
      anuladosCount: 0,
      // PEN en centavos enteros
      penGravadoCents: 0,
      penExoneradoCents: 0,
      penInafectoCents: 0,
      penIgvCents: 0,
      penNetoCents: 0,
      penBrutoPositivoCents: 0,
      penNotasCreditoCents: 0,
      penCount: 0,
      // USD en centavos enteros
      usdGravadoCents: 0,
      usdExoneradoCents: 0,
      usdInafectoCents: 0,
      usdIgvCents: 0,
      usdNetoCents: 0,
      usdBrutoPositivoCents: 0,
      usdNotasCreditoCents: 0,
      usdCount: 0,
    }

    registrosFiltrados.forEach((row) => {
      if (row.estado === 'ANULADO') {
        acc.anuladosCount += 1
        return
      }

      acc.vigentesCount += 1
      const esNotaCredito = row.codigo_sunat === '07'
      if (esNotaCredito) {
        acc.notasCreditoCount += 1
      }

      const signo = esNotaCredito ? -1 : 1
      const gravadoCents = aCentavosEnteros(row.monto_gravado) * signo
      const exoneradoCents = aCentavosEnteros(row.monto_exonerado) * signo
      const inafectoCents = aCentavosEnteros(row.monto_inafecto) * signo
      const igvCents = aCentavosEnteros(row.total_igv) * signo
      const totalCents = aCentavosEnteros(row.monto_total) * signo
      const absTotalCents = aCentavosEnteros(row.monto_total)

      if (row.moneda === 'USD') {
        acc.usdCount += 1
        acc.usdGravadoCents += gravadoCents
        acc.usdExoneradoCents += exoneradoCents
        acc.usdInafectoCents += inafectoCents
        acc.usdIgvCents += igvCents
        acc.usdNetoCents += totalCents
        if (esNotaCredito) {
          acc.usdNotasCreditoCents += absTotalCents
        } else {
          acc.usdBrutoPositivoCents += absTotalCents
        }
      } else {
        acc.penCount += 1
        acc.penGravadoCents += gravadoCents
        acc.penExoneradoCents += exoneradoCents
        acc.penInafectoCents += inafectoCents
        acc.penIgvCents += igvCents
        acc.penNetoCents += totalCents
        if (esNotaCredito) {
          acc.penNotasCreditoCents += absTotalCents
        } else {
          acc.penBrutoPositivoCents += absTotalCents
        }
      }
    })

    return {
      ...acc,
      penGravado: deCentavosAMonto(acc.penGravadoCents),
      penExonerado: deCentavosAMonto(acc.penExoneradoCents),
      penInafecto: deCentavosAMonto(acc.penInafectoCents),
      penExoInaf: deCentavosAMonto(acc.penExoneradoCents + acc.penInafectoCents),
      penIgv: deCentavosAMonto(acc.penIgvCents),
      penNeto: deCentavosAMonto(acc.penNetoCents),
      penBrutoPositivo: deCentavosAMonto(acc.penBrutoPositivoCents),
      penNotasCredito: deCentavosAMonto(acc.penNotasCreditoCents),
      usdGravado: deCentavosAMonto(acc.usdGravadoCents),
      usdExonerado: deCentavosAMonto(acc.usdExoneradoCents),
      usdInafecto: deCentavosAMonto(acc.usdInafectoCents),
      usdExoInaf: deCentavosAMonto(acc.usdExoneradoCents + acc.usdInafectoCents),
      usdIgv: deCentavosAMonto(acc.usdIgvCents),
      usdNeto: deCentavosAMonto(acc.usdNetoCents),
      usdBrutoPositivo: deCentavosAMonto(acc.usdBrutoPositivoCents),
      usdNotasCredito: deCentavosAMonto(acc.usdNotasCreditoCents),
    }
  }, [registrosFiltrados])

  const tiposCatalogo = useMemo(() => {
    return contexto?.tipos_comprobante || []
  }, [contexto])

  const seriesCatalogo = useMemo(() => {
    const lista = contexto?.series_disponibles || []
    if (!idTipoFiltro || Number(idTipoFiltro) === 0) return lista
    return lista.filter((s) => Number(s.id_tipo_comprobante) === Number(idTipoFiltro))
  }, [contexto, idTipoFiltro])

  const aplicarPeriodoRapido = (tipo) => {
    setPeriodoRapido(tipo)
    if (tipo === 'HOY') {
      setFechaDesde(limaHoy)
      setFechaHasta(limaHoy)
    } else if (tipo === 'MES_ACTUAL') {
      const r = obtenerRangoMesActual()
      setFechaDesde(r.desde)
      setFechaHasta(r.hasta)
    } else if (tipo === 'MES_ANTERIOR') {
      const r = obtenerRangoMesAnterior()
      setFechaDesde(r.desde)
      setFechaHasta(r.hasta)
    } else if (tipo === 'ULTIMOS_30') {
      const r = obtenerRangoUltimosDias(30)
      setFechaDesde(r.desde)
      setFechaHasta(r.hasta)
    }
  }

  const limpiarFiltros = () => {
    const r = obtenerRangoMesActual()
    setPeriodoRapido('MES_ACTUAL')
    setSucursalFiltro(esAdminOSupervisor ? 0 : Number(sessionBranchId || 0))
    setAlcanceTributario('TODOS')
    setIdTipoFiltro(0)
    setSerieFiltro('')
    setEstadoFiltro('')
    setMonedaFiltro('')
    setFechaDesde(r.desde)
    setFechaHasta(r.hasta)
    setBusqueda('')
  }

  const abrirModalImpresion = (idComprobante) => {
    setIdComprobanteImprimir(idComprobante)
    setModalImprimirVisible(true)
  }

  // Exportación estructurada del Registro de Ventas en formato CSV/Excel con BOM UTF-8 (RN-FAC-26, RN-FIN-01)
  const exportarRegistroVentasCSV = () => {
    if (!registrosFiltrados.length) {
      mostrarAlerta('warning', 'No hay registros en el periodo filtrado para exportar.')
      return
    }

    const cabeceras = [
      'Periodo',
      'Fecha Emision',
      'Hora Emision',
      'Cod. SUNAT',
      'Tipo Comprobante',
      'Alcance',
      'Serie',
      'Correlativo',
      'Numero Completo',
      'Tipo Doc. Cliente',
      'Nro. Doc. Cliente',
      'Razon Social / Cliente',
      'Codigo Remesa',
      'Sucursal',
      'Moneda',
      'Tipo Cambio',
      '% IGV',
      'Op. Gravada Contable',
      'Op. Exonerada Contable',
      'Op. Inafecta Contable',
      'IGV Contable',
      'Importe Total Contable',
      'Importe Original Comprobante',
      'Estado Comprobante',
      'Estado SUNAT',
      'Cod. SUNAT Ref.',
      'Comprobante Referencia',
      'Motivo / Observacion',
      'Emitido Por',
      'Anulado Por',
    ]

    const sanitizarCelda = (valor) => {
      if (valor === null || valor === undefined) return '""'
      const limpio = String(valor).replace(/"/g, '""').replace(/\r?\n/g, ' ')
      return `"${limpio}"`
    }

    const formatearMontoConSigno = (monto, codigoSunat, estado) => {
      if (estado === 'ANULADO') return '0.00'
      const signo = codigoSunat === '07' ? -1 : 1
      const cents = aCentavosEnteros(monto) * signo
      return deCentavosAMonto(cents).toFixed(2)
    }

    const filasCSV = registrosFiltrados.map((row) => {
      const periodo = row.fecha_emision ? String(row.fecha_emision).slice(0, 7).replace('-', '') : ''
      const correlativoPadded = String(row.correlativo || 0).padStart(8, '0')
      const alcanceTexto = row.codigo_sunat === '00' ? 'INTERNO' : 'FISCAL_SUNAT'
      const importeOriginal = deCentavosAMonto(aCentavosEnteros(row.monto_total)).toFixed(2)

      return [
        periodo,
        row.fecha_emision || '',
        row.hora_emision || '',
        row.codigo_sunat || '',
        row.tipo_comprobante_nombre || '',
        alcanceTexto,
        row.serie || '',
        correlativoPadded,
        row.numero_completo || `${row.serie}-${correlativoPadded}`,
        row.cliente_tipo_documento || '',
        row.cliente_numero_documento || '',
        row.cliente_denominacion || '',
        row.codigo_remesa || '',
        row.sucursal_nombre || '',
        row.moneda || 'PEN',
        row.moneda === 'USD' && row.tipo_cambio ? Number(row.tipo_cambio).toFixed(4) : '1.0000',
        Number(row.porcentaje_igv ?? 18).toFixed(2),
        formatearMontoConSigno(row.monto_gravado, row.codigo_sunat, row.estado),
        formatearMontoConSigno(row.monto_exonerado, row.codigo_sunat, row.estado),
        formatearMontoConSigno(row.monto_inafecto, row.codigo_sunat, row.estado),
        formatearMontoConSigno(row.total_igv, row.codigo_sunat, row.estado),
        formatearMontoConSigno(row.monto_total, row.codigo_sunat, row.estado),
        importeOriginal,
        row.estado || '',
        row.estado_sunat || '',
        row.comprobante_referencia_codigo_sunat || '',
        row.comprobante_referencia_numero || '',
        row.motivo_anulacion || '',
        row.emitido_por_nombre || '',
        row.anulado_por_nombre || '',
      ]
        .map(sanitizarCelda)
        .join(';')
    })

    // Filas de resumen neto al pie del CSV
    const filaResumenPEN = [
      '',
      '',
      '',
      '',
      'TOTAL NETO CONTABLE PEN (SOLES)',
      '',
      '',
      '',
      '',
      '',
      '',
      `${totalesContables.penCount} comprobantes vigentes en PEN`,
      '',
      '',
      'PEN',
      '',
      '',
      totalesContables.penGravado.toFixed(2),
      totalesContables.penExonerado.toFixed(2),
      totalesContables.penInafecto.toFixed(2),
      totalesContables.penIgv.toFixed(2),
      totalesContables.penNeto.toFixed(2),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]
      .map(sanitizarCelda)
      .join(';')

    const filaResumenUSD = [
      '',
      '',
      '',
      '',
      'TOTAL NETO CONTABLE USD (DOLARES)',
      '',
      '',
      '',
      '',
      '',
      '',
      `${totalesContables.usdCount} comprobantes vigentes en USD`,
      '',
      '',
      'USD',
      '',
      '',
      totalesContables.usdGravado.toFixed(2),
      totalesContables.usdExonerado.toFixed(2),
      totalesContables.usdInafecto.toFixed(2),
      totalesContables.usdIgv.toFixed(2),
      totalesContables.usdNeto.toFixed(2),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]
      .map(sanitizarCelda)
      .join(';')

    const contenidoCSV =
      '\uFEFF' +
      cabeceras.map(sanitizarCelda).join(';') +
      '\n' +
      filasCSV.join('\n') +
      '\n' +
      filaResumenPEN +
      '\n' +
      filaResumenUSD

    const blob = new Blob([contenidoCSV], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const empresaSlug = (sessionCompanyName || 'Empresa')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 25)
    link.href = url
    link.setAttribute(
      'download',
      `Registro_Ventas_${empresaSlug}_${fechaDesde || 'inicio'}_${fechaHasta || 'fin'}.csv`
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Columnas del Registro de Ventas
  const columns = useMemo(
    () => [
      {
        name: 'Emisión',
        selector: (row) => `${row.fecha_emision} ${row.hora_emision || ''}`,
        sortable: true,
        width: '122px',
        cell: (row) => (
          <div>
            <div className="fw-semibold small">{row.fecha_emision}</div>
            <div className="text-body-secondary" style={{ fontSize: '0.73rem' }}>
              {row.hora_emision}
            </div>
          </div>
        ),
      },
      {
        name: 'Tipo / Cód.',
        selector: (row) => row.codigo_sunat,
        sortable: true,
        width: '145px',
        cell: (row) => {
          const badgeColor =
            row.codigo_sunat === '01'
              ? 'primary'
              : row.codigo_sunat === '03'
                ? 'info'
                : row.codigo_sunat === '07'
                  ? 'warning'
                  : row.codigo_sunat === '08'
                    ? 'secondary'
                    : 'dark'
          return (
            <div>
              <CBadge color={badgeColor} className="mb-1">
                [{row.codigo_sunat}] {row.tipo_comprobante_nombre}
              </CBadge>
              {row.comprobante_referencia_numero && (
                <div className="text-body-secondary" style={{ fontSize: '0.72rem' }}>
                  Ref: <span className="fw-semibold">{row.comprobante_referencia_numero}</span>
                </div>
              )}
            </div>
          )
        },
      },
      {
        name: 'Serie - Correlativo',
        selector: (row) => row.numero_completo,
        sortable: true,
        width: '148px',
        cell: (row) => (
          <div>
            <span className="fw-bold text-primary font-monospace">{row.numero_completo}</span>
            <div className="text-body-secondary" style={{ fontSize: '0.72rem' }}>
              {row.sucursal_nombre}
            </div>
          </div>
        ),
      },
      {
        name: 'Cliente / Adquirente',
        selector: (row) => row.cliente_denominacion,
        sortable: true,
        minWidth: '215px',
        cell: (row) => (
          <div className="py-1">
            <div className="fw-semibold text-truncate" style={{ maxWidth: '210px' }}>
              {row.cliente_denominacion}
            </div>
            <div className="text-body-secondary" style={{ fontSize: '0.75rem' }}>
              {row.cliente_tipo_documento}: {row.cliente_numero_documento}
            </div>
          </div>
        ),
      },
      {
        name: 'Remesa',
        selector: (row) => row.codigo_remesa || '',
        sortable: true,
        width: '130px',
        cell: (row) => (
          <span className="fw-semibold font-monospace small">{row.codigo_remesa || '—'}</span>
        ),
      },
      {
        name: 'Mon. / T.C.',
        selector: (row) => row.moneda,
        sortable: true,
        width: '105px',
        cell: (row) => (
          <div>
            <CBadge color={row.moneda === 'USD' ? 'warning' : 'secondary'}>{row.moneda}</CBadge>
            {row.moneda === 'USD' && row.tipo_cambio && (
              <div className="text-body-secondary" style={{ fontSize: '0.72rem' }}>
                T.C. {Number(row.tipo_cambio).toFixed(3)}
              </div>
            )}
          </div>
        ),
      },
      {
        name: 'Op. Gravada',
        selector: (row) => Number(row.monto_gravado || 0),
        sortable: true,
        right: true,
        width: '122px',
        cell: (row) => {
          const esNC = row.codigo_sunat === '07'
          const esAnulado = row.estado === 'ANULADO'
          return (
            <span
              className={`small ${
                esAnulado
                  ? 'text-decoration-line-through text-body-secondary'
                  : esNC
                    ? 'text-danger fw-semibold'
                    : ''
              }`}
            >
              {esNC && !esAnulado ? '- ' : ''}
              {formatMoneyDivisa(row.monto_gravado, row.moneda)}
            </span>
          )
        },
      },
      {
        name: 'Exo. / Inaf.',
        selector: (row) =>
          deCentavosAMonto(
            aCentavosEnteros(row.monto_exonerado) + aCentavosEnteros(row.monto_inafecto)
          ),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => {
          const exoInaf = deCentavosAMonto(
            aCentavosEnteros(row.monto_exonerado) + aCentavosEnteros(row.monto_inafecto)
          )
          const esNC = row.codigo_sunat === '07'
          const esAnulado = row.estado === 'ANULADO'
          return (
            <span
              className={`small ${
                esAnulado
                  ? 'text-decoration-line-through text-body-secondary'
                  : esNC && exoInaf > 0
                    ? 'text-danger fw-semibold'
                    : ''
              }`}
            >
              {esNC && !esAnulado && exoInaf > 0 ? '- ' : ''}
              {formatMoneyDivisa(exoInaf, row.moneda)}
            </span>
          )
        },
      },
      {
        name: 'IGV',
        selector: (row) => Number(row.total_igv || 0),
        sortable: true,
        right: true,
        width: '112px',
        cell: (row) => {
          const esNC = row.codigo_sunat === '07'
          const esAnulado = row.estado === 'ANULADO'
          return (
            <span
              className={`small ${
                esAnulado
                  ? 'text-decoration-line-through text-body-secondary'
                  : esNC && Number(row.total_igv) > 0
                    ? 'text-danger fw-semibold'
                    : ''
              }`}
            >
              {esNC && !esAnulado && Number(row.total_igv) > 0 ? '- ' : ''}
              {formatMoneyDivisa(row.total_igv, row.moneda)}
            </span>
          )
        },
      },
      {
        name: 'Importe Total',
        selector: (row) => Number(row.monto_total || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => {
          const esNC = row.codigo_sunat === '07'
          const esAnulado = row.estado === 'ANULADO'
          return (
            <div className="text-end">
              <div
                className={`fw-bold ${
                  esAnulado
                    ? 'text-decoration-line-through text-danger'
                    : esNC
                      ? 'text-danger'
                      : 'text-success'
                }`}
              >
                {esNC && !esAnulado ? '- ' : ''}
                {formatMoneyDivisa(row.monto_total, row.moneda)}
              </div>
              {esAnulado && (
                <div className="text-danger" style={{ fontSize: '0.68rem' }}>
                  Contable: 0.00
                </div>
              )}
            </div>
          )
        },
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        sortable: true,
        width: '132px',
        cell: (row) => (
          <div>
            <CBadge color={row.estado === 'EMITIDO' ? 'success' : 'danger'}>{row.estado}</CBadge>
            <div className="text-body-secondary mt-1" style={{ fontSize: '0.7rem' }}>
              SUNAT: {row.estado_sunat}
            </div>
          </div>
        ),
      },
    ],
    []
  )

  const accionesFila = useCallback(
    (row) => [
      {
        icon: cilPrint,
        title: 'Ver / Imprimir CPE (80mm / A4 / WhatsApp)',
        color: 'info',
        onClick: () => abrirModalImpresion(row.id_comprobante),
      },
    ],
    []
  )

  return (
    <CRow>
      <CCol xs={12}>
        <AutoDismissAlert
          color={alert.color}
          message={alert.message}
          visible={alert.visible}
          onClose={() => setAlert((prev) => ({ ...prev, visible: false }))}
        />

        {/* Cabecera del Registro de Ventas */}
        <CCard className="mb-3 shadow-sm border-0">
          <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
            <div>
              <h5 className="mb-0 fw-bold d-flex align-items-center gap-2">
                <CIcon icon={cilSpreadsheet} className="text-primary" />
                Reporte de Registro de Ventas e Ingresos
              </h5>
              <small className="text-body-secondary">
                {sessionCompanyName || 'Empresa'} —{' '}
                {esAdminOSupervisor
                  ? 'Consolidado contable multisucursal (Soles PEN y Dólares USD)'
                  : `Sucursal activa: ${sessionBranchName || ''}`}
              </small>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <CButton
                color="success"
                className="text-white fw-semibold"
                size="sm"
                onClick={exportarRegistroVentasCSV}
                disabled={loading || registrosFiltrados.length === 0}
              >
                <CIcon icon={cilCloudDownload} className="me-1" />
                Exportar Registro de Ventas (.CSV / Excel)
              </CButton>
              <CButton
                color="secondary"
                variant="outline"
                size="sm"
                onClick={consultarRegistroVentas}
                disabled={loading}
              >
                <CIcon icon={cilReload} className="me-1" />
                Actualizar
              </CButton>
              <CButton
                color="info"
                variant="outline"
                size="sm"
                onClick={() => navigate('/facturacion/historial')}
              >
                <CIcon icon={cilHistory} className="me-1" />
                Historial / NC-ND
              </CButton>
              <CButton color="primary" size="sm" onClick={() => navigate('/facturacion/emitir')}>
                <CIcon icon={cilPlus} className="me-1" />
                Emitir CPE
              </CButton>
            </div>
          </CCardHeader>

          <CCardBody>
            {/* Barra de Periodos Rápidos y Alcance Tributario */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="small fw-semibold text-body-secondary">Periodo rápido:</span>
                <CButtonGroup size="sm">
                  <CButton
                    color={periodoRapido === 'HOY' ? 'primary' : 'secondary'}
                    variant={periodoRapido === 'HOY' ? undefined : 'outline'}
                    onClick={() => aplicarPeriodoRapido('HOY')}
                  >
                    Hoy
                  </CButton>
                  <CButton
                    color={periodoRapido === 'MES_ACTUAL' ? 'primary' : 'secondary'}
                    variant={periodoRapido === 'MES_ACTUAL' ? undefined : 'outline'}
                    onClick={() => aplicarPeriodoRapido('MES_ACTUAL')}
                  >
                    Mes Actual
                  </CButton>
                  <CButton
                    color={periodoRapido === 'MES_ANTERIOR' ? 'primary' : 'secondary'}
                    variant={periodoRapido === 'MES_ANTERIOR' ? undefined : 'outline'}
                    onClick={() => aplicarPeriodoRapido('MES_ANTERIOR')}
                  >
                    Mes Anterior
                  </CButton>
                  <CButton
                    color={periodoRapido === 'ULTIMOS_30' ? 'primary' : 'secondary'}
                    variant={periodoRapido === 'ULTIMOS_30' ? undefined : 'outline'}
                    onClick={() => aplicarPeriodoRapido('ULTIMOS_30')}
                  >
                    Últimos 30 días
                  </CButton>
                </CButtonGroup>
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="small fw-semibold text-body-secondary">Alcance tributario:</span>
                <CButtonGroup size="sm">
                  <CButton
                    color={alcanceTributario === 'TODOS' ? 'primary' : 'secondary'}
                    variant={alcanceTributario === 'TODOS' ? undefined : 'outline'}
                    onClick={() => setAlcanceTributario('TODOS')}
                  >
                    Todos
                  </CButton>
                  <CButton
                    color={alcanceTributario === 'SOLO_FISCALES' ? 'primary' : 'secondary'}
                    variant={alcanceTributario === 'SOLO_FISCALES' ? undefined : 'outline'}
                    onClick={() => setAlcanceTributario('SOLO_FISCALES')}
                  >
                    Solo Fiscales SUNAT (01/03/07/08)
                  </CButton>
                  <CButton
                    color={alcanceTributario === 'SOLO_INTERNOS' ? 'primary' : 'secondary'}
                    variant={alcanceTributario === 'SOLO_INTERNOS' ? undefined : 'outline'}
                    onClick={() => setAlcanceTributario('SOLO_INTERNOS')}
                  >
                    Solo Tickets Internos (00)
                  </CButton>
                </CButtonGroup>
              </div>
            </div>

            {/* Filtros detallados */}
            <CRow className="g-3 align-items-end">
              <CCol md={2}>
                <CFormLabel className="small fw-semibold mb-1">Desde</CFormLabel>
                <CFormInput
                  type="date"
                  size="sm"
                  value={fechaDesde}
                  onChange={(e) => {
                    setPeriodoRapido('PERSONALIZADO')
                    setFechaDesde(e.target.value)
                  }}
                />
              </CCol>

              <CCol md={2}>
                <CFormLabel className="small fw-semibold mb-1">Hasta</CFormLabel>
                <CFormInput
                  type="date"
                  size="sm"
                  value={fechaHasta}
                  onChange={(e) => {
                    setPeriodoRapido('PERSONALIZADO')
                    setFechaHasta(e.target.value)
                  }}
                />
              </CCol>

              {esAdminOSupervisor && (
                <CCol md={2}>
                  <CFormLabel className="small fw-semibold mb-1">Sucursal</CFormLabel>
                  <CFormSelect
                    size="sm"
                    value={sucursalFiltro}
                    onChange={(e) => setSucursalFiltro(Number(e.target.value))}
                  >
                    <option value={0}>Todas las sucursales</option>
                    {sucursales.map((s) => (
                      <option key={s.id_sucursal} value={s.id_sucursal}>
                        {s.nombre}
                      </option>
                    ))}
                  </CFormSelect>
                </CCol>
              )}

              <CCol md={2}>
                <CFormLabel className="small fw-semibold mb-1">Tipo Comprobante</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={idTipoFiltro}
                  onChange={(e) => {
                    setIdTipoFiltro(Number(e.target.value))
                    setSerieFiltro('')
                  }}
                >
                  <option value={0}>Todos los tipos</option>
                  {tiposCatalogo.map((t) => (
                    <option key={t.id_tipo_comprobante} value={t.id_tipo_comprobante}>
                      [{t.codigo_sunat}] {t.nombre}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={1}>
                <CFormLabel className="small fw-semibold mb-1">Serie</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={serieFiltro}
                  onChange={(e) => setSerieFiltro(e.target.value)}
                >
                  <option value="">Todas</option>
                  {seriesCatalogo.map((s) => (
                    <option key={s.id_numeracion} value={s.serie}>
                      {s.serie}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={1}>
                <CFormLabel className="small fw-semibold mb-1">Moneda</CFormLabel>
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

              <CCol md={2}>
                <CFormLabel className="small fw-semibold mb-1">Estado</CFormLabel>
                <CFormSelect
                  size="sm"
                  value={estadoFiltro}
                  onChange={(e) => setEstadoFiltro(e.target.value)}
                >
                  <option value="">Todos</option>
                  <option value="EMITIDO">EMITIDO (Vigentes)</option>
                  <option value="ANULADO">ANULADO</option>
                </CFormSelect>
              </CCol>

              <CCol md={esAdminOSupervisor ? 8 : 10}>
                <CFormLabel className="small fw-semibold mb-1">
                  Búsqueda rápida (Serie-Correlativo, RUC/DNI, Cliente o Código de Remesa)
                </CFormLabel>
                <CFormInput
                  size="sm"
                  placeholder="Ej: F001-00000001, 20601234567, Juan Pérez o REM-..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </CCol>

              <CCol md={esAdminOSupervisor ? 4 : 2} className="d-flex gap-2">
                <CButton color="primary" size="sm" className="w-100" onClick={consultarRegistroVentas}>
                  <CIcon icon={cilSearch} className="me-1" />
                  Filtrar
                </CButton>
                <CButton color="secondary" variant="outline" size="sm" onClick={limpiarFiltros}>
                  Limpiar
                </CButton>
              </CCol>
            </CRow>
          </CCardBody>
        </CCard>

        {/* Tarjetas de Totales Contables Netos (PEN y USD) */}
        <CRow className="g-3 mb-3">
          <CCol md={3}>
            <CardGenerico className="h-100 border-start border-4 border-primary">
              <div className="p-3">
                <div className="small text-body-secondary fw-semibold">
                  Comprobantes del Periodo
                </div>
                <div className="fs-4 fw-bold mt-1">{totalesContables.totalRegistros}</div>
                <div className="d-flex flex-wrap gap-2 mt-2 small">
                  <CBadge color="success">Vigentes: {totalesContables.vigentesCount}</CBadge>
                  <CBadge color="warning">NC (07): {totalesContables.notasCreditoCount}</CBadge>
                  <CBadge color="danger">Anulados: {totalesContables.anuladosCount}</CBadge>
                </div>
              </div>
            </CardGenerico>
          </CCol>

          <CCol md={5}>
            <CardGenerico className="h-100 border-start border-4 border-success">
              <div className="p-3">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="small text-body-secondary fw-semibold">
                    Total Neto Contable Soles (PEN) — {totalesContables.penCount} CPE
                  </span>
                  <span className="fs-5 fw-bold text-success">
                    {formatMoneyDivisa(totalesContables.penNeto, 'PEN')}
                  </span>
                </div>
                <div className="d-flex flex-wrap justify-content-between gap-2 mt-2 small text-body-secondary">
                  <span>
                    Gravada Neta:{' '}
                    <strong>{formatMoneyDivisa(totalesContables.penGravado, 'PEN')}</strong>
                  </span>
                  <span>
                    Exo/Inaf Neto:{' '}
                    <strong>{formatMoneyDivisa(totalesContables.penExoInaf, 'PEN')}</strong>
                  </span>
                  <span>
                    IGV Neto: <strong>{formatMoneyDivisa(totalesContables.penIgv, 'PEN')}</strong>
                  </span>
                </div>
                {totalesContables.penNotasCredito > 0 && (
                  <div className="mt-1 small text-danger" style={{ fontSize: '0.74rem' }}>
                    Bruto: {formatMoneyDivisa(totalesContables.penBrutoPositivo, 'PEN')} | Notas de
                    Crédito (07): - {formatMoneyDivisa(totalesContables.penNotasCredito, 'PEN')}
                  </div>
                )}
              </div>
            </CardGenerico>
          </CCol>

          <CCol md={4}>
            <CardGenerico className="h-100 border-start border-4 border-warning">
              <div className="p-3">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="small text-body-secondary fw-semibold">
                    Total Neto Contable Dólares (USD) — {totalesContables.usdCount} CPE
                  </span>
                  <span className="fs-5 fw-bold text-warning">
                    {formatMoneyDivisa(totalesContables.usdNeto, 'USD')}
                  </span>
                </div>
                <div className="d-flex flex-wrap justify-content-between gap-2 mt-2 small text-body-secondary">
                  <span>
                    Gravada Neta:{' '}
                    <strong>{formatMoneyDivisa(totalesContables.usdGravado, 'USD')}</strong>
                  </span>
                  <span>
                    Exo/Inaf Neto:{' '}
                    <strong>{formatMoneyDivisa(totalesContables.usdExoInaf, 'USD')}</strong>
                  </span>
                  <span>
                    IGV Neto: <strong>{formatMoneyDivisa(totalesContables.usdIgv, 'USD')}</strong>
                  </span>
                </div>
                {totalesContables.usdNotasCredito > 0 && (
                  <div className="mt-1 small text-danger" style={{ fontSize: '0.74rem' }}>
                    Bruto: {formatMoneyDivisa(totalesContables.usdBrutoPositivo, 'USD')} | Notas de
                    Crédito (07): - {formatMoneyDivisa(totalesContables.usdNotasCredito, 'USD')}
                  </div>
                )}
              </div>
            </CardGenerico>
          </CCol>
        </CRow>

        {/* Tabla del Registro de Ventas */}
        <CCard className="shadow-sm border-0">
          <CCardBody>
            <DataTableGenerico
              columns={columns}
              data={registrosFiltrados}
              cargando={loading}
              mostrarNumeracion={true}
              buscador={false}
              exportar={false}
              accionesFila={accionesFila}
              maxColumnasAcciones={1}
              expandableRows={true}
              expandableRowsComponent={({ data }) => (
                <FilaExpandibleGenerica
                  data={data}
                  campos={[
                    { label: 'Número Completo', key: 'numero_completo' },
                    { label: 'Código SUNAT', key: 'codigo_sunat' },
                    { label: 'Sucursal', key: 'sucursal_nombre' },
                    { label: 'Remesa Asociada', key: 'codigo_remesa' },
                    { label: 'Dirección Cliente', key: 'cliente_direccion' },
                    { label: 'Forma de Pago', key: 'forma_pago' },
                    {
                      label: 'Porcentaje IGV',
                      render: (r) => `${Number(r.porcentaje_igv ?? 18).toFixed(2)}%`,
                    },
                    {
                      label: 'Op. Exonerada',
                      render: (r) => formatMoneyDivisa(r.monto_exonerado, r.moneda),
                    },
                    {
                      label: 'Op. Inafecta',
                      render: (r) => formatMoneyDivisa(r.monto_inafecto, r.moneda),
                    },
                    { label: 'Emitido Por', key: 'emitido_por_nombre' },
                    {
                      label: 'Comprobante Referencia (NC/ND)',
                      render: (r) => r.comprobante_referencia_numero || '—',
                    },
                    {
                      label: 'Motivo / Sustento Auditoría',
                      render: (r) => r.motivo_anulacion || '—',
                    },
                    {
                      label: 'Anulado Por',
                      render: (r) => r.anulado_por_nombre || '—',
                    },
                  ]}
                />
              )}
              noDataText="No se encontraron comprobantes para el periodo y criterios seleccionados."
            />
          </CCardBody>
        </CCard>

        {/* Modal de Impresión (80mm / A4 / WhatsApp) */}
        <ModalImprimirComprobante
          visible={modalImprimirVisible}
          onClose={() => setModalImprimirVisible(false)}
          idComprobante={idComprobanteImprimir}
        />
      </CCol>
    </CRow>
  )
}

export default ReporteFacturacion

