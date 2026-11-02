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
  CNav,
  CNavItem,
  CNavLink,
  CTabContent,
  CTabPane,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CInputGroup,
  CInputGroupText,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCash,
  cilCalendar,
  cilCheckCircle,
  cilWarning,
  cilReload,
  cilPlus,
  cilUser,
  cilPrint,
  cilBan,
  cilDescription,
  cilCreditCard,
  cilBuilding,
} from '@coreui/icons'
import { format } from 'date-fns'
import { useSession } from '../../hooks/useSession'
import { pagosService } from '../../services/pagosService'
import { cuentasEmpresaService } from '../../services/cuentasEmpresaService'
import { branchService } from '../../services/branchService'
import { getFechaActualLima } from '../../utils/validaciones'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'

/**
 * Formateador de moneda en Soles (PEN) con 2 decimales exactos
 */
const formatSoles = (valor) => {
  const num = Number(valor) || 0
  return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Formato de fecha legible
 */
const formatFechaHora = (fechaStr) => {
  if (!fechaStr) return '-'
  try {
    const f = new Date(fechaStr)
    return format(f, 'dd/MM/yyyy HH:mm')
  } catch {
    return String(fechaStr)
  }
}

/**
 * Vista de Control de Pagos, Adelantos y Liquidación de Planilla (MOD-17 / Fase 4)
 * Cumple con RN-RH-09, RN-RH-10, RN-RH-11, RN-FIN-01 y RN-AUD-01/02.
 */
const GestionPagos = () => {
  const limaHoy = getFechaActualLima()
  const { token, rol, id_sucursal: sessionBranchId } = useSession()

  const canManage = rol === 'ADMIN' || rol === 'SUPERVISOR'

  // Período activo (por defecto el mes actual 'YYYY-MM')
  const [periodo, setPeriodo] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })

  // Sucursal de filtro para la nómina
  const [filtroSucursal, setFiltroSucursal] = useState('0')
  const [sucursales, setSucursales] = useState([])
  const [cuentasBancarias, setCuentasBancarias] = useState([])

  // Pestaña activa ('nomina' | 'adelantos' | 'historial')
  const [activeTab, setActiveTab] = useState('nomina')

  // Feedback y alertas
  const [mensaje, setMensaje] = useState(null)

  // -------------------------------------------------------------
  // Pestaña 1: Nómina del Mes
  // -------------------------------------------------------------
  const [nomina, setNomina] = useState([])
  const [cargandoNomina, setCargandoNomina] = useState(true)
  const [busquedaNomina, setBusquedaNomina] = useState('')

  // -------------------------------------------------------------
  // Pestaña 2: Adelantos
  // -------------------------------------------------------------
  const [adelantos, setAdelantos] = useState([])
  const [cargandoAdelantos, setCargandoAdelantos] = useState(false)
  const [modalNuevoAdelanto, setModalNuevoAdelanto] = useState(false)
  const [submittingAdelanto, setSubmittingAdelanto] = useState(false)

  const [formAdelanto, setFormAdelanto] = useState({
    idEmpleado: '',
    idCuentaEmpresa: '',
    monto: '',
    nroOperacion: '',
    observacion: '',
  })

  // -------------------------------------------------------------
  // Modal de Liquidación de Sueldo
  // -------------------------------------------------------------
  const [modalLiquidar, setModalLiquidar] = useState(false)
  const [submittingLiquidacion, setSubmittingLiquidacion] = useState(false)
  const [empleadoALiquidar, setEmpleadoALiquidar] = useState(null)
  const [formLiquidacion, setFormLiquidacion] = useState({
    idCuentaEmpresa: '',
    nroOperacion: '',
    observacion: '',
  })

  // -------------------------------------------------------------
  // Modal de Recibo de Pago (Detalle / Imprimir)
  // -------------------------------------------------------------
  const [modalRecibo, setModalRecibo] = useState(false)
  const [cargandoRecibo, setCargandoRecibo] = useState(false)
  const [reciboData, setReciboData] = useState(null)

  // -------------------------------------------------------------
  // Modal de Anulación
  // -------------------------------------------------------------
  const [modalAnular, setModalAnular] = useState(false)
  const [pagoAAnular, setPagoAAnular] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [submittingAnulacion, setSubmittingAnulacion] = useState(false)

  // -------------------------------------------------------------
  // Pestaña 3: Historial General
  // -------------------------------------------------------------
  const [historialPagos, setHistorialPagos] = useState([])
  const [cargandoHistorial, setCargandoHistorial] = useState(false)
  const [filtroTipoHistorial, setFiltroTipoHistorial] = useState('')
  const [filtroEstadoHistorial, setFiltroEstadoHistorial] = useState('')

  // -------------------------------------------------------------
  // Carga inicial de catálogos auxiliares (Sucursales y Cuentas Empresa)
  // -------------------------------------------------------------
  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const [resSuc, resCuentas] = await Promise.all([
          branchService.listarSucursales(token),
          cuentasEmpresaService.listarCuentasEmpresa(token),
        ])
        setSucursales(resSuc || [])
        // Filtrar cuentas activas
        const cuentasActivas = (resCuentas || []).filter(
          (c) => c.activo !== false && (c.estado === 'ACTIVO' || c.estado === 'ENUSO'),
        )
        setCuentasBancarias(cuentasActivas)
      } catch (err) {
        console.error('Error cargando catálogos de pagos:', err)
      }
    }
    cargarCatalogos()
  }, [token])

  // -------------------------------------------------------------
  // Cargar Nómina del Mes
  // -------------------------------------------------------------
  const cargarNomina = useCallback(async () => {
    setCargandoNomina(true)
    try {
      const sucId = filtroSucursal !== '0' ? filtroSucursal : null
      const data = await pagosService.calcularPrepayrollMes(periodo, sucId, token)
      setNomina(data || [])
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setCargandoNomina(false)
    }
  }, [periodo, filtroSucursal, token])

  // -------------------------------------------------------------
  // Cargar Adelantos del Mes
  // -------------------------------------------------------------
  const cargarAdelantos = useCallback(async () => {
    setCargandoAdelantos(true)
    try {
      const data = await pagosService.listarPagosEmpresa(
        { periodo, tipoPago: 'ADELANTO' },
        token,
      )
      setAdelantos(data || [])
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setCargandoAdelantos(false)
    }
  }, [periodo, token])

  // -------------------------------------------------------------
  // Cargar Historial General
  // -------------------------------------------------------------
  const cargarHistorial = useCallback(async () => {
    setCargandoHistorial(true)
    try {
      const data = await pagosService.listarPagosEmpresa(
        {
          periodo: periodo || null,
          tipoPago: filtroTipoHistorial || null,
          estado: filtroEstadoHistorial || null,
        },
        token,
      )
      setHistorialPagos(data || [])
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setCargandoHistorial(false)
    }
  }, [periodo, filtroTipoHistorial, filtroEstadoHistorial, token])

  // Efecto reactivo a cambios de período / tab
  useEffect(() => {
    if (activeTab === 'nomina') {
      cargarNomina()
    } else if (activeTab === 'adelantos') {
      cargarAdelantos()
    } else if (activeTab === 'historial') {
      cargarHistorial()
    }
  }, [activeTab, cargarNomina, cargarAdelantos, cargarHistorial])

  // -------------------------------------------------------------
  // Totales / KPIs del Período
  // -------------------------------------------------------------
  const kpis = useMemo(() => {
    let masaSalarial = 0
    let totalAdelantos = 0
    let totalAusencias = 0
    let netoPendiente = 0
    let liquidadosCount = 0

    nomina.forEach((emp) => {
      masaSalarial += Number(emp.salario_base) || 0
      totalAdelantos += Number(emp.total_adelantos) || 0
      totalAusencias += Number(emp.descuento_ausencias) || 0
      if (emp.estado_pago === 'LIQUIDADO') {
        liquidadosCount += 1
      } else {
        netoPendiente += Number(emp.neto_pagar) || 0
      }
    })

    return {
      masaSalarial,
      totalAdelantos,
      totalAusencias,
      netoPendiente,
      liquidadosCount,
      totalEmpleados: nomina.length,
    }
  }, [nomina])

  // Nómina filtrada por búsqueda de texto
  const nominaFiltrada = useMemo(() => {
    if (!busquedaNomina.trim()) return nomina
    const q = busquedaNomina.toLowerCase().trim()
    return nomina.filter(
      (emp) =>
        emp.nombres?.toLowerCase().includes(q) ||
        emp.apellidos?.toLowerCase().includes(q) ||
        emp.codigo_empleado?.toLowerCase().includes(q) ||
        emp.numero_documento?.toLowerCase().includes(q) ||
        emp.cargo?.toLowerCase().includes(q),
    )
  }, [nomina, busquedaNomina])

  // -------------------------------------------------------------
  // Abrir Modal de Liquidación
  // -------------------------------------------------------------
  const handleAbrirLiquidar = (colaborador) => {
    setEmpleadoALiquidar(colaborador)
    setFormLiquidacion({
      idCuentaEmpresa: cuentasBancarias[0]?.id_cuenta_empresa ? String(cuentasBancarias[0].id_cuenta_empresa) : '',
      nroOperacion: '',
      observacion: '',
    })
    setModalLiquidar(true)
  }

  // Confirmar Liquidación
  const handleConfirmarLiquidacion = async (e) => {
    e.preventDefault()
    if (!empleadoALiquidar) return

    setSubmittingLiquidacion(true)
    setMensaje(null)
    try {
      const res = await pagosService.registrarLiquidacionMensual(
        {
          idEmpleado: empleadoALiquidar.id_empleado,
          idCuentaEmpresa: formLiquidacion.idCuentaEmpresa || null,
          periodo,
          nroOperacion: formLiquidacion.nroOperacion,
          observacion: formLiquidacion.observacion,
        },
        token,
      )

      setMensaje({ tipo: 'success', texto: res.mensaje || 'Liquidación procesada correctamente.' })
      setModalLiquidar(false)
      cargarNomina()
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setSubmittingLiquidacion(false)
    }
  }

  // -------------------------------------------------------------
  // Registrar Nuevo Adelanto
  // -------------------------------------------------------------
  const handleGuardarAdelanto = async (e) => {
    e.preventDefault()
    if (!formAdelanto.idEmpleado) {
      setMensaje({ tipo: 'warning', texto: 'Seleccione un empleado.' })
      return
    }
    if (!formAdelanto.idCuentaEmpresa) {
      setMensaje({ tipo: 'warning', texto: 'Seleccione la cuenta bancaria de origen.' })
      return
    }
    if (!formAdelanto.monto || Number(formAdelanto.monto) <= 0) {
      setMensaje({ tipo: 'warning', texto: 'Ingrese un monto de adelanto válido mayor a 0.' })
      return
    }
    if (!formAdelanto.nroOperacion.trim()) {
      setMensaje({ tipo: 'warning', texto: 'Ingrese el número de operación bancario.' })
      return
    }

    setSubmittingAdelanto(true)
    setMensaje(null)
    try {
      const res = await pagosService.registrarPagoAdelanto(
        {
          idEmpleado: formAdelanto.idEmpleado,
          idCuentaEmpresa: formAdelanto.idCuentaEmpresa,
          monto: formAdelanto.monto,
          periodo,
          nroOperacion: formAdelanto.nroOperacion,
          observacion: formAdelanto.observacion,
        },
        token,
      )

      setMensaje({ tipo: 'success', texto: res.mensaje || 'Adelanto registrado exitosamente.' })
      setModalNuevoAdelanto(false)
      setFormAdelanto({
        idEmpleado: '',
        idCuentaEmpresa: '',
        monto: '',
        nroOperacion: '',
        observacion: '',
      })
      cargarAdelantos()
      cargarNomina()
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setSubmittingAdelanto(false)
    }
  }

  // -------------------------------------------------------------
  // Ver Recibo de Pago
  // -------------------------------------------------------------
  const handleVerRecibo = async (idPago) => {
    setCargandoRecibo(true)
    setModalRecibo(true)
    try {
      const data = await pagosService.obtenerReciboPago(idPago, token)
      setReciboData(data)
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
      setModalRecibo(false)
    } finally {
      setCargandoRecibo(false)
    }
  }

  // -------------------------------------------------------------
  // Abrir Modal de Anulación
  // -------------------------------------------------------------
  const handleAbrirAnular = (pago) => {
    setPagoAAnular(pago)
    setMotivoAnulacion('')
    setModalAnular(true)
  }

  // Confirmar Anulación
  const handleConfirmarAnular = async (e) => {
    e.preventDefault()
    if (!pagoAAnular) return
    if (!motivoAnulacion.trim() || motivoAnulacion.trim().length < 5) {
      setMensaje({ tipo: 'warning', texto: 'Ingrese un motivo de anulación válido (mínimo 5 caracteres).' })
      return
    }

    setSubmittingAnulacion(true)
    setMensaje(null)
    try {
      const idPago = pagoAAnular.id_pago || pagoAAnular.id_pago_honorario
      const res = await pagosService.anularPago(idPago, motivoAnulacion, token)
      setMensaje({ tipo: 'success', texto: res.mensaje || 'Pago anulado correctamente.' })
      setModalAnular(false)
      if (activeTab === 'nomina') cargarNomina()
      if (activeTab === 'adelantos') cargarAdelantos()
      if (activeTab === 'historial') cargarHistorial()
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message })
    } finally {
      setSubmittingAnulacion(false)
    }
  }

  // Empleado seleccionado en el modal de adelanto (para mostrar sus datos y adelanto previo)
  const empleadoSeleccionadoAdelanto = useMemo(() => {
    if (!formAdelanto.idEmpleado) return null
    return nomina.find((e) => String(e.id_empleado) === String(formAdelanto.idEmpleado))
  }, [nomina, formAdelanto.idEmpleado])

  // Navegación de mes anterior / siguiente
  const handleMesAnterior = () => {
    const [y, m] = periodo.split('-').map(Number)
    const prev = new Date(y, m - 2, 1)
    setPeriodo(`${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`)
  }

  const handleMesSiguiente = () => {
    const [y, m] = periodo.split('-').map(Number)
    const next = new Date(y, m, 1)
    setPeriodo(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="gestion-pagos-container">
      {/* Alerta de notificación */}
      {mensaje && (
        <CAlert
          color={mensaje.tipo}
          dismissible
          onClose={() => setMensaje(null)}
          className="d-flex align-items-center mb-3 shadow-sm"
        >
          <CIcon
            icon={mensaje.tipo === 'success' ? cilCheckCircle : cilWarning}
            className="flex-shrink-0 me-2"
            width={22}
            height={22}
          />
          <div>{mensaje.texto}</div>
        </CAlert>
      )}

      {/* Cabecera Principal y Filtros de Período */}
      <CardGenerico className="mb-3">
        <CCardBody className="p-3">
          <CRow className="align-items-center gy-3">
            <CCol md={6}>
              <div className="d-flex align-items-center">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center me-3"
                  style={{
                    width: '48px',
                    height: '48px',
                    backgroundColor: 'rgba(var(--cui-primary-rgb), 0.12)',
                    color: 'var(--cui-primary)',
                  }}
                >
                  <CIcon icon={cilCash} size="xl" />
                </div>
                <div>
                  <h4 className="mb-0 fw-bold">Control de Pagos y Liquidación Mensual</h4>
                  <p className="text-secondary small mb-0">
                    Nómina de colaboradores, adelantos quincenales y cierre mensual con débito bancario
                  </p>
                </div>
              </div>
            </CCol>

            <CCol md={6}>
              <div className="d-flex flex-wrap gap-2 justify-content-md-end align-items-center">
                {/* Selector de Período con botones rápido */}
                <div className="d-flex align-items-center gap-1">
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    onClick={handleMesAnterior}
                    title="Mes anterior"
                  >
                    &lt;
                  </CButton>
                  <CInputGroup size="sm" style={{ width: '150px' }}>
                    <CInputGroupText className="bg-body-tertiary">
                      <CIcon icon={cilCalendar} />
                    </CInputGroupText>
                    <CFormInput
                      type="month"
                      value={periodo}
                      onChange={(e) => setPeriodo(e.target.value)}
                      className="fw-bold text-center"
                    />
                  </CInputGroup>
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    onClick={handleMesSiguiente}
                    title="Mes siguiente"
                  >
                    &gt;
                  </CButton>
                </div>

                {/* Filtro Sucursal */}
                <CFormSelect
                  size="sm"
                  style={{ width: '160px' }}
                  value={filtroSucursal}
                  onChange={(e) => setFiltroSucursal(e.target.value)}
                >
                  <option value="0">Todas las Sedes</option>
                  {sucursales.map((s) => (
                    <option key={s.id_sucursal} value={s.id_sucursal}>
                      {s.nombre}
                    </option>
                  ))}
                </CFormSelect>

                {/* Botón Refrescar */}
                <CButton
                  color="primary"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (activeTab === 'nomina') cargarNomina()
                    if (activeTab === 'adelantos') cargarAdelantos()
                    if (activeTab === 'historial') cargarHistorial()
                  }}
                  title="Actualizar datos"
                >
                  <CIcon icon={cilReload} className="me-1" />
                  Refrescar
                </CButton>
              </div>
            </CCol>
          </CRow>
        </CCardBody>
      </CardGenerico>

      {/* 4 Tarjetas KPI del Período */}
      <CRow className="g-3 mb-3">
        <CCol xs={12} sm={6} lg={3}>
          <CardGenerico className="h-100 border-start border-start-4 border-start-primary">
            <CCardBody className="p-3">
              <div className="text-secondary small text-uppercase fw-semibold mb-1">
                Masa Salarial Base
              </div>
              <div className="fs-4 fw-bold text-primary">{formatSoles(kpis.masaSalarial)}</div>
              <div className="small text-secondary mt-1">
                {kpis.totalEmpleados} colaboradores activos
              </div>
            </CCardBody>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} lg={3}>
          <CardGenerico className="h-100 border-start border-start-4 border-start-warning">
            <CCardBody className="p-3">
              <div className="text-secondary small text-uppercase fw-semibold mb-1">
                Adelantos del Período
              </div>
              <div className="fs-4 fw-bold text-warning">{formatSoles(kpis.totalAdelantos)}</div>
              <div className="small text-secondary mt-1">
                Deducibles automáticamente en cierre
              </div>
            </CCardBody>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} lg={3}>
          <CardGenerico className="h-100 border-start border-start-4 border-start-danger">
            <CCardBody className="p-3">
              <div className="text-secondary small text-uppercase fw-semibold mb-1">
                Deducción por Ausencias
              </div>
              <div className="fs-4 fw-bold text-danger">{formatSoles(kpis.totalAusencias)}</div>
              <div className="small text-secondary mt-1">Permisos sin goce de haber</div>
            </CCardBody>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} lg={3}>
          <CardGenerico className="h-100 border-start border-start-4 border-start-success">
            <CCardBody className="p-3">
              <div className="text-secondary small text-uppercase fw-semibold mb-1">
                Neto Pendiente por Liquidar
              </div>
              <div className="fs-4 fw-bold text-success">{formatSoles(kpis.netoPendiente)}</div>
              <div className="small text-secondary mt-1">
                {kpis.liquidadosCount} de {kpis.totalEmpleados} liquidados
              </div>
            </CCardBody>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Navegación por Pestañas */}
      <CNav variant="tabs" className="mb-3">
        <CNavItem>
          <CNavLink
            active={activeTab === 'nomina'}
            onClick={() => setActiveTab('nomina')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilBuilding} />
            Nómina y Liquidación Mensual
            <CBadge color={kpis.netoPendiente > 0 ? 'warning' : 'success'} shape="rounded-pill">
              {nomina.length}
            </CBadge>
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'adelantos'}
            onClick={() => setActiveTab('adelantos')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilCash} />
            Adelantos de Sueldo
            <CBadge color="primary" shape="rounded-pill">
              {adelantos.length}
            </CBadge>
          </CNavLink>
        </CNavItem>

        <CNavItem>
          <CNavLink
            active={activeTab === 'historial'}
            onClick={() => setActiveTab('historial')}
            style={{ cursor: 'pointer' }}
            className="fw-semibold d-flex align-items-center gap-2"
          >
            <CIcon icon={cilDescription} />
            Historial de Pagos y Auditoría
          </CNavLink>
        </CNavItem>
      </CNav>

      <CTabContent>
        {/* ======================================================== */}
        {/* PESTAÑA 1: Nómina y Liquidación Mensual                  */}
        {/* ======================================================== */}
        <CTabPane visible={activeTab === 'nomina'}>
          <CardGenerico>
            <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
              <div>
                <h5 className="mb-0 fw-bold">Planilla del Período {periodo}</h5>
                <span className="text-secondary small">
                  Cálculo automático de salarios, adelantos otorgados y días sin goce
                </span>
              </div>

              <div className="d-flex align-items-center gap-2" style={{ maxWidth: '320px' }}>
                <CFormInput
                  size="sm"
                  placeholder="Buscar colaborador o DNI..."
                  value={busquedaNomina}
                  onChange={(e) => setBusquedaNomina(e.target.value)}
                />
              </div>
            </CCardHeader>

            <CCardBody className="p-0">
              {cargandoNomina ? (
                <div className="text-center py-5">
                  <CSpinner color="primary" />
                  <p className="mt-2 text-secondary small">Calculando planilla del período...</p>
                </div>
              ) : nominaFiltrada.length === 0 ? (
                <div className="text-center py-5 text-secondary">
                  <CIcon icon={cilWarning} size="xl" className="mb-2 text-warning" />
                  <p className="mb-0">No se encontraron colaboradores en la planilla del período.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <CTable align="middle" hover className="mb-0">
                    <CTableHead color="light">
                      <CTableRow>
                        <CTableHeaderCell>Colaborador</CTableHeaderCell>
                        <CTableHeaderCell>Cargo</CTableHeaderCell>
                        <CTableHeaderCell className="text-end">Salario Base</CTableHeaderCell>
                        <CTableHeaderCell className="text-end">Adelantos</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">Días S/G</CTableHeaderCell>
                        <CTableHeaderCell className="text-end">Desc. Ausencias</CTableHeaderCell>
                        <CTableHeaderCell className="text-end">Neto a Pagar</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">Estado</CTableHeaderCell>
                        <CTableHeaderCell className="text-end pe-3">Acciones</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {nominaFiltrada.map((emp) => {
                        const isLiquidado = emp.estado_pago === 'LIQUIDADO'
                        return (
                          <CTableRow key={emp.id_empleado}>
                            <CTableDataCell>
                              <div className="d-flex align-items-center">
                                <div
                                  className="rounded-circle d-flex align-items-center justify-content-center me-2 text-white fw-bold"
                                  style={{
                                    width: '34px',
                                    height: '34px',
                                    backgroundColor: isLiquidado ? '#2eb85c' : '#321fdb',
                                    fontSize: '0.85rem',
                                  }}
                                >
                                  {emp.nombres?.charAt(0)}
                                  {emp.apellidos?.charAt(0)}
                                </div>
                                <div>
                                  <div className="fw-semibold">
                                    {emp.apellidos}, {emp.nombres}
                                  </div>
                                  <div className="text-secondary small">
                                    DNI: {emp.numero_documento} | Cód: {emp.codigo_empleado}
                                  </div>
                                </div>
                              </div>
                            </CTableDataCell>

                            <CTableDataCell>
                              <CBadge color="secondary" variant="outline">
                                {emp.cargo}
                              </CBadge>
                            </CTableDataCell>

                            <CTableDataCell className="text-end fw-semibold">
                              {formatSoles(emp.salario_base)}
                            </CTableDataCell>

                            <CTableDataCell className="text-end">
                              {Number(emp.total_adelantos) > 0 ? (
                                <span className="text-warning fw-semibold">
                                  - {formatSoles(emp.total_adelantos)}
                                </span>
                              ) : (
                                <span className="text-secondary">-</span>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-center">
                              {emp.dias_sin_goce > 0 ? (
                                <CBadge color="danger">{emp.dias_sin_goce} d</CBadge>
                              ) : (
                                <span className="text-secondary">0</span>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-end">
                              {Number(emp.descuento_ausencias) > 0 ? (
                                <span className="text-danger fw-semibold">
                                  - {formatSoles(emp.descuento_ausencias)}
                                </span>
                              ) : (
                                <span className="text-secondary">-</span>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-end">
                              <span className="fw-bold fs-6 text-success">
                                {formatSoles(emp.neto_pagar)}
                              </span>
                            </CTableDataCell>

                            <CTableDataCell className="text-center">
                              {isLiquidado ? (
                                <div>
                                  <CBadge color="success">LIQUIDADO</CBadge>
                                  {emp.nro_operacion && (
                                    <div className="text-secondary" style={{ fontSize: '0.7rem' }}>
                                      Op: {emp.nro_operacion}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <CBadge color="warning">PENDIENTE</CBadge>
                              )}
                            </CTableDataCell>

                            <CTableDataCell className="text-end pe-3">
                              <div className="d-flex justify-content-end gap-1">
                                {!isLiquidado && canManage && (
                                  <CButton
                                    color="success"
                                    size="sm"
                                    className="d-flex align-items-center gap-1 text-white"
                                    onClick={() => handleAbrirLiquidar(emp)}
                                  >
                                    <CIcon icon={cilCreditCard} size="sm" />
                                    Liquidar
                                  </CButton>
                                )}

                                {isLiquidado && (
                                  <>
                                    <CButton
                                      color="primary"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleVerRecibo(emp.id_pago_honorario)}
                                      title="Ver / Imprimir Recibo"
                                    >
                                      <CIcon icon={cilPrint} size="sm" />
                                    </CButton>
                                    {canManage && (
                                      <CButton
                                        color="danger"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleAbrirAnular(emp)}
                                        title="Anular Liquidación"
                                      >
                                        <CIcon icon={cilBan} size="sm" />
                                      </CButton>
                                    )}
                                  </>
                                )}
                              </div>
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
        </CTabPane>

        {/* ======================================================== */}
        {/* PESTAÑA 2: Adelantos de Sueldo                          */}
        {/* ======================================================== */}
        <CTabPane visible={activeTab === 'adelantos'}>
          <CardGenerico>
            <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
              <div>
                <h5 className="mb-0 fw-bold">Adelantos Otorgados en el Período {periodo}</h5>
                <span className="text-secondary small">
                  Anticipos salariales financiados administrativamente desde cuentas de la empresa
                </span>
              </div>

              {canManage && (
                <CButton
                  color="primary"
                  size="sm"
                  className="d-flex align-items-center gap-1"
                  onClick={() => {
                    setFormAdelanto({
                      idEmpleado: '',
                      idCuentaEmpresa: cuentasBancarias[0]?.id_cuenta_empresa
                        ? String(cuentasBancarias[0].id_cuenta_empresa)
                        : '',
                      monto: '',
                      nroOperacion: '',
                      observacion: '',
                    })
                    setModalNuevoAdelanto(true)
                  }}
                >
                  <CIcon icon={cilPlus} />
                  Nuevo Adelanto
                </CButton>
              )}
            </CCardHeader>

            <CCardBody className="p-0">
              {cargandoAdelantos ? (
                <div className="text-center py-5">
                  <CSpinner color="primary" />
                  <p className="mt-2 text-secondary small">Cargando adelantos del período...</p>
                </div>
              ) : adelantos.length === 0 ? (
                <div className="text-center py-5 text-secondary">
                  <CIcon icon={cilCash} size="xl" className="mb-2 text-secondary opacity-50" />
                  <p className="mb-0">No se registran adelantos emitidos para el período seleccionado.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <CTable align="middle" hover className="mb-0">
                    <CTableHead color="light">
                      <CTableRow>
                        <CTableHeaderCell>Colaborador</CTableHeaderCell>
                        <CTableHeaderCell>Fecha</CTableHeaderCell>
                        <CTableHeaderCell className="text-end">Monto</CTableHeaderCell>
                        <CTableHeaderCell>Cuenta Origen</CTableHeaderCell>
                        <CTableHeaderCell>Nro. Operación</CTableHeaderCell>
                        <CTableHeaderCell>Registrado Por</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">Estado</CTableHeaderCell>
                        <CTableHeaderCell className="text-end pe-3">Acciones</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {adelantos.map((ad) => {
                        const isAnulado = ad.estado === 'ANULADO'
                        return (
                          <CTableRow key={ad.id_pago} className={isAnulado ? 'opacity-75' : ''}>
                            <CTableDataCell>
                              <div className="fw-semibold">{ad.nombre_empleado}</div>
                              <div className="text-secondary small">
                                {ad.cargo} | DNI: {ad.numero_documento}
                              </div>
                            </CTableDataCell>

                            <CTableDataCell className="small">
                              {ad.fecha_pago}
                            </CTableDataCell>

                            <CTableDataCell className="text-end fw-bold text-warning">
                              {formatSoles(ad.monto)}
                            </CTableDataCell>

                            <CTableDataCell className="small">
                              {ad.cuenta_origen || '-'}
                            </CTableDataCell>

                            <CTableDataCell className="small fw-semibold">
                              {ad.nro_operacion || '-'}
                            </CTableDataCell>

                            <CTableDataCell className="small text-secondary">
                              {ad.creado_por_nombre || 'Sistema'}
                            </CTableDataCell>

                            <CTableDataCell className="text-center">
                              <CBadge color={isAnulado ? 'danger' : 'success'}>
                                {ad.estado}
                              </CBadge>
                            </CTableDataCell>

                            <CTableDataCell className="text-end pe-3">
                              <div className="d-flex justify-content-end gap-1">
                                <CButton
                                  color="primary"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleVerRecibo(ad.id_pago)}
                                  title="Ver Recibo"
                                >
                                  <CIcon icon={cilPrint} size="sm" />
                                </CButton>
                                {!isAnulado && canManage && (
                                  <CButton
                                    color="danger"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleAbrirAnular(ad)}
                                    title="Anular Adelanto"
                                  >
                                    <CIcon icon={cilBan} size="sm" />
                                  </CButton>
                                )}
                              </div>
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
        </CTabPane>

        {/* ======================================================== */}
        {/* PESTAÑA 3: Historial Consolidado y Auditoría             */}
        {/* ======================================================== */}
        <CTabPane visible={activeTab === 'historial'}>
          <CardGenerico>
            <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
              <div>
                <h5 className="mb-0 fw-bold">Historial Consolidado de Pagos</h5>
                <span className="text-secondary small">
                  Trazabilidad inmutable de adelantos y liquidaciones mensuales
                </span>
              </div>

              <div className="d-flex flex-wrap gap-2 align-items-center">
                <CFormSelect
                  size="sm"
                  style={{ width: '150px' }}
                  value={filtroTipoHistorial}
                  onChange={(e) => setFiltroTipoHistorial(e.target.value)}
                >
                  <option value="">Todos los Tipos</option>
                  <option value="HONORARIO">Sueldos (Honorarios)</option>
                  <option value="ADELANTO">Adelantos</option>
                </CFormSelect>

                <CFormSelect
                  size="sm"
                  style={{ width: '150px' }}
                  value={filtroEstadoHistorial}
                  onChange={(e) => setFiltroEstadoHistorial(e.target.value)}
                >
                  <option value="">Todos los Estados</option>
                  <option value="PAGADO">Pagado</option>
                  <option value="ANULADO">Anulado</option>
                </CFormSelect>
              </div>
            </CCardHeader>

            <CCardBody>
              {cargandoHistorial ? (
                <div className="text-center py-5">
                  <CSpinner color="primary" />
                  <p className="mt-2 text-secondary small">Cargando historial...</p>
                </div>
              ) : (
                <DataTableGenerico
                  columnas={[
                    {
                      header: 'Colaborador',
                      accessor: 'nombre_empleado',
                      render: (row) => (
                        <div>
                          <div className="fw-semibold">{row.nombre_empleado}</div>
                          <div className="text-secondary small">
                            {row.cargo} | DNI: {row.numero_documento}
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: 'Tipo',
                      accessor: 'tipo_pago',
                      render: (row) => (
                        <CBadge color={row.tipo_pago === 'HONORARIO' ? 'primary' : 'warning'}>
                          {row.tipo_pago === 'HONORARIO' ? 'SUELDO MENSUAL' : 'ADELANTO'}
                        </CBadge>
                      ),
                    },
                    { header: 'Período', accessor: 'periodo' },
                    { header: 'Fecha Pago', accessor: 'fecha_pago' },
                    {
                      header: 'Monto Neto',
                      accessor: 'monto',
                      render: (row) => (
                        <span className="fw-bold text-success">{formatSoles(row.monto)}</span>
                      ),
                    },
                    { header: 'Cuenta Origen', accessor: 'cuenta_origen' },
                    { header: 'Nro. Op.', accessor: 'nro_operacion' },
                    {
                      header: 'Estado',
                      accessor: 'estado',
                      render: (row) => (
                        <CBadge color={row.estado === 'PAGADO' ? 'success' : 'danger'}>
                          {row.estado}
                        </CBadge>
                      ),
                    },
                    {
                      header: 'Acciones',
                      accessor: 'id_pago',
                      render: (row) => (
                        <div className="d-flex gap-1">
                          <CButton
                            color="primary"
                            variant="outline"
                            size="sm"
                            onClick={() => handleVerRecibo(row.id_pago)}
                            title="Ver Recibo"
                          >
                            <CIcon icon={cilPrint} size="sm" />
                          </CButton>
                          {row.estado === 'PAGADO' && canManage && (
                            <CButton
                              color="danger"
                              variant="outline"
                              size="sm"
                              onClick={() => handleAbrirAnular(row)}
                              title="Anular"
                            >
                              <CIcon icon={cilBan} size="sm" />
                            </CButton>
                          )}
                        </div>
                      ),
                    },
                  ]}
                  datos={historialPagos}
                  itemsPerPage={10}
                  buscador={true}
                  mostrarExportarCsv={true}
                  nombreArchivoCsv={`Historial_Pagos_${periodo}`}
                />
              )}
            </CCardBody>
          </CardGenerico>
        </CTabPane>
      </CTabContent>

      {/* ======================================================== */}
      {/* MODAL: Liquidar Sueldo Mensual                           */}
      {/* ======================================================== */}
      <CModal
        visible={modalLiquidar}
        onClose={() => setModalLiquidar(false)}
        backdrop="static"
        size="lg"
      >
        <form onSubmit={handleConfirmarLiquidacion}>
          <CModalHeader closeButton>
            <CModalTitle className="d-flex align-items-center gap-2">
              <CIcon icon={cilCreditCard} className="text-success" />
              Liquidación Mensual de Sueldo ({periodo})
            </CModalTitle>
          </CModalHeader>

          <CModalBody>
            {empleadoALiquidar && (
              <div>
                {/* Resumen del Colaborador */}
                <div className="p-3 bg-body-tertiary rounded mb-3 border">
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <h5 className="mb-1 fw-bold">
                        {empleadoALiquidar.apellidos}, {empleadoALiquidar.nombres}
                      </h5>
                      <span className="text-secondary small">
                        DNI: {empleadoALiquidar.numero_documento} | Cargo: {empleadoALiquidar.cargo}
                      </span>
                    </div>
                    <CBadge color="primary" className="fs-6">
                      Período: {periodo}
                    </CBadge>
                  </div>

                  <hr className="my-2" />

                  {/* Desglose de Cálculo */}
                  <CRow className="g-2 text-center mt-1">
                    <CCol xs={6} sm={3}>
                      <div className="text-secondary small">Salario Base</div>
                      <div className="fw-bold">{formatSoles(empleadoALiquidar.salario_base)}</div>
                    </CCol>
                    <CCol xs={6} sm={3}>
                      <div className="text-secondary small">Adelantos Mes</div>
                      <div className="fw-bold text-warning">
                        - {formatSoles(empleadoALiquidar.total_adelantos)}
                      </div>
                    </CCol>
                    <CCol xs={6} sm={3}>
                      <div className="text-secondary small">
                        Ausencias ({empleadoALiquidar.dias_sin_goce} d)
                      </div>
                      <div className="fw-bold text-danger">
                        - {formatSoles(empleadoALiquidar.descuento_ausencias)}
                      </div>
                    </CCol>
                    <CCol xs={6} sm={3}>
                      <div className="text-secondary small fw-bold">Neto a Pagar</div>
                      <div className="fw-bold fs-5 text-success">
                        {formatSoles(empleadoALiquidar.neto_pagar)}
                      </div>
                    </CCol>
                  </CRow>
                </div>

                {/* Si el neto es mayor a 0, solicitar cuenta bancaria y nro de operación */}
                {Number(empleadoALiquidar.neto_pagar) > 0 ? (
                  <div className="border p-3 rounded">
                    <h6 className="fw-bold mb-3 d-flex align-items-center gap-2 text-primary">
                      <CIcon icon={cilBuilding} />
                      Datos de la Transferencia Bancaria (RN-RH-10)
                    </h6>

                    <CRow className="g-3">
                      <CCol md={6}>
                        <CFormLabel className="small fw-semibold">
                          Cuenta Corporativa Origen <span className="text-danger">*</span>
                        </CFormLabel>
                        <CFormSelect
                          value={formLiquidacion.idCuentaEmpresa}
                          onChange={(e) =>
                            setFormLiquidacion({ ...formLiquidacion, idCuentaEmpresa: e.target.value })
                          }
                          required
                        >
                          <option value="">Seleccione cuenta pagadora...</option>
                          {cuentasBancarias.map((cta) => (
                            <option key={cta.id_cuenta_empresa} value={cta.id_cuenta_empresa}>
                              {cta.banco_abreviatura} - {cta.numero_cuenta} [Saldo:{' '}
                              {formatSoles(cta.saldo_actual)}]
                            </option>
                          ))}
                        </CFormSelect>
                        <div className="form-text small">
                          Se debitará automáticamente el importe neto de esta cuenta.
                        </div>
                      </CCol>

                      <CCol md={6}>
                        <CFormLabel className="small fw-semibold">
                          Nro. de Operación Bancaria <span className="text-danger">*</span>
                        </CFormLabel>
                        <CFormInput
                          placeholder="Ej. 00847291"
                          value={formLiquidacion.nroOperacion}
                          onChange={(e) =>
                            setFormLiquidacion({ ...formLiquidacion, nroOperacion: e.target.value })
                          }
                          required
                        />
                        <div className="form-text small">
                          Código de confirmación o constancia de la transferencia.
                        </div>
                      </CCol>

                      <CCol xs={12}>
                        <CFormLabel className="small fw-semibold">Observaciones (Opcional)</CFormLabel>
                        <CFormInput
                          placeholder="Notas o glosa adicional de la liquidación..."
                          value={formLiquidacion.observacion}
                          onChange={(e) =>
                            setFormLiquidacion({ ...formLiquidacion, observacion: e.target.value })
                          }
                        />
                      </CCol>
                    </CRow>
                  </div>
                ) : (
                  <CAlert color="info" className="mb-0">
                    El colaborador ha consumido la totalidad de su haber mediante adelantos y/o ausencias.
                    Al confirmar, se sellará el período en estado liquidado sin generar egreso bancario.
                  </CAlert>
                )}
              </div>
            )}
          </CModalBody>

          <CModalFooter>
            <CButton
              color="secondary"
              variant="outline"
              onClick={() => setModalLiquidar(false)}
              disabled={submittingLiquidacion}
            >
              Cancelar
            </CButton>
            <CButton color="success" type="submit" disabled={submittingLiquidacion} className="text-white">
              {submittingLiquidacion ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Procesando...
                </>
              ) : (
                'Confirmar y Liquidar Sueldo'
              )}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* ======================================================== */}
      {/* MODAL: Registrar Nuevo Adelanto                          */}
      {/* ======================================================== */}
      <CModal
        visible={modalNuevoAdelanto}
        onClose={() => setModalNuevoAdelanto(false)}
        backdrop="static"
        size="lg"
      >
        <form onSubmit={handleGuardarAdelanto}>
          <CModalHeader closeButton>
            <CModalTitle className="d-flex align-items-center gap-2">
              <CIcon icon={cilPlus} className="text-primary" />
              Registrar Adelanto de Sueldo ({periodo})
            </CModalTitle>
          </CModalHeader>

          <CModalBody>
            <CRow className="g-3">
              <CCol md={7}>
                <CFormLabel className="small fw-semibold">
                  Colaborador Beneficiario <span className="text-danger">*</span>
                </CFormLabel>
                <CFormSelect
                  value={formAdelanto.idEmpleado}
                  onChange={(e) => setFormAdelanto({ ...formAdelanto, idEmpleado: e.target.value })}
                  required
                >
                  <option value="">Seleccione colaborador...</option>
                  {nomina.map((emp) => (
                    <option key={emp.id_empleado} value={emp.id_empleado}>
                      {emp.apellidos}, {emp.nombres} - Sueldo: {formatSoles(emp.salario_base)}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>

              <CCol md={5}>
                <CFormLabel className="small fw-semibold">
                  Monto del Adelanto (S/) <span className="text-danger">*</span>
                </CFormLabel>
                <CFormInput
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="0.00"
                  value={formAdelanto.monto}
                  onChange={(e) => setFormAdelanto({ ...formAdelanto, monto: e.target.value })}
                  required
                />
              </CCol>

              {/* Tarjeta con resumen del empleado seleccionado */}
              {empleadoSeleccionadoAdelanto && (
                <CCol xs={12}>
                  <div className="p-3 bg-body-tertiary rounded border">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-semibold">
                        {empleadoSeleccionadoAdelanto.apellidos},{' '}
                        {empleadoSeleccionadoAdelanto.nombres}
                      </span>
                      <CBadge color="info">{empleadoSeleccionadoAdelanto.cargo}</CBadge>
                    </div>
                    <div className="d-flex gap-3 small text-secondary">
                      <div>Salario Base: {formatSoles(empleadoSeleccionadoAdelanto.salario_base)}</div>
                      <div>
                        Adelantos previos en el mes:{' '}
                        <span className="text-warning fw-semibold">
                          {formatSoles(empleadoSeleccionadoAdelanto.total_adelantos)}
                        </span>
                      </div>
                    </div>
                  </div>
                </CCol>
              )}

              <CCol md={6}>
                <CFormLabel className="small fw-semibold">
                  Cuenta Corporativa Origen <span className="text-danger">*</span>
                </CFormLabel>
                <CFormSelect
                  value={formAdelanto.idCuentaEmpresa}
                  onChange={(e) =>
                    setFormAdelanto({ ...formAdelanto, idCuentaEmpresa: e.target.value })
                  }
                  required
                >
                  <option value="">Seleccione cuenta pagadora...</option>
                  {cuentasBancarias.map((cta) => (
                    <option key={cta.id_cuenta_empresa} value={cta.id_cuenta_empresa}>
                      {cta.banco_abreviatura} - {cta.numero_cuenta} [Saldo:{' '}
                      {formatSoles(cta.saldo_actual)}]
                    </option>
                  ))}
                </CFormSelect>
                <div className="form-text small">
                  El monto será debitado de inmediato de esta cuenta.
                </div>
              </CCol>

              <CCol md={6}>
                <CFormLabel className="small fw-semibold">
                  Nro. de Operación Bancaria <span className="text-danger">*</span>
                </CFormLabel>
                <CFormInput
                  placeholder="Ej. 10928472"
                  value={formAdelanto.nroOperacion}
                  onChange={(e) =>
                    setFormAdelanto({ ...formAdelanto, nroOperacion: e.target.value })
                  }
                  required
                />
              </CCol>

              <CCol xs={12}>
                <CFormLabel className="small fw-semibold">Motivo / Observación</CFormLabel>
                <CFormTextarea
                  rows={2}
                  placeholder="Detalle o motivo del adelanto..."
                  value={formAdelanto.observacion}
                  onChange={(e) =>
                    setFormAdelanto({ ...formAdelanto, observacion: e.target.value })
                  }
                />
              </CCol>
            </CRow>
          </CModalBody>

          <CModalFooter>
            <CButton
              color="secondary"
              variant="outline"
              onClick={() => setModalNuevoAdelanto(false)}
              disabled={submittingAdelanto}
            >
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={submittingAdelanto}>
              {submittingAdelanto ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Emitiendo...
                </>
              ) : (
                'Registrar y Debitar Adelanto'
              )}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* ======================================================== */}
      {/* MODAL: Recibo / Boleta Simple de Pago                    */}
      {/* ======================================================== */}
      <CModal visible={modalRecibo} onClose={() => setModalRecibo(false)} size="lg">
        <CModalHeader closeButton>
          <CModalTitle className="d-flex align-items-center gap-2">
            <CIcon icon={cilPrint} className="text-primary" />
            Recibo de Pago de Haberes
          </CModalTitle>
        </CModalHeader>

        <CModalBody className="p-4" id="seccion-recibo-pago">
          {cargandoRecibo ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <p className="mt-2 text-secondary small">Generando comprobante...</p>
            </div>
          ) : reciboData ? (
            <div
              className="border p-4 rounded bg-body"
              style={{ fontFamily: 'monospace, sans-serif' }}
            >
              {/* Encabezado Empresa */}
              <div className="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
                <div>
                  <h5 className="fw-bold mb-1">{reciboData.empresa?.razon_social}</h5>
                  <div className="small text-secondary">RUC: {reciboData.empresa?.ruc}</div>
                  <div className="small text-secondary">{reciboData.empresa?.direccion}</div>
                </div>
                <div className="text-end">
                  <div className="fw-bold fs-6 text-primary">
                    {reciboData.tipo_pago === 'HONORARIO'
                      ? 'BOLETA DE LIQUIDACIÓN DE SUELDO'
                      : 'CONSTANCIA DE ADELANTO DE SUELDO'}
                  </div>
                  <div className="small text-secondary">Período: {reciboData.periodo}</div>
                  <div className="small text-secondary">Fecha: {reciboData.fecha_pago}</div>
                </div>
              </div>

              {/* Datos del Empleado */}
              <div className="bg-body-tertiary p-3 rounded mb-3 border">
                <CRow className="g-2 small">
                  <CCol sm={6}>
                    <span className="fw-semibold">Colaborador:</span>{' '}
                    {reciboData.empleado?.nombre_completo}
                  </CCol>
                  <CCol sm={6}>
                    <span className="fw-semibold">Documento:</span>{' '}
                    {reciboData.empleado?.numero_documento}
                  </CCol>
                  <CCol sm={6}>
                    <span className="fw-semibold">Cargo:</span> {reciboData.empleado?.cargo}
                  </CCol>
                  <CCol sm={6}>
                    <span className="fw-semibold">Código:</span>{' '}
                    {reciboData.empleado?.codigo_empleado}
                  </CCol>
                </CRow>
              </div>

              {/* Desglose de Haberes y Descuentos */}
              <div className="table-responsive mb-3">
                <CTable bordered small className="mb-0">
                  <CTableHead color="light">
                    <CTableRow>
                      <CTableHeaderCell>Concepto</CTableHeaderCell>
                      <CTableHeaderCell className="text-end" style={{ width: '130px' }}>
                        Ingresos (S/)
                      </CTableHeaderCell>
                      <CTableHeaderCell className="text-end" style={{ width: '130px' }}>
                        Descuentos (S/)
                      </CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    <CTableRow>
                      <CTableDataCell>Salario Base del Período</CTableDataCell>
                      <CTableDataCell className="text-end">
                        {formatSoles(reciboData.salario_base)}
                      </CTableDataCell>
                      <CTableDataCell className="text-end">-</CTableDataCell>
                    </CTableRow>

                    {Number(reciboData.descuento_adelantos) > 0 && (
                      <CTableRow>
                        <CTableDataCell>Adelantos Otorgados en el Período</CTableDataCell>
                        <CTableDataCell className="text-end">-</CTableDataCell>
                        <CTableDataCell className="text-end text-warning">
                          {formatSoles(reciboData.descuento_adelantos)}
                        </CTableDataCell>
                      </CTableRow>
                    )}

                    {Number(reciboData.descuento_ausencias) > 0 && (
                      <CTableRow>
                        <CTableDataCell>
                          Ausencias Sin Goce ({reciboData.dias_sin_goce} días)
                        </CTableDataCell>
                        <CTableDataCell className="text-end">-</CTableDataCell>
                        <CTableDataCell className="text-end text-danger">
                          {formatSoles(reciboData.descuento_ausencias)}
                        </CTableDataCell>
                      </CTableRow>
                    )}

                    <CTableRow className="fw-bold bg-body-tertiary">
                      <CTableDataCell>TOTAL NETO PAGADO</CTableDataCell>
                      <CTableDataCell colSpan={2} className="text-end text-success fs-6">
                        {formatSoles(reciboData.monto_neto)}
                      </CTableDataCell>
                    </CTableRow>
                  </CTableBody>
                </CTable>
              </div>

              {/* Datos de Transferencia y Firmas */}
              <div className="small border-top pt-3">
                <div className="d-flex justify-content-between mb-2">
                  <div>
                    <span className="fw-semibold">Cuenta Bancaria Pagadora:</span>{' '}
                    {reciboData.cuenta_empresa
                      ? `${reciboData.cuenta_empresa.banco_abreviatura} - ${reciboData.cuenta_empresa.numero_cuenta}`
                      : 'N/A'}
                  </div>
                  <div>
                    <span className="fw-semibold">Nro. Operación:</span>{' '}
                    {reciboData.nro_operacion || '-'}
                  </div>
                </div>

                <div className="text-secondary mb-4">
                  Estado: <CBadge color="success">{reciboData.estado}</CBadge> | Registrado por:{' '}
                  {reciboData.creado_por} el {formatFechaHora(reciboData.created_at)}
                </div>

                <div className="d-flex justify-content-around text-center mt-5 pt-4">
                  <div style={{ borderTop: '1px solid #999', width: '220px' }}>
                    Firma Empleador
                  </div>
                  <div style={{ borderTop: '1px solid #999', width: '220px' }}>
                    Conforme Colaborador
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" variant="outline" onClick={() => setModalRecibo(false)}>
            Cerrar
          </CButton>
          <CButton color="primary" onClick={() => window.print()} className="d-flex align-items-center gap-1">
            <CIcon icon={cilPrint} />
            Imprimir Recibo
          </CButton>
        </CModalFooter>
      </CModal>

      {/* ======================================================== */}
      {/* MODAL: Anular Pago                                       */}
      {/* ======================================================== */}
      <CModal visible={modalAnular} onClose={() => setModalAnular(false)} backdrop="static">
        <form onSubmit={handleConfirmarAnular}>
          <CModalHeader closeButton>
            <CModalTitle className="d-flex align-items-center gap-2 text-danger">
              <CIcon icon={cilBan} />
              Anular Registro de Pago
            </CModalTitle>
          </CModalHeader>

          <CModalBody>
            {pagoAAnular && (
              <div>
                <p>
                  ¿Está seguro de anular el pago a nombre de{' '}
                  <strong className="text-primary">
                    {pagoAAnular.nombre_empleado || `${pagoAAnular.apellidos}, ${pagoAAnular.nombres}`}
                  </strong>{' '}
                  por el importe de{' '}
                  <strong className="text-danger">
                    {formatSoles(pagoAAnular.monto || pagoAAnular.neto_pagar)}
                  </strong>
                  ?
                </p>

                <CAlert color="warning" className="small">
                  Esta acción revertirá el débito en la cuenta bancaria de la empresa y restituirá el
                  saldo automáticamente (RN-AUD-01).
                </CAlert>

                <div className="mt-3">
                  <CFormLabel className="small fw-semibold">
                    Motivo de Anulación <span className="text-danger">*</span>
                  </CFormLabel>
                  <CFormTextarea
                    rows={3}
                    placeholder="Especifique la justificación para auditoría (mínimo 5 caracteres)..."
                    value={motivoAnulacion}
                    onChange={(e) => setMotivoAnulacion(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}
          </CModalBody>

          <CModalFooter>
            <CButton
              color="secondary"
              variant="outline"
              onClick={() => setModalAnular(false)}
              disabled={submittingAnulacion}
            >
              Cancelar
            </CButton>
            <CButton color="danger" type="submit" disabled={submittingAnulacion} className="text-white">
              {submittingAnulacion ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Anulando...
                </>
              ) : (
                'Confirmar Anulación'
              )}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>
    </div>
  )
}

export default GestionPagos

