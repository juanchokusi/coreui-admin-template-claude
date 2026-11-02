import React, { useState, useEffect, useCallback } from 'react'
import {
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CSpinner,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormLabel,
  CFormInput,
  CAlert,
  CFormSelect,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilMinus, cilTrash, cilWarning, cilLockLocked, cilSearch, cilUser, cilCalendar } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'
import { asistenciaService } from '../../services/asistenciaService'
import { formatMoneySoles, getFechaActualLima } from '../../utils/validaciones'
import PanelMovimientosCaja from './PanelMovimientosCaja'
import ModalCierreCaja from './ModalCierreCaja'
import PanelHistorialCajasMes from './PanelHistorialCajasMes'

const GestionCaja = () => {
  const limaHoy = getFechaActualLima()
  const { token, rol, id_sucursal: sessionBranchId, sucursal, nombres, apellidos } = useSession()
  const nombreCajeroSesion = `${nombres || ''} ${apellidos || ''}`.trim() || 'Cajero'
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  
  // Advertencia Sucursal (Admin sin sucursal seleccionada)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  
  // Estados de Resumen de Caja Activa o Histórica
  const [resumen, setResumen] = useState(null)
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)
  const [historialMesVisible, setHistorialMesVisible] = useState(false)
  const esFechaHoy = fechaSeleccionada === limaHoy
  
  // Estados de Auditoría para Admin y Supervisor
  const canAudit = rol === 'ADMIN' || rol === 'SUPERVISOR'
  const [cajasSucursal, setCajasSucursal] = useState([])
  const [cajaSeleccionadaId, setCajaSeleccionadaId] = useState('')

  // Estados de Movimientos y Remesas Recibidas
  const [movimientos, setMovimientos] = useState([])
  const [remesasRecibidas, setRemesasRecibidas] = useState([])
  const [conceptos, setConceptos] = useState([])
  
  // Estados del Panel Lateral (Offcanvas de Ingresos/Egresos)
  const [modalVisible, setModalVisible] = useState(false)
  const [naturalezaFiltro, setNaturalezaFiltro] = useState('INGRESO')

  // Estado del Modal de Cierre de Caja
  const [modalCierreVisible, setModalCierreVisible] = useState(false)

  // Mensajes de alerta y confirmación
  const [alerta, setAlerta] = useState({ visible: false, color: 'danger', mensaje: '' })
  const [modalConfirmacion, setModalConfirmacion] = useState({ visible: false, row: null, motivo: '' })
  const [sinEntradaHoy, setSinEntradaHoy] = useState(false)

  const mostrarAlerta = (mensaje, color = 'danger') => {
    setAlerta({ visible: true, color, mensaje })
    setTimeout(() => setAlerta(prev => ({ ...prev, visible: false })), 5000)
  }

  const cargarDatos = useCallback(async (idCajaAuditar = null, fechaConsulta = fechaSeleccionada) => {
    try {
      setCargando(true)

      // 1. Si es Admin o Supervisor, listar todas las cajas abiertas en esta sucursal para auditoría
      if (canAudit && sessionBranchId && sessionBranchId !== '0') {
        try {
          const listaCajas = await cajaService.listarCajasActivasSucursal(token, sessionBranchId)
          setCajasSucursal(listaCajas || [])
        } catch (errAuditoria) {
          console.warn('No se pudieron listar cajas de la sucursal para auditoría:', errAuditoria)
        }
      }

      // 2. Obtener Resumen de la caja (activa hoy, cerrada hoy o histórica según fechaConsulta)
      const resData = await cajaService.obtenerResumenCajaActiva(
        token, 
        idCajaAuditar ? Number(idCajaAuditar) : null, 
        sessionBranchId,
        fechaConsulta || null
      )
      
      if (resData?.exito) {
        setResumen(resData)
        
        // 3. Cargar Movimientos y Remesas Recibidas del día de esa caja en paralelo
        const [movsRes, remRes] = await Promise.allSettled([
          cajaService.obtenerMovimientosCaja(token, resData.id_caja),
          cajaService.obtenerRemesasRecibidasCaja(token, resData.id_caja),
        ])

        setMovimientos(movsRes.status === 'fulfilled' ? movsRes.value || [] : [])
        setRemesasRecibidas(remRes.status === 'fulfilled' ? remRes.value || [] : [])
      } else {
        setResumen(null)
        setMovimientos([])
        setRemesasRecibidas([])
      }

      // 4. Cargar Conceptos Activos
      const conc = await cajaService.obtenerConceptos(token)
      setConceptos(conc || [])

    } catch (error) {
      console.error('Error cargando Gestión de Caja:', error)
      mostrarAlerta('Error cargando los datos de caja.')
    } finally {
      setCargando(false)
    }
  }, [token, canAudit, sessionBranchId, fechaSeleccionada])

  useEffect(() => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      setCargando(false)
      return
    }

    if (token) {
      cargarDatos(cajaSeleccionadaId || null, fechaSeleccionada)
      // Verificar asistencia de hoy (RN-RH-06)
      asistenciaService
        .verificarAsistenciaCaja(token)
        .then((asis) => {
          if (asis?.success && !asis.tiene_entrada) {
            setSinEntradaHoy(true)
          } else {
            setSinEntradaHoy(false)
          }
        })
        .catch(() => {})
    }
  }, [token, rol, sessionBranchId, fechaSeleccionada, cajaSeleccionadaId, cargarDatos])

  const handleCambioCajaAuditoria = (e) => {
    const val = e.target.value
    setCajaSeleccionadaId(val)
  }

  const handleCambioFecha = (e) => {
    const nuevaFecha = e.target.value || limaHoy
    setFechaSeleccionada(nuevaFecha)
  }

  // Determinar si la caja está bloqueada por un turno pendiente de fecha anterior (RN-CAJ-05)
  const esCajaPendienteBloqueo = Boolean(
    resumen &&
      resumen.estado === 'ABIERTA' &&
      resumen.es_caja_hoy === false &&
      resumen.es_mi_caja &&
      esFechaHoy
  )

  // Solo se permite operar si existe caja ABIERTA de hoy y el titular es el usuario en sesión (RN-CAJ-06 / 3.3)
  const puedeOperarCaja = Boolean(
    resumen &&
      resumen.estado === 'ABIERTA' &&
      resumen.es_caja_hoy !== false &&
      esFechaHoy &&
      resumen.es_mi_caja
  )

  const abrirModal = (naturaleza) => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      return
    }

    if (!puedeOperarCaja) {
      mostrarAlerta('Modo solo lectura: no se pueden registrar movimientos en cajas cerradas, de otras fechas o en modo auditoría.', 'warning')
      return
    }

    setNaturalezaFiltro(naturaleza)
    setModalVisible(true)
  }

  const handleGuardadoExitoso = (mensaje) => {
    mostrarAlerta(mensaje, 'success')
    cargarDatos(cajaSeleccionadaId || null, fechaSeleccionada)
  }

  const handleCierreExitoso = (datosCierre) => {
    mostrarAlerta(
      `Caja cerrada exitosamente. Resultado: ${datosCierre.tipo_diferencia} (${formatMoneySoles(datosCierre.diferencia)})`,
      'success'
    )
    setCajaSeleccionadaId('')
    cargarDatos(null, fechaSeleccionada)
  }

  const solicitarAnulacion = (row) => {
    setModalConfirmacion({ visible: true, row, motivo: '' })
  }

  const confirmarAnular = async () => {
    const { row, motivo } = modalConfirmacion
    if (!row?.id_movimiento_caja) return

    try {
      setModalConfirmacion({ visible: false, row: null, motivo: '' })
      
      let data
      if (row.id_transaccion_agente) {
        data = await cajaService.anularTrasladoAgente(token, row.id_movimiento_caja, motivo)
      } else if (row.id_movimiento_vinculado) {
        data = await cajaService.anularTrasladoSucursales(token, row.id_movimiento_caja, motivo)
      } else {
        data = await cajaService.anularMovimiento(token, row.id_movimiento_caja, motivo)
      }
      
      if (data?.exito) {
        mostrarAlerta(data.mensaje || 'Movimiento anulado correctamente.', 'success')
        cargarDatos(cajaSeleccionadaId || null, fechaSeleccionada)
      } else {
        mostrarAlerta(data?.mensaje || 'No se pudo anular el movimiento.', 'danger')
      }
    } catch (error) {
      console.error('Error anulando:', error)
      mostrarAlerta(error.message || 'Error al intentar anular el movimiento.', 'danger')
    }
  }

  // Cálculo exacto en centavos enteros del total de remesas recibidas no anuladas (RN-FIN-01)
  const totalRemesasCentavos = remesasRecibidas.reduce((acc, r) => {
    if (r.estado === 'ANULADA') return acc
    const montoTotal = Number(r.monto_total ?? 0)
    return acc + Math.round(montoTotal * 100)
  }, 0)
  const totalRemesasRecibidas = Number((totalRemesasCentavos / 100).toFixed(2))

  // Si el backend ya devuelve ingresos_remesas se usa resumen.ingresos y resumen.saldo_actual;
  // en caso contrario (antes de actualizar el SP en BD), se suma localmente en centavos enteros
  const spTieneRemesasIntegradas = resumen && resumen.ingresos_remesas !== undefined
  const totalIngresosCalculado = resumen
    ? spTieneRemesasIntegradas
      ? Number(resumen.ingresos || 0)
      : Number(((Math.round(Number(resumen.ingresos || 0) * 100) + totalRemesasCentavos) / 100).toFixed(2))
    : 0
  const saldoActualCalculado = resumen
    ? spTieneRemesasIntegradas
      ? Number(resumen.saldo_sistema ?? resumen.saldo_actual ?? 0)
      : Number(((Math.round(Number(resumen.saldo_actual || 0) * 100) + totalRemesasCentavos) / 100).toFixed(2))
    : 0

  // Cálculos exactos en centavos enteros para cajas CERRADAS (punto 3.2: mostrar ambos saldos e indicar sobrante/faltante)
  const esCajaCerrada = Boolean(resumen && resumen.estado === 'CERRADA')
  const saldoFinalContado = esCajaCerrada
    ? Number(resumen.saldo_final ?? resumen.saldo_actual ?? 0)
    : saldoActualCalculado
  const diferenciaCierreCentavos = esCajaCerrada
    ? resumen.diferencia !== undefined && resumen.diferencia !== null
      ? Math.round(Number(resumen.diferencia) * 100)
      : Math.round(saldoFinalContado * 100) - Math.round(saldoActualCalculado * 100)
    : 0
  const diferenciaCierre = Number((diferenciaCierreCentavos / 100).toFixed(2))
  const tipoDiferenciaCierre = esCajaCerrada
    ? resumen.tipo_diferencia ||
      (diferenciaCierreCentavos === 0
        ? 'CUADRADO'
        : diferenciaCierreCentavos > 0
          ? 'SOBRANTE'
          : 'FALTANTE')
    : null

  const columnas = [
    {
      name: 'Hora',
      selector: row => new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      width: '85px',
      compact: true,
    },
    {
      name: 'Naturaleza',
      selector: row => row.monto_ingreso != null ? 'INGRESO' : 'EGRESO',
      cell: row => {
        const esIngreso = row.monto_ingreso != null;
        return (
          <CBadge color={esIngreso ? 'success' : 'danger'}>
            {esIngreso ? 'INGRESO' : 'EGRESO'}
          </CBadge>
        )
      },
      width: '100px',
      compact: true,
    },
    {
      name: 'Concepto / Descripción',
      selector: row => row.id_concepto,
      cell: row => {
        const nombreConcepto = conceptos.find(c => c.id_concepto === row.id_concepto)?.nombre || 'Movimiento sin concepto';
        return (
          <div className="py-1">
            <div className={`fw-bold ${row.estado === 'ANULADO' ? 'text-decoration-line-through text-muted' : ''}`}>{nombreConcepto}</div>
            <div className="small text-muted">{row.descripcion}</div>
            {row.estado === 'ANULADO' && <div className="small text-danger fw-bold mt-1">ANULADO</div>}
          </div>
        )
      },
      minWidth: '180px',
      wrap: true,
    },
    {
      name: 'Responsable',
      selector: row => row.responsable,
      minWidth: '110px',
      wrap: true,
    },
    {
      name: 'Monto',
      selector: row => row.monto_ingreso != null ? row.monto_ingreso : row.monto_salida,
      cell: row => {
        const esIngreso = row.monto_ingreso != null;
        const monto = parseFloat(esIngreso ? row.monto_ingreso : row.monto_salida);
        return (
          <span className={`fw-bold text-nowrap ${row.estado === 'ANULADO' ? 'text-muted text-decoration-line-through' : (esIngreso ? 'text-success' : 'text-danger')}`}>
            {esIngreso ? '+ ' : '- '}{formatMoneySoles(Math.abs(monto))}
          </span>
        )
      },
      width: '125px',
      right: true,
    },
    {
      name: 'Acción',
      cell: row => {
        const esHoy = new Date(row.created_at).toDateString() === new Date().toDateString()
        const estaActivo = row.estado !== 'ANULADO'
        
        if (puedeOperarCaja && esHoy && estaActivo) {
          return (
            <CButton color="danger" variant="ghost" size="sm" onClick={() => solicitarAnulacion(row)} title="Anular Movimiento">
              <CIcon icon={cilTrash} />
            </CButton>
          )
        }
        return <span className="small text-muted fst-italic">N/A</span>
      },
      width: '75px',
      center: true
    }
  ]

  const columnasRemesas = [
    {
      name: 'Código',
      selector: row => row.codigo,
      sortable: true,
      width: '105px',
      compact: true,
      cell: row => (
        <div>
          <strong className={row.estado === 'ANULADA' ? 'text-decoration-line-through text-muted' : ''}>
            {row.codigo || '-'}
          </strong>
          {row.estado === 'ANULADA' && (
            <div className="mt-1">
              <CBadge color="danger" className="small">ANULADA</CBadge>
            </div>
          )}
        </div>
      ),
    },
    {
      name: 'Destino',
      selector: row => row.destino,
      sortable: true,
      minWidth: '110px',
      wrap: true,
    },
    {
      name: 'Fecha Registro',
      selector: row => row.fecha_registro,
      sortable: true,
      width: '130px',
      compact: true,
      cell: row => {
        if (!row.fecha_registro) return '-'
        const fechaObj = new Date(row.fecha_registro)
        return (
          <div className="small">
            <div>{fechaObj.toLocaleDateString()}</div>
            <div className="text-muted">{fechaObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        )
      },
    },
    {
      name: 'Beneficiario',
      selector: row => row.beneficiario,
      sortable: true,
      minWidth: '135px',
      wrap: true,
    },
    {
      name: 'Remitente',
      selector: row => row.remitente,
      sortable: true,
      minWidth: '135px',
      wrap: true,
    },
    {
      name: 'Registrado Por',
      selector: row => row.creado_por_nombre || '',
      sortable: true,
      minWidth: '135px',
      cell: row => {
        const rol = (row.creado_por_rol || '').toUpperCase()
        const esAdminOSupervisor = rol === 'ADMIN' || rol === 'SUPERVISOR'

        return (
          <div className="py-1">
            {esAdminOSupervisor ? (
              <div>
                <CBadge color={rol === 'ADMIN' ? 'danger' : 'warning'} className="text-dark small me-1" style={{ fontSize: '0.68rem' }}>
                  <i className="bi bi-shield-exclamation me-1"></i>
                  {rol}
                </CBadge>
                <span className="small d-block text-truncate fw-semibold text-body" title={row.creado_por_nombre}>
                  {row.creado_por_nombre || 'Admin/Sup'}
                </span>
              </div>
            ) : (
              <span className="small text-body-secondary d-block text-truncate" title={row.creado_por_nombre}>
                <i className="bi bi-person me-1"></i>
                {row.creado_por_nombre || 'Cajero'}
              </span>
            )}
          </div>
        )
      },
    },
    {
      name: 'Monto Total',
      selector: row => Number(row.monto_total || 0),
      sortable: true,
      width: '125px',
      right: true,
      cell: row => {
        const esAnulada = row.estado === 'ANULADA'
        const montoTotal = Number(row.monto_total || 0)
        return (
          <span className={`fw-bold text-nowrap ${esAnulada ? 'text-muted text-decoration-line-through' : 'text-success'}`}>
            + {formatMoneySoles(Math.abs(montoTotal))}
          </span>
        )
      },
    },
  ]

  if (cargando && !resumen) {
    return <div className="text-center mt-5"><CSpinner color="primary" /></div>
  }

  return (
    <>
      {/* Alerta Global del Módulo */}
      <CAlert 
        color={alerta.color} 
        dismissible 
        visible={alerta.visible} 
        onClose={() => setAlerta({ ...alerta, visible: false })}
        className="mb-4 shadow-sm"
      >
        {alerta.mensaje}
      </CAlert>

      {/* Alerta Preventiva de Asistencia Pendiente (RN-RH-06) */}
      {sinEntradaHoy && esFechaHoy && (
        <CAlert color="warning" className="d-flex align-items-center mb-3 shadow-sm border-warning">
          <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
          <div className="flex-grow-1">
            <strong>Aviso de Asistencia (RN-RH-06):</strong> Aún no has registrado tu <strong>ENTRADA</strong> de hoy en el sistema.
            Puedes registrarla rápidamente desde el botón de la barra superior o en <a href="#/rh/marcaciones" className="alert-link">Mis Marcaciones</a>.
          </div>
        </CAlert>
      )}

      {/* Barra de Auditoría para Administradores y Supervisores (A2) */}
      {canAudit && (
        <CardGenerico className="mb-3 border shadow-sm">
          <CCardBody className="py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <CBadge color="info" className="p-2 text-dark fw-bold">
                <CIcon icon={cilSearch} className="me-1" /> AUDITORÍA DE SEDE
              </CBadge>
              <span className="small text-muted fw-semibold">
                Sucursal: <strong>{sucursal || 'Sede actual'}</strong>
              </span>
            </div>

            <div className="d-flex align-items-center gap-2" style={{ minWidth: '320px' }}>
              <span className="small fw-semibold text-nowrap">Consultar Caja:</span>
              <CFormSelect 
                size="sm" 
                value={cajaSeleccionadaId} 
                onChange={handleCambioCambio => handleCambioCajaAuditoria(handleCambioCambio)}
                className="fw-bold text-primary"
              >
                <option value="">⭐ Mi Caja Personal</option>
                {cajasSucursal.map((c) => (
                  <option key={c.id_caja} value={c.id_caja}>
                    {c.es_mi_caja ? '⭐ ' : '👤 '}
                    {c.nombre_cajero} ({c.rol_cajero}) — S/ {formatMoneySoles(c.saldo_actual)}
                  </option>
                ))}
              </CFormSelect>
            </div>
          </CCardBody>
        </CardGenerico>
      )}

      {/* Banner de Modo Auditoría si se está visualizando la caja de otro usuario */}
      {resumen && !resumen.es_mi_caja && (
        <CAlert color="info" className="d-flex align-items-center mb-3 shadow-sm border border-info">
          <CIcon icon={cilUser} size="xl" className="me-2 text-info" />
          <div className="flex-grow-1">
            <strong>Modo Auditoría Activo:</strong> Estás visualizando la caja de{' '}
            <strong>{resumen.nombre_cajero}</strong> en <strong>{resumen.nombre_sucursal}</strong>.
            <span className="d-block small text-muted">
              Las operaciones de ingreso, egreso directo y cierre de turno están restringidas exclusivamente al titular de la caja.
            </span>
          </div>
        </CAlert>
      )}

      {/* Si el operador tiene una caja abierta de fecha anterior, BLOQUEO COMPLETO DEL MÓDULO (RN-CAJ-05) */}
      {esCajaPendienteBloqueo ? (
        <CardGenerico className="border-warning shadow mb-4">
          <CCardHeader className="bg-warning text-dark py-3">
            <div className="d-flex align-items-center">
              <CIcon icon={cilWarning} size="xl" className="me-2" />
              <strong className="fs-5">Módulo de Caja Bloqueado — Turno Pendiente de Cierre</strong>
            </div>
          </CCardHeader>
          <CCardBody className="p-4 text-center">
            <div className="mb-3 text-warning">
              <CIcon icon={cilLockLocked} size="3xl" />
            </div>
            <h4 className="fw-bold text-danger mb-2">
              Se detectó una caja abierta del día anterior
            </h4>
            <p className="text-muted fs-6 mx-auto" style={{ maxWidth: '650px' }}>
              Esta caja fue aperturada el <strong>{new Date(resumen.fecha_apertura).toLocaleDateString()}</strong> a las{' '}
              <strong>{new Date(resumen.fecha_apertura).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>.
              <br />
              Por estricta política de cuadre y trazabilidad, <strong>no se permite registrar nuevos movimientos ni aperturar caja hoy</strong> hasta realizar el arqueo físico y cierre de la jornada anterior.
            </p>

            <CardGenerico className="p-3 rounded border my-4 mx-auto" style={{ maxWidth: '600px' }}>
              <CRow className="g-2 text-center">
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Saldo Inicial</div>
                  <div className="fw-bold">{formatMoneySoles(resumen.saldo_inicial)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Ingresos</div>
                  <div className="fw-bold text-success">+ {formatMoneySoles(totalIngresosCalculado)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Egresos</div>
                  <div className="fw-bold text-danger">- {formatMoneySoles(resumen.egresos)}</div>
                </CCol>
                <CCol xs={6} md={3}>
                  <div className="text-muted small">Saldo Teórico Físico</div>
                  <div className="fw-bold text-primary fs-6">{formatMoneySoles(saldoActualCalculado)}</div>
                </CCol>
              </CRow>
            </CardGenerico>

            <div className="d-flex justify-content-center gap-3">
              <CButton 
                color="danger" 
                size="lg" 
                className="fw-bold px-4 py-2 shadow-sm text-white"
                onClick={() => setModalCierreVisible(true)}
              >
                <CIcon icon={cilLockLocked} className="me-2" />
                Realizar Arqueo y Cerrar Caja Anterior
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      ) : (
        <>
          {/* 4 Tarjetas Superiores de Saldos (actualizadas también al consultar fechas pasadas / cajas cerradas) */}
          <CRow className="mb-2 g-2">
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-info">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Saldo Inicial</div>
                  <div className="fs-5 fw-bold">{formatMoneySoles(resumen ? resumen.saldo_inicial : 0)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-success">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Total Ingresos</div>
                  <div className="fs-5 fw-bold text-success">+ {formatMoneySoles(resumen ? totalIngresosCalculado : 0)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-danger">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Total Egresos</div>
                  <div className="fs-5 fw-bold text-danger">- {formatMoneySoles(resumen ? resumen.egresos : 0)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              {esCajaCerrada ? (
                /* 4ta Tarjeta en Cajas Cerradas: Muestra tanto el Saldo Físico Contado como el Saldo del Sistema e indica si hubo sobrante/faltante (punto 3.2) */
                <CardGenerico className="h-100 bg-primary text-white shadow-sm">
                  <CCardBody className="p-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <div className="small text-uppercase fw-semibold opacity-75" style={{ fontSize: '0.68rem' }}>
                          Físico Contado (Final)
                        </div>
                        <div className="fs-5 fw-bold lh-1 mt-1">
                          {formatMoneySoles(saldoFinalContado)}
                        </div>
                      </div>
                      <div className="text-end">
                        <div className="small text-uppercase fw-semibold opacity-75" style={{ fontSize: '0.68rem' }}>
                          Saldo Sistema
                        </div>
                        <div className="fw-semibold small mt-1">
                          {formatMoneySoles(saldoActualCalculado)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 pt-1 border-top border-white border-opacity-25 d-flex justify-content-between align-items-center">
                      <span style={{ fontSize: '0.7rem' }} className="opacity-75">
                        Arqueo de Cierre:
                      </span>
                      {tipoDiferenciaCierre === 'CUADRADO' && (
                        <CBadge color="success" className="small">
                          ✓ Cuadrado (S/ 0.00)
                        </CBadge>
                      )}
                      {tipoDiferenciaCierre === 'SOBRANTE' && (
                        <CBadge color="warning" className="text-dark small">
                          ▲ Sobrante (+ {formatMoneySoles(Math.abs(diferenciaCierre))})
                        </CBadge>
                      )}
                      {tipoDiferenciaCierre === 'FALTANTE' && (
                        <CBadge color="danger" className="small">
                          ▼ Faltante (- {formatMoneySoles(Math.abs(diferenciaCierre))})
                        </CBadge>
                      )}
                    </div>
                  </CCardBody>
                </CardGenerico>
              ) : (
                <CardGenerico className="h-100 bg-primary text-white shadow-sm">
                  <CCardBody className="p-2">
                    <div className="small text-uppercase fw-semibold opacity-75" style={{fontSize: '0.75rem'}}>Saldo Físico Estimado</div>
                    <div className="fs-4 fw-bold">{formatMoneySoles(resumen ? saldoActualCalculado : 0)}</div>
                  </CCardBody>
                </CardGenerico>
              )}
            </CCol>
          </CRow>

          {/* Barra Superior General de Controles Operativos de Caja (con Selector de Fechas y Botón de COffcanvas) */}
          <CardGenerico className="mb-3 shadow-sm">
            <CCardBody className="py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <strong>Operaciones de Caja</strong>
                {resumen ? (
                  <>
                    <CBadge color={resumen.es_mi_caja ? 'primary' : 'info'} className="small">
                      {resumen.es_mi_caja ? `Mi Caja (${resumen.nombre_cajero})` : `Caja: ${resumen.nombre_cajero}`}
                    </CBadge>
                    <CBadge color={resumen.estado === 'ABIERTA' ? 'success' : 'secondary'} className="small">
                      {resumen.estado === 'ABIERTA' ? 'ABIERTA' : 'CERRADA (SOLO LECTURA)'}
                    </CBadge>
                  </>
                ) : (
                  <CBadge color="secondary" className="small">
                    SIN APERTURA ({fechaSeleccionada.split('-').reverse().join('/')})
                  </CBadge>
                )}
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                {/* Selector de fechas para visualizar caja de otras fechas (siempre activo) */}
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-muted fw-semibold text-nowrap">Fecha:</span>
                  <CFormInput
                    type="date"
                    size="sm"
                    value={fechaSeleccionada}
                    max={limaHoy}
                    onChange={handleCambioFecha}
                    style={{ width: '142px' }}
                    title="Seleccionar fecha para visualizar caja"
                  />
                </div>

                {/* Botón para abrir el COffcanvas de Resumen Mensual de Cajas Cerradas (siempre activo) */}
                <CButton
                  color="info"
                  size="sm"
                  className="text-white fw-semibold"
                  onClick={() => setHistorialMesVisible(true)}
                  title="Ver resumen de cajas del mes"
                >
                  <CIcon icon={cilCalendar} className="me-1" /> Cajas del Mes
                </CButton>

                <CButton 
                  color="success" 
                  size="sm" 
                  className="text-white" 
                  onClick={() => abrirModal('INGRESO')}
                  disabled={!puedeOperarCaja}
                  title={!puedeOperarCaja ? 'Modo solo lectura: disponible únicamente en caja abierta del día actual' : ''}
                >
                  <CIcon icon={cilPlus} className="me-1" /> Nuevo Ingreso
                </CButton>
                <CButton 
                  color="danger" 
                  size="sm" 
                  className="text-white" 
                  onClick={() => abrirModal('EGRESO')}
                  disabled={!puedeOperarCaja}
                  title={!puedeOperarCaja ? 'Modo solo lectura: disponible únicamente en caja abierta del día actual' : ''}
                >
                  <CIcon icon={cilMinus} className="me-1" /> Nuevo Egreso
                </CButton>
                <CButton 
                  color="dark" 
                  size="sm" 
                  className="text-white" 
                  onClick={() => setModalCierreVisible(true)}
                  disabled={!puedeOperarCaja}
                  title={!puedeOperarCaja ? 'Modo solo lectura: disponible únicamente en caja abierta del día actual' : ''}
                >
                  <CIcon icon={cilLockLocked} className="me-1" /> Cerrar Caja
                </CButton>
              </div>
            </CCardBody>
          </CardGenerico>

          {/* Si es hoy y el cajero aún no ha abierto ni cerrado caja hoy, mostrar invitación a aperturar */}
          {!resumen && esFechaHoy ? (
            <CardGenerico className="text-center p-5 mb-4 shadow-sm">
              <CCardBody>
                <div className="mb-3 text-danger">
                  <CIcon icon={cilLockLocked} size="3xl" />
                </div>
                <h4 className="text-danger fw-bold">No tienes una caja abierta hoy en esta sucursal</h4>
                <p className="text-muted fs-6">
                  Sucursal actual: <strong className="text-primary">{sucursal || 'Sede seleccionada'}</strong>.
                  <br />
                  Debes aperturar tu turno antes de gestionar movimientos de efectivo hoy, o usa el selector de fecha / botón <strong>Cajas del Mes</strong> arriba para consultar tu historial.
                </p>
                <CButton color="primary" className="fw-bold px-4 py-2" onClick={() => navigate('/caja/apertura')}>
                  Ir a Apertura de Caja
                </CButton>
              </CCardBody>
            </CardGenerico>
          ) : (
            /* Ambas tablas una al lado de la otra de forma vertical (50% / 50% en pantallas grandes) */
            <CRow className="g-3 align-items-stretch">
              <CCol xs={12} lg={6}>
                <CardGenerico className="h-100 shadow-sm">
                  <CCardHeader className="d-flex justify-content-between align-items-center py-2">
                    <strong>Libro Diario de Movimientos</strong>
                    <CBadge color="secondary" className="small">
                      {movimientos.length} {movimientos.length === 1 ? 'registro' : 'registros'}
                    </CBadge>
                  </CCardHeader>
                  <CCardBody className="p-2">
                    <DataTableGenerico
                      columns={columnas}
                      data={movimientos}
                      pagination
                      buscador
                      dense
                      noDataText={
                        resumen
                          ? 'No hay movimientos registrados en este turno.'
                          : 'No hubo apertura de caja en la fecha seleccionada.'
                      }
                    />
                  </CCardBody>
                </CardGenerico>
              </CCol>

              <CCol xs={12} lg={6}>
                <CardGenerico className="h-100 shadow-sm">
                  <CCardHeader className="d-flex justify-content-between align-items-center py-2">
                    <strong>Remesas Recibidas en el Día</strong>
                    <div className="d-flex align-items-center gap-2">
                      <CBadge color="secondary" className="small">
                        {remesasRecibidas.length} {remesasRecibidas.length === 1 ? 'remesa' : 'remesas'}
                      </CBadge>
                      <CBadge color="success" className="small">
                        Total Recibido: {formatMoneySoles(totalRemesasRecibidas)}
                      </CBadge>
                    </div>
                  </CCardHeader>
                  <CCardBody className="p-2">
                    <DataTableGenerico
                      columns={columnasRemesas}
                      data={remesasRecibidas}
                      pagination
                      buscador
                      dense
                      noDataText={
                        resumen
                          ? 'No hay remesas recibidas en el día para esta caja.'
                          : 'No hubo apertura de caja en la fecha seleccionada.'
                      }
                    />
                  </CCardBody>
                </CardGenerico>
              </CCol>
            </CRow>
          )}
        </>
      )}

      {/* Panel Lateral (COffcanvas) con Resumen Mensual de Cajas Cerradas */}
      <PanelHistorialCajasMes
        visible={historialMesVisible}
        setVisible={setHistorialMesVisible}
        token={token}
        fechaSeleccionada={fechaSeleccionada}
        idSucursal={sessionBranchId}
        idCajaReferencia={cajaSeleccionadaId || null}
        nombreSucursal={resumen?.nombre_sucursal || sucursal}
        nombreCajero={resumen?.nombre_cajero || nombreCajeroSesion}
      />

      {/* Panel Lateral para Registrar Ingreso/Egreso */}
      <PanelMovimientosCaja
        visible={modalVisible}
        setVisible={setModalVisible}
        naturalezaFiltro={naturalezaFiltro}
        conceptos={conceptos}
        token={token}
        onGuardadoExitoso={handleGuardadoExitoso}
        mostrarAlerta={mostrarAlerta}
      />

      {/* Modal de Cierre de Caja / Arqueo Ciego */}
      <ModalCierreCaja
        visible={modalCierreVisible}
        setVisible={setModalCierreVisible}
        idCaja={resumen?.id_caja}
        idSucursal={sessionBranchId}
        token={token}
        onCierreExitoso={handleCierreExitoso}
        esCajaPendiente={esCajaPendienteBloqueo}
        onPostCierre={() => {
          if (esCajaPendienteBloqueo) {
            navigate('/caja/apertura')
          }
        }}
      />

      {/* Modal de Confirmación de Anulación con Motivo */}
      <CModal visible={modalConfirmacion.visible} onClose={() => setModalConfirmacion({ visible: false, row: null, motivo: '' })} alignment="center">
        <CModalHeader className="bg-danger text-white border-0">
          <CModalTitle className="d-flex align-items-center fw-bold">
            <CIcon icon={cilWarning} size="xl" className="me-2 text-white" />
            {modalConfirmacion.row?.id_transaccion_agente
              ? 'Confirmar Anulación de Traslado a Agente'
              : modalConfirmacion.row?.id_movimiento_vinculado
                ? 'Confirmar Anulación de Traslado entre Sucursales'
                : 'Confirmar Anulación de Movimiento'}
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="py-3">
          <h5 className="mb-2 fw-bold text-center">¿Estás completamente seguro?</h5>
          <p className="text-medium-emphasis mb-3 text-center small">
            {modalConfirmacion.row?.id_transaccion_agente ? (
              <>
                Este egreso corresponde a un <strong>Traslado a Agente Bancario</strong>. Al anularlo, se anulará la transacción en el agente y se descontará el efectivo ingresado a su saldo en ventanilla.
              </>
            ) : modalConfirmacion.row?.id_movimiento_vinculado ? (
              <>
                Este egreso corresponde a un <strong>Traslado entre Sucursales</strong>. Al anularlo, se anulará automáticamente en cadena el movimiento de ingreso generado en la sucursal de destino.
              </>
            ) : (
              <>
                Esta acción es irreversible. El movimiento será marcado como <strong>ANULADO</strong> y el saldo de la caja se recalculará automáticamente.
              </>
            )}
          </p>
          <div>
            <CFormLabel className="small fw-semibold text-muted">Motivo de Anulación (Opcional):</CFormLabel>
            <CFormInput
              type="text"
              placeholder="Ej: Error de digitación, cancelación de operación..."
              value={modalConfirmacion.motivo}
              onChange={(e) => setModalConfirmacion(prev => ({ ...prev, motivo: e.target.value }))}
            />
          </div>
        </CModalBody>
        <CModalFooter className="border-0 justify-content-center">
          <CButton color="secondary" onClick={() => setModalConfirmacion({ visible: false, row: null, motivo: '' })}>
            Cancelar
          </CButton>
          <CButton color="danger" className="text-white fw-bold" onClick={confirmarAnular}>
            Sí, anular movimiento
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal de advertencia de sucursal para administradores */}
      <ModalAdvertenciaSucursal
        visible={modalSucursalVisible}
        setVisible={setModalSucursalVisible}
      />
    </>
  )
}

export default GestionCaja
