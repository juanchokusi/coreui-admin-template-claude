import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  CCard,
  CCardHeader,
  CCardBody,
  CRow,
  CCol,
  CForm,
  CFormLabel,
  CFormInput,
  CFormSelect,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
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
  cilDescription,
  cilSearch,
  cilReload,
  cilCheckCircle,
  cilWarning,
  cilUser,
  cilPrint,
  cilSettings,
  cilList,
} from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { facturacionService } from '../../services/facturacionService'
import { branchService } from '../../services/branchService'
import { buscarClienteCompleto } from '../../services/clientesService'
import {
  validarRucModulo11,
  calcularDesgloseTributario,
  formatMoneyDivisa,
  getFechaActualLima,
} from '../../utils/validaciones'
import ModalImprimirComprobante from './ModalImprimirComprobante'

const EmitirComprobante = () => {
  const { token, rol, id_sucursal: sessionBranchId, sucursal: sessionBranchName } = useSession()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const esAdminOSupervisor = rol === 'ADMIN' || rol === 'SUPERVISOR'
  const esAdmin = rol === 'ADMIN'

  // Contexto de emisión (caja abierta, empresa, tipos y series)
  const [loadingContexto, setLoadingContexto] = useState(true)
  const [contexto, setContexto] = useState(null)
  const [sucursales, setSucursales] = useState([])

  // Filtros de búsqueda de remesas facturables
  const [filtroSucursal, setFiltroSucursal] = useState(sessionBranchId || '')
  const [filtroBusqueda, setFiltroBusqueda] = useState('')
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('')
  const [filtroFechaHasta, setFiltroFechaHasta] = useState(getFechaActualLima())

  // Bandeja de remesas facturables
  const [loadingRemesas, setLoadingRemesas] = useState(false)
  const [remesas, setRemesas] = useState([])
  const [remesaSeleccionada, setRemesaSeleccionada] = useState(null)

  // Cliente receptor seleccionado (por defecto el remitente de la remesa — RN-FAC-08)
  const [clienteReceptor, setClienteReceptor] = useState(null)
  const [clienteDireccion, setClienteDireccion] = useState('')

  // Datos de emisión del comprobante
  const [idTipoComprobante, setIdTipoComprobante] = useState('')
  const [idNumeracion, setIdNumeracion] = useState('')
  const [correlativoManual, setCorrelativoManual] = useState('')
  const [tipoCambio, setTipoCambio] = useState('')

  // Alertas y estados de envío
  const [alerta, setAlerta] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [modalConfirmarVisible, setModalConfirmarVisible] = useState(false)

  // Modal de impresión post-emisión
  const [idComprobanteImprimir, setIdComprobanteImprimir] = useState(null)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)

  // Modal para buscar/cambiar cliente receptor en el padrón (RN-FAC-08, RN-FAC-10)
  const [modalClienteVisible, setModalClienteVisible] = useState(false)
  const [busquedaClienteDoc, setBusquedaClienteDoc] = useState('')
  const [busquedaClienteNombres, setBusquedaClienteNombres] = useState('')
  const [busquedaClienteApellidos, setBusquedaClienteApellidos] = useState('')
  const [resultadosClientes, setResultadosClientes] = useState([])
  const [buscandoClientes, setBuscandoClientes] = useState(false)

  // Modal de configuración tributaria por empresa (solo ADMIN — RN-FAC-13, RN-FAC-17)
  const [modalTributarioVisible, setModalTributarioVisible] = useState(false)
  const [formAfectacionIgv, setFormAfectacionIgv] = useState('10')
  const [formPorcentajeIgv, setFormPorcentajeIgv] = useState('18.00')
  const [guardandoTributario, setGuardandoTributario] = useState(false)

  const cargarContextoYSucursales = useCallback(async () => {
    if (!token) return
    setLoadingContexto(true)
    try {
      const promesas = [
        facturacionService.obtenerContextoEmision(token, filtroSucursal || sessionBranchId || null),
      ]
      if (esAdminOSupervisor) {
        promesas.push(branchService.listarSucursales(token).catch(() => []))
      }
      const [ctxData, listaSucs] = await Promise.all(promesas)
      setContexto(ctxData)
      if (esAdminOSupervisor && Array.isArray(listaSucs)) {
        setSucursales(listaSucs.filter((s) => s.activo !== false))
      }
      if (ctxData?.empresa) {
        setFormAfectacionIgv(ctxData.empresa.tipo_afectacion_igv || '10')
        setFormPorcentajeIgv(Number(ctxData.empresa.porcentaje_igv ?? 18).toFixed(2))
      }
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message })
    } finally {
      setLoadingContexto(false)
    }
  }, [token, filtroSucursal, sessionBranchId, esAdminOSupervisor])

  const cargarRemesasFacturables = useCallback(async () => {
    if (!token) return
    setLoadingRemesas(true)
    try {
      const lista = await facturacionService.listarRemesasFacturables(token, {
        idSucursal: esAdminOSupervisor ? filtroSucursal || null : sessionBranchId,
        busqueda: filtroBusqueda,
        fechaDesde: filtroFechaDesde || null,
        fechaHasta: filtroFechaHasta || null,
      })
      setRemesas(lista)

      // Si viene ?id_remesa= en la URL, seleccionarla automáticamente
      const idRemesaParam = searchParams.get('id_remesa')
      if (idRemesaParam && !remesaSeleccionada) {
        const encontrada = lista.find((r) => String(r.id_remesa) === String(idRemesaParam))
        if (encontrada) {
          seleccionarRemesa(encontrada)
        }
      }
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message })
    } finally {
      setLoadingRemesas(false)
    }
  }, [
    token,
    esAdminOSupervisor,
    filtroSucursal,
    sessionBranchId,
    filtroBusqueda,
    filtroFechaDesde,
    filtroFechaHasta,
    searchParams,
    remesaSeleccionada,
  ])

  useEffect(() => {
    cargarContextoYSucursales()
  }, [cargarContextoYSucursales])

  useEffect(() => {
    cargarRemesasFacturables()
  }, [cargarRemesasFacturables])

  // Tipos de comprobante permitidos para emisión directa ('01' Factura, '03' Boleta, '00' Ticket Interno)
  const tiposDirectos = useMemo(() => {
    const lista = contexto?.tipos_comprobante || []
    return lista.filter((t) => ['01', '03', '00'].includes(String(t.codigo_sunat || '00')))
  }, [contexto])

  const tipoSeleccionado = useMemo(() => {
    return tiposDirectos.find((t) => String(t.id_tipo_comprobante) === String(idTipoComprobante))
  }, [tiposDirectos, idTipoComprobante])

  // Series activas que corresponden al tipo seleccionado y a la sucursal de origen de la remesa (RN-FAC-16)
  const seriesDisponibles = useMemo(() => {
    if (!remesaSeleccionada || !idTipoComprobante) return []
    const todas = contexto?.series || []
    return todas.filter(
      (s) =>
        String(s.id_tipo_comprobante) === String(idTipoComprobante) &&
        String(s.id_sucursal) === String(remesaSeleccionada.id_sucursal_origen) &&
        s.activo !== false,
    )
  }, [contexto, remesaSeleccionada, idTipoComprobante])

  const serieSeleccionada = useMemo(() => {
    return seriesDisponibles.find((s) => String(s.id_numeracion) === String(idNumeracion))
  }, [seriesDisponibles, idNumeracion])

  // Auto-seleccionar la primera serie disponible al cambiar el tipo o la remesa
  useEffect(() => {
    if (seriesDisponibles.length > 0) {
      const existeActual = seriesDisponibles.some(
        (s) => String(s.id_numeracion) === String(idNumeracion),
      )
      if (!existeActual) {
        setIdNumeracion(String(seriesDisponibles[0].id_numeracion))
      }
    } else {
      setIdNumeracion('')
    }
    setCorrelativoManual('')
  }, [seriesDisponibles, idNumeracion])

  const seleccionarRemesa = (remesa) => {
    setRemesaSeleccionada(remesa)
    setAlerta(null)

    // Por defecto el adquirente es el remitente de la remesa (RN-FAC-08)
    const remitenteDefault = {
      id_cliente: remesa.id_remitente,
      tipo_documento: remesa.remitente_tipo_documento || 'DNI',
      numero_documento: remesa.remitente_numero_documento || '',
      denominacion: remesa.remitente_denominacion || '',
      direccion_fiscal: remesa.remitente_direccion || '',
      telefono: remesa.remitente_telefono || '',
      estado_empresa: remesa.remitente_estado_empresa || 'ACTIVO',
      observaciones_empresa: remesa.remitente_observaciones_empresa || '',
    }
    setClienteReceptor(remitenteDefault)
    setClienteDireccion(remitenteDefault.direccion_fiscal || '')
    setTipoCambio(remesa.tipo_cambio && Number(remesa.tipo_cambio) > 0 ? String(remesa.tipo_cambio) : '')

    // Preseleccionar tipo según documento del remitente (RUC -> Factura 01, otro -> Boleta 03 o primero disponible)
    if (tiposDirectos.length > 0) {
      const esRucValido =
        remitenteDefault.tipo_documento === 'RUC' &&
        validarRucModulo11(remitenteDefault.numero_documento)
      const tipoPreferido =
        tiposDirectos.find((t) => t.codigo_sunat === (esRucValido ? '01' : '03')) ||
        tiposDirectos[0]
      setIdTipoComprobante(String(tipoPreferido.id_tipo_comprobante))
    }
  }

  const restaurarClienteRemitente = () => {
    if (!remesaSeleccionada) return
    seleccionarRemesa(remesaSeleccionada)
  }

  // Cálculo tributario en vivo en centavos enteros (RN-FIN-01, RN-FAC-12 a RN-FAC-14)
  const desgloseTributario = useMemo(() => {
    if (!remesaSeleccionada) {
      return calcularDesgloseTributario(0, '10', 18, true)
    }
    const esFiscal =
      Boolean(tipoSeleccionado?.es_fiscal) && String(tipoSeleccionado?.codigo_sunat || '00') !== '00'
    return calcularDesgloseTributario(
      remesaSeleccionada.comision,
      contexto?.empresa?.tipo_afectacion_igv || '10',
      contexto?.empresa?.porcentaje_igv ?? 18,
      esFiscal,
    )
  }, [remesaSeleccionada, tipoSeleccionado, contexto])

  // Validaciones de negocio previas a la emisión
  const validacionEmision = useMemo(() => {
    if (contexto?.requiere_caja_abierta && !contexto?.caja_abierta) {
      return {
        valido: false,
        motivo:
          'Su turno de caja no se encuentra ABIERTO hoy. Debe aperturar caja antes de emitir comprobantes (RN-FAC-23).',
      }
    }
    if (!remesaSeleccionada) {
      return { valido: false, motivo: 'Seleccione una remesa de la bandeja para facturar.' }
    }
    if (Number(remesaSeleccionada.comision || 0) <= 0) {
      return {
        valido: false,
        motivo: 'No se permite emitir comprobantes con comisión S/ 0.00 (RN-FAC-15).',
      }
    }
    if (!clienteReceptor || !clienteReceptor.id_cliente) {
      return {
        valido: false,
        motivo: 'Todo comprobante requiere un cliente identificado del padrón (RN-FAC-10).',
      }
    }
    if (clienteReceptor.estado_empresa === 'BLOQUEADO') {
      return {
        valido: false,
        motivo:
          'El cliente seleccionado se encuentra BLOQUEADO para operar en esta empresa (RN-FAC-08).',
      }
    }
    if (!tipoSeleccionado) {
      return { valido: false, motivo: 'Seleccione un tipo de comprobante.' }
    }
    if (String(tipoSeleccionado.codigo_sunat) === '01') {
      if (
        String(clienteReceptor.tipo_documento).toUpperCase() !== 'RUC' ||
        !validarRucModulo11(clienteReceptor.numero_documento)
      ) {
        return {
          valido: false,
          motivo:
            'Para emitir una Factura (01), el cliente receptor debe tener un RUC válido de 11 dígitos (Módulo 11 SUNAT) (RN-FAC-09).',
        }
      }
    }
    if (!serieSeleccionada) {
      return {
        valido: false,
        motivo:
          'No hay una serie activa configurada en la sucursal de origen para este tipo de comprobante (RN-FAC-16).',
      }
    }
    if (serieSeleccionada.es_contingencia) {
      if (!/^\d{1,8}$/.test(String(correlativoManual || '').trim()) || Number(correlativoManual) <= 0) {
        return {
          valido: false,
          motivo:
            'Ingrese el número correlativo físico del talonario de contingencia (1 a 8 dígitos mayores a 0) (RN-FAC-18).',
        }
      }
    }
    if (String(remesaSeleccionada.moneda).toUpperCase() === 'USD') {
      if (!tipoCambio || Number(tipoCambio) <= 0) {
        return {
          valido: false,
          motivo:
            'Las operaciones en dólares (USD) requieren ingresar un tipo de cambio válido mayor a 0 (RN-FAC-15).',
        }
      }
    }

    return { valido: true, motivo: '' }
  }, [
    contexto,
    remesaSeleccionada,
    clienteReceptor,
    tipoSeleccionado,
    serieSeleccionada,
    correlativoManual,
    tipoCambio,
  ])

  const handleBuscarClientesPadron = async (e) => {
    if (e) e.preventDefault()
    setBuscandoClientes(true)
    try {
      const tipoBusq = busquedaClienteDoc.trim() ? 'DOCUMENTO' : 'NOMBRE'
      const data = await buscarClienteCompleto(
        busquedaClienteDoc.trim(),
        tipoBusq,
        busquedaClienteNombres.trim(),
        busquedaClienteApellidos.trim(),
        token,
      )
      setResultadosClientes(Array.isArray(data) ? data : data ? [data] : [])
    } catch (err) {
      console.error('Error buscando clientes:', err)
      setResultadosClientes([])
    } finally {
      setBuscandoClientes(false)
    }
  }

  const handleSeleccionarClientePadron = (cli) => {
    const denom =
      cli.razon_social?.trim() ||
      `${cli.nombres || ''} ${cli.apellidos || ''}`.trim() ||
      cli.nombre_comercial ||
      ''
    const nuevoCli = {
      id_cliente: cli.id_cliente,
      tipo_documento: cli.tipo_documento || 'DNI',
      numero_documento: cli.numero_documento || '',
      denominacion: denom,
      direccion_fiscal: cli.direccion_fiscal || '',
      telefono: cli.telefono_fijo || '',
      estado_empresa: cli.estado_empresa || 'ACTIVO',
      observaciones_empresa: cli.observaciones_empresa || '',
    }
    setClienteReceptor(nuevoCli)
    setClienteDireccion(nuevoCli.direccion_fiscal)
    setModalClienteVisible(false)

    // Si el cliente elegido tiene RUC válido y existe el tipo Factura (01), sugerirlo
    if (nuevoCli.tipo_documento === 'RUC' && validarRucModulo11(nuevoCli.numero_documento)) {
      const facturaTipo = tiposDirectos.find((t) => t.codigo_sunat === '01')
      if (facturaTipo) {
        setIdTipoComprobante(String(facturaTipo.id_tipo_comprobante))
      }
    }
  }

  const handleConfirmarEmision = async () => {
    if (!validacionEmision.valido) return
    setSubmitting(true)
    setAlerta(null)
    try {
      const resultado = await facturacionService.emitirComprobante(token, {
        idRemesa: remesaSeleccionada.id_remesa,
        idTipoComprobante: Number(idTipoComprobante),
        idNumeracion: Number(idNumeracion),
        idCliente: clienteReceptor.id_cliente,
        tipoCambio:
          String(remesaSeleccionada.moneda).toUpperCase() === 'USD' ? Number(tipoCambio) : null,
        correlativoManual: serieSeleccionada?.es_contingencia ? correlativoManual.trim() : null,
        clienteDireccion: clienteDireccion.trim() || null,
      })

      setModalConfirmarVisible(false)
      setAlerta({
        tipo: 'success',
        mensaje: resultado.mensaje || `Comprobante ${resultado.numero_completo} emitido con éxito.`,
      })

      // Abrir modal de impresión inmediatamente con el nuevo comprobante (RN-FAC-25)
      if (resultado.id_comprobante) {
        setIdComprobanteImprimir(resultado.id_comprobante)
        setModalImprimirVisible(true)
      }

      // Limpiar selección y refrescar bandeja y correlativos
      setRemesaSeleccionada(null)
      setClienteReceptor(null)
      await Promise.all([cargarContextoYSucursales(), cargarRemesasFacturables()])
    } catch (err) {
      setModalConfirmarVisible(false)
      setAlerta({ tipo: 'danger', mensaje: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  const handleGuardarConfigTributaria = async (e) => {
    e.preventDefault()
    setGuardandoTributario(true)
    try {
      const res = await facturacionService.guardarConfiguracionTributariaEmpresa(token, {
        tipo_afectacion_igv: formAfectacionIgv,
        porcentaje_igv: formPorcentajeIgv,
      })
      setModalTributarioVisible(false)
      setAlerta({
        tipo: 'success',
        mensaje: res.mensaje || 'Parámetros tributarios actualizados correctamente.',
      })
      await cargarContextoYSucursales()
    } catch (err) {
      setAlerta({ tipo: 'danger', mensaje: err.message })
    } finally {
      setGuardandoTributario(false)
    }
  }

  const bloqueadoPorCajaCerrada = Boolean(
    contexto?.requiere_caja_abierta && !contexto?.caja_abierta,
  )

  return (
    <div className="pb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="mb-0 fw-bold d-flex align-items-center gap-2">
            <CIcon icon={cilDescription} className="text-primary" />
            <span>Emisión de Comprobantes de Pago</span>
          </h4>
          <small className="text-body-secondary">
            Facturación sobre comisiones de envío de remesas (RN-FAC-02) · Forma de pago: CONTADO
          </small>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {contexto?.empresa && (
            <CBadge color="info" className="px-3 py-2">
              Régimen:{' '}
              {contexto.empresa.tipo_afectacion_igv === '10'
                ? `Gravado IGV (${Number(contexto.empresa.porcentaje_igv || 18).toFixed(2)}%)`
                : contexto.empresa.tipo_afectacion_igv === '20'
                  ? 'Exonerado de IGV (0%)'
                  : 'Inafecto de IGV (0%)'}
            </CBadge>
          )}

          {esAdmin && (
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={() => setModalTributarioVisible(true)}
            >
              <CIcon icon={cilSettings} className="me-1" />
              Parámetros IGV
            </CButton>
          )}

          <CButton
            color="primary"
            variant="outline"
            size="sm"
            onClick={() => navigate('/facturacion/historial')}
          >
            <CIcon icon={cilList} className="me-1" />
            Ver Historial
          </CButton>
        </div>
      </div>

      {/* Alerta de caja cerrada para CAJERO (RN-FAC-23) */}
      {!loadingContexto && bloqueadoPorCajaCerrada && (
        <CAlert color="warning" className="d-flex align-items-center justify-content-between">
          <div>
            <CIcon icon={cilWarning} className="me-2" />
            <strong>Modo Solo Lectura (RN-FAC-23):</strong> Como operador de ventanilla, necesita
            tener una <strong>caja ABIERTA hoy</strong> en su sucursal ({sessionBranchName}) para
            emitir o anular comprobantes.
          </div>
          <CButton color="warning" size="sm" onClick={() => navigate('/caja/apertura')}>
            Ir a Apertura de Caja
          </CButton>
        </CAlert>
      )}

      {alerta && (
        <CAlert
          color={alerta.tipo}
          dismissible
          onClose={() => setAlerta(null)}
          className="mb-3"
        >
          {alerta.mensaje}
        </CAlert>
      )}

      <CRow className="g-3">
        {/* COLUMNA IZQUIERDA: BANDEJA DE REMESAS FACTURABLES */}
        <CCol lg={7}>
          <CCard className="shadow-sm border-0 h-100">
            <CCardHeader className="bg-body-tertiary text-body d-flex justify-content-between align-items-center">
              <span className="fw-bold">
                1. Seleccionar Remesa Pendiente de Facturar ({remesas.length})
              </span>
              <CButton
                color="secondary"
                variant="ghost"
                size="sm"
                onClick={cargarRemesasFacturables}
                disabled={loadingRemesas}
              >
                <CIcon icon={cilReload} className="me-1" />
                Actualizar
              </CButton>
            </CCardHeader>
            <CCardBody>
              {/* Filtros */}
              <CRow className="g-2 mb-3">
                {esAdminOSupervisor && (
                  <CCol md={4}>
                    <CFormLabel className="small mb-1">Sucursal Origen</CFormLabel>
                    <CFormSelect
                      size="sm"
                      value={filtroSucursal}
                      onChange={(e) => setFiltroSucursal(e.target.value)}
                    >
                      <option value="">Todas las sucursales</option>
                      {sucursales.map((s) => (
                        <option key={s.id_sucursal} value={s.id_sucursal}>
                          {s.nombre}
                        </option>
                      ))}
                    </CFormSelect>
                  </CCol>
                )}
                <CCol md={esAdminOSupervisor ? 4 : 6}>
                  <CFormLabel className="small mb-1">Buscar (Código / Doc / Remitente)</CFormLabel>
                  <CInputGroup size="sm">
                    <CInputGroupText className="bg-body-tertiary text-body">
                      <CIcon icon={cilSearch} />
                    </CInputGroupText>
                    <CFormInput
                      type="text"
                      placeholder="Ej. A1B2C3D4 o DNI/RUC..."
                      value={filtroBusqueda}
                      onChange={(e) => setFiltroBusqueda(e.target.value)}
                    />
                  </CInputGroup>
                </CCol>
                <CCol md={esAdminOSupervisor ? 2 : 3}>
                  <CFormLabel className="small mb-1">Desde</CFormLabel>
                  <CFormInput
                    type="date"
                    size="sm"
                    value={filtroFechaDesde}
                    onChange={(e) => setFiltroFechaDesde(e.target.value)}
                  />
                </CCol>
                <CCol md={esAdminOSupervisor ? 2 : 3}>
                  <CFormLabel className="small mb-1">Hasta</CFormLabel>
                  <CFormInput
                    type="date"
                    size="sm"
                    value={filtroFechaHasta}
                    onChange={(e) => setFiltroFechaHasta(e.target.value)}
                  />
                </CCol>
              </CRow>

              {/* Tabla de remesas */}
              <div className="table-responsive" style={{ maxHeight: '540px', overflowY: 'auto' }}>
                <CTable hover responsive align="middle" className="mb-0 small">
                  <CTableHead className="bg-body-tertiary text-body sticky-top">
                    <CTableRow>
                      <CTableHeaderCell>Remesa / Fecha</CTableHeaderCell>
                      <CTableHeaderCell>Remitente</CTableHeaderCell>
                      <CTableHeaderCell>Sucursal</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Giro</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Comisión (Facturable)</CTableHeaderCell>
                      <CTableHeaderCell className="text-center">Acción</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {loadingRemesas ? (
                      <CTableRow>
                        <CTableDataCell colSpan={6} className="text-center py-4">
                          <CSpinner size="sm" color="primary" className="me-2" />
                          Cargando remesas disponibles...
                        </CTableDataCell>
                      </CTableRow>
                    ) : remesas.length === 0 ? (
                      <CTableRow>
                        <CTableDataCell colSpan={6} className="text-center py-4 text-body-secondary">
                          No se encontraron remesas con comisión pendiente de facturar para los
                          filtros seleccionados.
                        </CTableDataCell>
                      </CTableRow>
                    ) : (
                      remesas.map((r) => {
                        const activa =
                          remesaSeleccionada &&
                          String(remesaSeleccionada.id_remesa) === String(r.id_remesa)
                        return (
                          <CTableRow
                            key={r.id_remesa}
                            className={activa ? 'table-primary' : ''}
                            style={{ cursor: 'pointer' }}
                            onClick={() => seleccionarRemesa(r)}
                          >
                            <CTableDataCell>
                              <div className="fw-bold text-primary">{r.codigo_remesa}</div>
                              <div className="text-body-secondary" style={{ fontSize: '0.75rem' }}>
                                {r.fecha_creacion
                                  ? new Date(r.fecha_creacion).toLocaleString('es-PE', {
                                      dateStyle: 'short',
                                      timeStyle: 'short',
                                    })
                                  : '-'}
                              </div>
                            </CTableDataCell>
                            <CTableDataCell>
                              <div className="fw-semibold">{r.remitente_denominacion}</div>
                              <div className="d-flex align-items-center gap-1">
                                <span className="text-body-secondary">
                                  {r.remitente_tipo_documento}: {r.remitente_numero_documento}
                                </span>
                                {r.remitente_estado_empresa === 'OBSERVADO' && (
                                  <CBadge color="warning" size="sm">
                                    OBSERVADO
                                  </CBadge>
                                )}
                                {r.remitente_estado_empresa === 'BLOQUEADO' && (
                                  <CBadge color="danger" size="sm">
                                    BLOQUEADO
                                  </CBadge>
                                )}
                              </div>
                            </CTableDataCell>
                            <CTableDataCell>
                              <div>{r.sucursal_origen_nombre}</div>
                              <CBadge color="secondary" size="sm">
                                {r.estado}
                              </CBadge>
                            </CTableDataCell>
                            <CTableDataCell className="text-end text-body-secondary">
                              {formatMoneyDivisa(r.monto_remesa, r.moneda)}
                            </CTableDataCell>
                            <CTableDataCell className="text-end fw-bold text-success">
                              {formatMoneyDivisa(r.comision, r.moneda)}
                            </CTableDataCell>
                            <CTableDataCell className="text-center">
                              <CButton
                                color={activa ? 'primary' : 'outline-primary'}
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  seleccionarRemesa(r)
                                }}
                              >
                                {activa ? 'Seleccionada' : 'Elegir'}
                              </CButton>
                            </CTableDataCell>
                          </CTableRow>
                        )
                      })
                    )}
                  </CTableBody>
                </CTable>
              </div>
            </CCardBody>
          </CCard>
        </CCol>

        {/* COLUMNA DERECHA: CONFIGURACIÓN DEL COMPROBANTE Y RESUMEN TRIBUTARIO */}
        <CCol lg={5}>
          <CCard className="shadow-sm border-0 h-100">
            <CCardHeader className="bg-body-tertiary text-body fw-bold">
              2. Datos del Comprobante y Cliente Adquirente
            </CCardHeader>
            <CCardBody>
              {!remesaSeleccionada ? (
                <div className="text-center py-5 text-body-secondary">
                  <CIcon icon={cilDescription} size="3xl" className="mb-3 opacity-50" />
                  <p className="mb-0">
                    Seleccione una remesa de la tabla izquierda para configurar y emitir su
                    comprobante de pago.
                  </p>
                </div>
              ) : (
                <CForm>
                  {/* Resumen de la remesa elegida */}
                  <div className="p-3 rounded border bg-body-tertiary text-body mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-bold text-primary">
                        Remesa #{remesaSeleccionada.codigo_remesa}
                      </span>
                      <CBadge color="info">{remesaSeleccionada.sucursal_origen_nombre}</CBadge>
                    </div>
                    <div className="d-flex justify-content-between small text-body-secondary">
                      <span>
                        Monto del giro (No facturable):{' '}
                        {formatMoneyDivisa(
                          remesaSeleccionada.monto_remesa,
                          remesaSeleccionada.moneda,
                        )}
                      </span>
                      <span className="fw-bold text-success">
                        Comisión a Facturar:{' '}
                        {formatMoneyDivisa(remesaSeleccionada.comision, remesaSeleccionada.moneda)}
                      </span>
                    </div>
                  </div>

                  {/* Bloque Cliente Adquirente (RN-FAC-08 a RN-FAC-11) */}
                  <div className="mb-3 p-3 rounded border">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <CFormLabel className="fw-bold mb-0 d-flex align-items-center gap-1">
                        <CIcon icon={cilUser} className="text-primary" />
                        <span>Cliente Adquirente (Receptor)</span>
                      </CFormLabel>
                      <div className="d-flex gap-1">
                        {clienteReceptor?.id_cliente !== remesaSeleccionada.id_remitente && (
                          <CButton
                            color="secondary"
                            variant="ghost"
                            size="sm"
                            onClick={restaurarClienteRemitente}
                          >
                            Usar Remitente
                          </CButton>
                        )}
                        <CButton
                          color="primary"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setResultadosClientes([])
                            setBusquedaClienteDoc('')
                            setBusquedaClienteNombres('')
                            setBusquedaClienteApellidos('')
                            setModalClienteVisible(true)
                          }}
                        >
                          Cambiar Cliente
                        </CButton>
                      </div>
                    </div>

                    {clienteReceptor && (
                      <>
                        <div className="fw-semibold">{clienteReceptor.denominacion}</div>
                        <div className="small text-body-secondary mb-2">
                          <strong>{clienteReceptor.tipo_documento}:</strong>{' '}
                          {clienteReceptor.numero_documento}
                          {clienteReceptor.tipo_documento === 'RUC' && (
                            <CBadge
                              color={
                                validarRucModulo11(clienteReceptor.numero_documento)
                                  ? 'success'
                                  : 'danger'
                              }
                              className="ms-2"
                            >
                              {validarRucModulo11(clienteReceptor.numero_documento)
                                ? 'RUC Módulo 11 Válido'
                                : 'RUC Inválido'}
                            </CBadge>
                          )}
                        </div>

                        {clienteReceptor.estado_empresa === 'OBSERVADO' && (
                          <CAlert color="warning" className="py-2 px-3 small mb-2">
                            <CIcon icon={cilWarning} className="me-1" />
                            <strong>Cliente OBSERVADO (RN-FAC-08):</strong>{' '}
                            {clienteReceptor.observaciones_empresa ||
                              'El cliente registra observaciones en la empresa.'}
                          </CAlert>
                        )}

                        {clienteReceptor.estado_empresa === 'BLOQUEADO' && (
                          <CAlert color="danger" className="py-2 px-3 small mb-2">
                            <strong>Cliente BLOQUEADO (RN-FAC-08):</strong> No se permite emitir
                            comprobantes a este cliente. Seleccione otro cliente o gestione su
                            desbloqueo.
                          </CAlert>
                        )}

                        <div>
                          <CFormLabel className="small mb-1">
                            Dirección del Cliente (Snapshot del comprobante)
                          </CFormLabel>
                          <CFormInput
                            size="sm"
                            type="text"
                            placeholder="Dirección fiscal o domicilio..."
                            value={clienteDireccion}
                            onChange={(e) => setClienteDireccion(e.target.value)}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Tipo de Comprobante y Serie (RN-FAC-03, RN-FAC-16, RN-FAC-18) */}
                  <CRow className="g-2 mb-3">
                    <CCol md={6}>
                      <CFormLabel className="small fw-semibold mb-1">
                        Tipo de Comprobante *
                      </CFormLabel>
                      <CFormSelect
                        value={idTipoComprobante}
                        onChange={(e) => setIdTipoComprobante(e.target.value)}
                      >
                        <option value="">-- Seleccione --</option>
                        {tiposDirectos.map((t) => (
                          <option key={t.id_tipo_comprobante} value={t.id_tipo_comprobante}>
                            [{t.codigo_sunat}] {t.nombre}
                          </option>
                        ))}
                      </CFormSelect>
                    </CCol>

                    <CCol md={6}>
                      <CFormLabel className="small fw-semibold mb-1">
                        Serie ({remesaSeleccionada.sucursal_origen_nombre}) *
                      </CFormLabel>
                      <CFormSelect
                        value={idNumeracion}
                        onChange={(e) => setIdNumeracion(e.target.value)}
                        disabled={seriesDisponibles.length === 0}
                      >
                        {seriesDisponibles.length === 0 ? (
                          <option value="">Sin series activas</option>
                        ) : (
                          seriesDisponibles.map((s) => (
                            <option key={s.id_numeracion} value={s.id_numeracion}>
                              {s.serie}{' '}
                              {s.es_contingencia
                                ? '(Contingencia Manual)'
                                : `(Sig: ${s.siguiente_correlativo})`}
                            </option>
                          ))
                        )}
                      </CFormSelect>
                    </CCol>
                  </CRow>

                  {/* Input de Correlativo Manual si es Serie de Contingencia (RN-FAC-18) */}
                  {serieSeleccionada?.es_contingencia && (
                    <div className="mb-3 p-2 rounded border border-warning bg-body-tertiary">
                      <CFormLabel className="small fw-bold mb-1 text-warning-emphasis">
                        N° Correlativo Físico de Contingencia (1 a 8 dígitos) * (RN-FAC-18)
                      </CFormLabel>
                      <CFormInput
                        type="text"
                        size="sm"
                        placeholder="Ej. 00000125"
                        value={correlativoManual}
                        onChange={(e) => setCorrelativoManual(e.target.value.replace(/\D/g, ''))}
                        maxLength={8}
                      />
                    </div>
                  )}

                  {/* Tipo de Cambio obligatorio si la remesa está en USD (RN-FAC-15) */}
                  {String(remesaSeleccionada.moneda).toUpperCase() === 'USD' && (
                    <div className="mb-3">
                      <CFormLabel className="small fw-bold mb-1">
                        Tipo de Cambio Pactado (USD → PEN) * (RN-FAC-15)
                      </CFormLabel>
                      <CFormInput
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        size="sm"
                        placeholder="Ej. 3.7500"
                        value={tipoCambio}
                        onChange={(e) => setTipoCambio(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Previsualización del Desglose Tributario (RN-FAC-12 a RN-FAC-14) */}
                  <div className="p-3 rounded border bg-body-tertiary text-body mb-3">
                    <div className="small fw-bold text-uppercase text-body-secondary mb-2">
                      Previsualización Tributaria (RN-FIN-01)
                    </div>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Concepto:</span>
                      <span className="fw-semibold">
                        SERVICIO DE ENVIO DE REMESA - {remesaSeleccionada.codigo_remesa}
                      </span>
                    </div>
                    {tipoSeleccionado?.es_fiscal &&
                    String(tipoSeleccionado?.codigo_sunat || '00') !== '00' ? (
                      <>
                        {desgloseTributario.montoGravado > 0 && (
                          <div className="d-flex justify-content-between small mb-1">
                            <span>Op. Gravada:</span>
                            <span>
                              {formatMoneyDivisa(
                                desgloseTributario.montoGravado,
                                remesaSeleccionada.moneda,
                              )}
                            </span>
                          </div>
                        )}
                        {desgloseTributario.montoExonerado > 0 && (
                          <div className="d-flex justify-content-between small mb-1">
                            <span>Op. Exonerada:</span>
                            <span>
                              {formatMoneyDivisa(
                                desgloseTributario.montoExonerado,
                                remesaSeleccionada.moneda,
                              )}
                            </span>
                          </div>
                        )}
                        {desgloseTributario.montoInafecto > 0 && (
                          <div className="d-flex justify-content-between small mb-1">
                            <span>Op. Inafecta:</span>
                            <span>
                              {formatMoneyDivisa(
                                desgloseTributario.montoInafecto,
                                remesaSeleccionada.moneda,
                              )}
                            </span>
                          </div>
                        )}
                        <div className="d-flex justify-content-between small mb-1">
                          <span>I.G.V. ({desgloseTributario.porcentajeIgv.toFixed(2)}%):</span>
                          <span>
                            {formatMoneyDivisa(
                              desgloseTributario.totalIgv,
                              remesaSeleccionada.moneda,
                            )}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="d-flex justify-content-between small mb-1 text-body-secondary">
                        <span>Documento Interno No Fiscal:</span>
                        <span>Sin desglose de IGV (RN-FAC-14)</span>
                      </div>
                    )}
                    <hr className="my-2" />
                    <div className="d-flex justify-content-between align-items-center fw-bold fs-6">
                      <span>IMPORTE TOTAL:</span>
                      <span className="text-success">
                        {formatMoneyDivisa(
                          desgloseTributario.montoTotal,
                          remesaSeleccionada.moneda,
                        )}
                      </span>
                    </div>
                  </div>

                  {!validacionEmision.valido && (
                    <CAlert color="warning" className="py-2 px-3 small mb-3">
                      <CIcon icon={cilWarning} className="me-1" />
                      {validacionEmision.motivo}
                    </CAlert>
                  )}

                  <div className="d-grid">
                    <CButton
                      color="primary"
                      disabled={!validacionEmision.valido || submitting}
                      onClick={() => setModalConfirmarVisible(true)}
                    >
                      <CIcon icon={cilCheckCircle} className="me-2" />
                      Emitir {tipoSeleccionado?.nombre || 'Comprobante'}
                    </CButton>
                  </div>
                </CForm>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* MODAL DE CONFIRMACIÓN DE EMISIÓN (RN-AUD-01) */}
      <CModal
        visible={modalConfirmarVisible}
        onClose={() => !submitting && setModalConfirmarVisible(false)}
        alignment="center"
      >
        <CModalHeader className="bg-body-tertiary text-body">
          <CModalTitle>Confirmar Emisión de Comprobante</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {remesaSeleccionada && clienteReceptor && (
            <div>
              <p className="mb-2">
                ¿Confirma la emisión del siguiente comprobante? Una vez emitido, el registro es{' '}
                <strong>inmutable</strong> (RN-AUD-01).
              </p>
              <div className="p-3 rounded border bg-body-tertiary text-body small">
                <div className="mb-1">
                  <strong>Documento:</strong> {tipoSeleccionado?.nombre} — Serie{' '}
                  <strong>{serieSeleccionada?.serie}</strong>{' '}
                  {serieSeleccionada?.es_contingencia
                    ? `(Correlativo Manual: ${correlativoManual.padStart(8, '0')})`
                    : `(Siguiente: ${serieSeleccionada?.siguiente_correlativo})`}
                </div>
                <div className="mb-1">
                  <strong>Cliente:</strong> {clienteReceptor.denominacion} (
                  {clienteReceptor.tipo_documento}: {clienteReceptor.numero_documento})
                </div>
                <div className="mb-1">
                  <strong>Remesa Asociada:</strong> {remesaSeleccionada.codigo_remesa} (
                  {remesaSeleccionada.sucursal_origen_nombre})
                </div>
                <div className="fw-bold text-success mt-2">
                  Importe Total:{' '}
                  {formatMoneyDivisa(desgloseTributario.montoTotal, remesaSeleccionada.moneda)}
                </div>
              </div>
            </div>
          )}
        </CModalBody>
        <CModalFooter className="bg-body-tertiary">
          <CButton
            color="secondary"
            variant="outline"
            disabled={submitting}
            onClick={() => setModalConfirmarVisible(false)}
          >
            Cancelar
          </CButton>
          <CButton color="primary" disabled={submitting} onClick={handleConfirmarEmision}>
            {submitting ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Emitiendo...
              </>
            ) : (
              'Confirmar y Emitir'
            )}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL PARA BUSCAR Y SELECCIONAR OTRO CLIENTE DEL PADRÓN (RN-FAC-08, RN-FAC-10) */}
      <CModal
        visible={modalClienteVisible}
        onClose={() => setModalClienteVisible(false)}
        size="lg"
        alignment="center"
      >
        <CModalHeader className="bg-body-tertiary text-body">
          <CModalTitle>Buscar Cliente Adquirente en el Padrón</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <CForm onSubmit={handleBuscarClientesPadron} className="mb-3">
            <CRow className="g-2 align-items-end">
              <CCol md={4}>
                <CFormLabel className="small mb-1">N° Documento (RUC / DNI / CE)</CFormLabel>
                <CFormInput
                  size="sm"
                  placeholder="Ej. 20100070970"
                  value={busquedaClienteDoc}
                  onChange={(e) => setBusquedaClienteDoc(e.target.value)}
                />
              </CCol>
              <CCol md={3}>
                <CFormLabel className="small mb-1">Nombres / Razón Social</CFormLabel>
                <CFormInput
                  size="sm"
                  placeholder="Nombres o empresa"
                  value={busquedaClienteNombres}
                  onChange={(e) => setBusquedaClienteNombres(e.target.value)}
                />
              </CCol>
              <CCol md={3}>
                <CFormLabel className="small mb-1">Apellidos</CFormLabel>
                <CFormInput
                  size="sm"
                  placeholder="Apellidos"
                  value={busquedaClienteApellidos}
                  onChange={(e) => setBusquedaClienteApellidos(e.target.value)}
                />
              </CCol>
              <CCol md={2} className="d-grid">
                <CButton color="primary" size="sm" type="submit" disabled={buscandoClientes}>
                  {buscandoClientes ? <CSpinner size="sm" /> : 'Buscar'}
                </CButton>
              </CCol>
            </CRow>
          </CForm>

          <div className="table-responsive" style={{ maxHeight: '340px', overflowY: 'auto' }}>
            <CTable hover small align="middle">
              <CTableHead className="bg-body-tertiary text-body">
                <CTableRow>
                  <CTableHeaderCell>Documento</CTableHeaderCell>
                  <CTableHeaderCell>Nombre / Razón Social</CTableHeaderCell>
                  <CTableHeaderCell>Dirección</CTableHeaderCell>
                  <CTableHeaderCell className="text-end">Acción</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {resultadosClientes.length === 0 ? (
                  <CTableRow>
                    <CTableDataCell colSpan={4} className="text-center py-3 text-body-secondary">
                      Ingrese un RUC, DNI o nombre y presione Buscar.
                    </CTableDataCell>
                  </CTableRow>
                ) : (
                  resultadosClientes.map((c) => {
                    const nombreMostrar =
                      c.razon_social || `${c.nombres || ''} ${c.apellidos || ''}`.trim()
                    return (
                      <CTableRow key={c.id_cliente}>
                        <CTableDataCell>
                          <strong>{c.tipo_documento}:</strong> {c.numero_documento}
                        </CTableDataCell>
                        <CTableDataCell>{nombreMostrar}</CTableDataCell>
                        <CTableDataCell className="small text-body-secondary">
                          {c.direccion_fiscal || '-'}
                        </CTableDataCell>
                        <CTableDataCell className="text-end">
                          <CButton
                            color="primary"
                            size="sm"
                            onClick={() => handleSeleccionarClientePadron(c)}
                          >
                            Seleccionar
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })
                )}
              </CTableBody>
            </CTable>
          </div>
        </CModalBody>
        <CModalFooter className="bg-body-tertiary">
          <CButton color="secondary" variant="outline" onClick={() => setModalClienteVisible(false)}>
            Cerrar
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL DE PARÁMETROS TRIBUTARIOS DE LA EMPRESA (SOLO ADMIN — RN-FAC-13) */}
      <CModal
        visible={modalTributarioVisible}
        onClose={() => setModalTributarioVisible(false)}
        alignment="center"
      >
        <CModalHeader className="bg-body-tertiary text-body">
          <CModalTitle>Configuración Tributaria de la Empresa (RN-FAC-13)</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarConfigTributaria}>
          <CModalBody>
            <div className="mb-3">
              <CFormLabel className="fw-semibold">Tipo de Afectación del IGV</CFormLabel>
              <CFormSelect
                value={formAfectacionIgv}
                onChange={(e) => setFormAfectacionIgv(e.target.value)}
              >
                <option value="10">10 — Gravado - Operación Onerosa (Desglosa IGV)</option>
                <option value="20">20 — Exonerado - Operación Onerosa (IGV 0%)</option>
                <option value="30">30 — Inafecto - Operación Onerosa (IGV 0%)</option>
              </CFormSelect>
            </div>
            <div className="mb-2">
              <CFormLabel className="fw-semibold">Porcentaje de IGV (%)</CFormLabel>
              <CFormInput
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={formPorcentajeIgv}
                onChange={(e) => setFormPorcentajeIgv(e.target.value)}
                disabled={formAfectacionIgv !== '10'}
              />
              <small className="text-body-secondary">
                La comisión cobrada en la remesa ya incluye el IGV configurado (RN-FAC-12).
              </small>
            </div>
          </CModalBody>
          <CModalFooter className="bg-body-tertiary">
            <CButton
              color="secondary"
              variant="outline"
              onClick={() => setModalTributarioVisible(false)}
            >
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={guardandoTributario}>
              {guardandoTributario ? 'Guardando...' : 'Guardar Parámetros'}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* MODAL DE IMPRESIÓN 80MM / A4 / WHATSAPP (RN-FAC-25) */}
      <ModalImprimirComprobante
        visible={modalImprimirVisible}
        onClose={() => setModalImprimirVisible(false)}
        idComprobante={idComprobanteImprimir}
      />
    </div>
  )
}

export default EmitirComprobante

