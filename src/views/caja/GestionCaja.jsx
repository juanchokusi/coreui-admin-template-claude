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
import { cilPlus, cilMinus, cilTrash, cilWarning, cilLockLocked, cilSearch, cilUser } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'
import { formatMoneySoles } from '../../utils/validaciones'
import PanelMovimientosCaja from './PanelMovimientosCaja'
import ModalCierreCaja from './ModalCierreCaja'

const GestionCaja = () => {
  const { token, rol, id_sucursal: sessionBranchId, sucursal } = useSession()
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  
  // Advertencia Sucursal (Admin sin sucursal seleccionada)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  
  // Estados de Resumen de Caja Activa
  const [resumen, setResumen] = useState(null)
  
  // Estados de Auditoría para Admin y Supervisor
  const canAudit = rol === 'ADMIN' || rol === 'SUPERVISOR'
  const [cajasSucursal, setCajasSucursal] = useState([])
  const [cajaSeleccionadaId, setCajaSeleccionadaId] = useState('')

  // Estados de Movimientos
  const [movimientos, setMovimientos] = useState([])
  const [conceptos, setConceptos] = useState([])
  
  // Estados del Panel Lateral (Offcanvas)
  const [modalVisible, setModalVisible] = useState(false)
  const [naturalezaFiltro, setNaturalezaFiltro] = useState('INGRESO')

  // Estado del Modal de Cierre de Caja
  const [modalCierreVisible, setModalCierreVisible] = useState(false)

  // Mensajes de alerta y confirmación
  const [alerta, setAlerta] = useState({ visible: false, color: 'danger', mensaje: '' })
  const [modalConfirmacion, setModalConfirmacion] = useState({ visible: false, row: null, motivo: '' })

  const mostrarAlerta = (mensaje, color = 'danger') => {
    setAlerta({ visible: true, color, mensaje })
    setTimeout(() => setAlerta(prev => ({ ...prev, visible: false })), 5000)
  }

  const cargarDatos = useCallback(async (idCajaAuditar = null) => {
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

      // 2. Obtener Resumen de la caja activa (filtrado estrictamente por la sucursal de la sesión)
      const resData = await cajaService.obtenerResumenCajaActiva(
        token, 
        idCajaAuditar ? Number(idCajaAuditar) : null, 
        sessionBranchId
      )
      
      if (resData?.exito) {
        setResumen(resData)
        
        // 3. Cargar Movimientos de esa caja
        const movs = await cajaService.obtenerMovimientosCaja(token, resData.id_caja)
        setMovimientos(movs || [])
      } else {
        setResumen(null)
        setMovimientos([])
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
  }, [token, canAudit, sessionBranchId])

  useEffect(() => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      setCargando(false)
      return
    }

    if (token) {
      setCajaSeleccionadaId('')
      cargarDatos(null)
    }
  }, [token, rol, sessionBranchId, cargarDatos])

  const handleCambioCajaAuditoria = (e) => {
    const val = e.target.value
    setCajaSeleccionadaId(val)
    cargarDatos(val || null)
  }

  const abrirModal = (naturaleza) => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      return
    }

    if (resumen && !resumen.es_mi_caja) {
      mostrarAlerta('Estás en modo auditoría. Solo el titular puede registrar movimientos directos en su caja.', 'warning')
      return
    }

    setNaturalezaFiltro(naturaleza)
    setModalVisible(true)
  }

  const handleGuardadoExitoso = (mensaje) => {
    mostrarAlerta(mensaje, 'success')
    cargarDatos(cajaSeleccionadaId || null)
  }

  const handleCierreExitoso = (datosCierre) => {
    mostrarAlerta(
      `Caja cerrada exitosamente. Resultado: ${datosCierre.tipo_diferencia} (${formatMoneySoles(datosCierre.diferencia)})`,
      'success'
    )
    setCajaSeleccionadaId('')
    cargarDatos(null)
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
        cargarDatos(cajaSeleccionadaId || null)
      } else {
        mostrarAlerta(data?.mensaje || 'No se pudo anular el movimiento.', 'danger')
      }
    } catch (error) {
      console.error('Error anulando:', error)
      mostrarAlerta(error.message || 'Error al intentar anular el movimiento.', 'danger')
    }
  }

  const columnas = [
    {
      name: 'Hora',
      selector: row => new Date(row.created_at).toLocaleTimeString(),
      width: '100px'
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
      width: '120px'
    },
    {
      name: 'Concepto / Descripción',
      selector: row => row.id_concepto,
      cell: row => {
        const nombreConcepto = conceptos.find(c => c.id_concepto === row.id_concepto)?.nombre || 'Movimiento sin concepto';
        return (
          <div>
            <div className={`fw-bold ${row.estado === 'ANULADO' ? 'text-decoration-line-through text-muted' : ''}`}>{nombreConcepto}</div>
            <div className="small text-muted">{row.descripcion}</div>
            {row.estado === 'ANULADO' && <div className="small text-danger fw-bold mt-1">ANULADO</div>}
          </div>
        )
      },
      width: '250px'
    },
    {
      name: 'Responsable',
      selector: row => row.responsable,
    },
    {
      name: 'Monto',
      selector: row => row.monto_ingreso != null ? row.monto_ingreso : row.monto_salida,
      cell: row => {
        const esIngreso = row.monto_ingreso != null;
        const monto = parseFloat(esIngreso ? row.monto_ingreso : row.monto_salida);
        return (
          <span className={`fw-bold ${row.estado === 'ANULADO' ? 'text-muted text-decoration-line-through' : (esIngreso ? 'text-success' : 'text-danger')}`}>
            {esIngreso ? '+ ' : '- '}{formatMoneySoles(Math.abs(monto))}
          </span>
        )
      },
      width: '150px'
    },
    {
      name: 'Acción',
      cell: row => {
        const esHoy = new Date(row.created_at).toDateString() === new Date().toDateString()
        const estaActivo = row.estado !== 'ANULADO'
        
        if (esHoy && estaActivo) {
          return (
            <CButton color="danger" variant="ghost" size="sm" onClick={() => solicitarAnulacion(row)} title="Anular Movimiento">
              <CIcon icon={cilTrash} />
            </CButton>
          )
        }
        return <span className="small text-muted fst-italic">N/A</span>
      },
      width: '100px',
      center: true
    }
  ]

  if (cargando && !resumen) {
    return <div className="text-center mt-5"><CSpinner color="primary" /></div>
  }

  // Si no hay caja abierta del usuario y no hay cajas de otros cajeros para auditar:
  if (!resumen && (!canAudit || cajasSucursal.length === 0)) {
    return (
      <>
        <CardGenerico className="text-center p-5 shadow-sm">
          <CCardBody>
            <div className="mb-3 text-danger">
              <CIcon icon={cilLockLocked} size="3xl" />
            </div>
            <h3 className="text-danger fw-bold">No tienes una caja abierta en esta sucursal</h3>
            <p className="text-muted fs-6">
              Sucursal actual: <strong className="text-primary">{sucursal || 'Sede seleccionada'}</strong>.
              <br />
              Debes aperturar tu turno antes de gestionar los movimientos de efectivo en esta sede.
            </p>
            <CButton color="primary" className="fw-bold px-4 py-2" onClick={() => navigate('/caja/apertura')}>
              Ir a Apertura de Caja
            </CButton>
          </CCardBody>
        </CardGenerico>
        <ModalAdvertenciaSucursal
          visible={modalSucursalVisible}
          setVisible={setModalSucursalVisible}
        />
      </>
    )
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

      {/* Barra de Auditoría para Administradores y Supervisores (A2) */}
      {canAudit && (
        <CardGenerico className="mb-3 bg-light border shadow-sm">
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
            <strong>Modo Auditoría Activo:</strong> Estás visualizando la caja abierta de{' '}
            <strong>{resumen.nombre_cajero}</strong> en <strong>{resumen.nombre_sucursal}</strong>.
            <span className="d-block small text-muted">
              Las operaciones de ingreso, egreso directo y cierre de turno están restringidas exclusivamente al titular de la caja.
            </span>
          </div>
        </CAlert>
      )}

      {/* Si el operador tiene una caja abierta de fecha anterior, BLOQUEO COMPLETO DEL MÓDULO */}
      {resumen && resumen.es_caja_hoy === false && resumen.es_mi_caja ? (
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

            <div className="bg-light p-3 rounded border my-4 mx-auto" style={{ maxWidth: '600px' }}>
              <CRow className="g-2 text-center">
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Saldo Inicial</div>
                  <div className="fw-bold">{formatMoneySoles(resumen.saldo_inicial)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Ingresos</div>
                  <div className="fw-bold text-success">+ {formatMoneySoles(resumen.ingresos)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Egresos</div>
                  <div className="fw-bold text-danger">- {formatMoneySoles(resumen.egresos)}</div>
                </CCol>
                <CCol xs={6} md={3}>
                  <div className="text-muted small">Saldo Teórico Físico</div>
                  <div className="fw-bold text-primary fs-6">{formatMoneySoles(resumen.saldo_actual)}</div>
                </CCol>
              </CRow>
            </div>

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
      ) : !resumen ? (
        /* Si el usuario seleccionó "Mi Caja Personal" pero no tiene caja en esta sucursal, mostrar invitación a aperturar */
        <CardGenerico className="text-center p-4 mb-4 border-dashed shadow-sm">
          <CCardBody>
            <h5 className="text-danger fw-bold">No tienes una caja personal abierta en esta sucursal</h5>
            <p className="text-muted small mb-3">
              Puedes abrir tu caja para operar o seleccionar la caja de otro cajero arriba para auditar.
            </p>
            <CButton color="primary" size="sm" className="fw-bold" onClick={() => navigate('/caja/apertura')}>
              Aperturar Mi Caja
            </CButton>
          </CCardBody>
        </CardGenerico>
      ) : (
        <>
          <CRow className="mb-2">
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-info">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Saldo Inicial</div>
                  <div className="fs-5 fw-bold">{formatMoneySoles(resumen.saldo_inicial)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-success">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Total Ingresos</div>
                  <div className="fs-5 fw-bold text-success">+ {formatMoneySoles(resumen.ingresos)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              <CardGenerico className="h-100 border-start border-start-4 border-start-danger">
                <CCardBody className="p-2">
                  <div className="text-medium-emphasis small text-uppercase fw-semibold" style={{fontSize: '0.75rem'}}>Total Egresos</div>
                  <div className="fs-5 fw-bold text-danger">- {formatMoneySoles(resumen.egresos)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
            <CCol md={3}>
              <CardGenerico className="h-100 bg-primary text-white shadow-sm">
                <CCardBody className="p-2">
                  <div className="small text-uppercase fw-semibold opacity-75" style={{fontSize: '0.75rem'}}>Saldo Físico Estimado</div>
                  <div className="fs-4 fw-bold">{formatMoneySoles(resumen.saldo_actual)}</div>
                </CCardBody>
              </CardGenerico>
            </CCol>
          </CRow>

          <CardGenerico>
            <CCardHeader className="d-flex justify-content-between align-items-center py-2">
              <div className="d-flex align-items-center gap-2">
                <strong>Libro Diario de Movimientos</strong>
                <CBadge color={resumen.es_mi_caja ? 'primary' : 'info'} className="small">
                  {resumen.es_mi_caja ? `Mi Caja (${resumen.nombre_cajero})` : `Caja: ${resumen.nombre_cajero}`}
                </CBadge>
              </div>
              <div>
                <CButton 
                  color="success" 
                  size="sm" 
                  className="me-2 text-white" 
                  onClick={() => abrirModal('INGRESO')}
                  disabled={!resumen.es_mi_caja}
                  title={!resumen.es_mi_caja ? 'Solo el titular puede registrar ingresos' : ''}
                >
                  <CIcon icon={cilPlus} className="me-1" /> Nuevo Ingreso
                </CButton>
                <CButton 
                  color="danger" 
                  size="sm" 
                  className="me-2 text-white" 
                  onClick={() => abrirModal('EGRESO')}
                  disabled={!resumen.es_mi_caja}
                  title={!resumen.es_mi_caja ? 'Solo el titular puede registrar egresos' : ''}
                >
                  <CIcon icon={cilMinus} className="me-1" /> Nuevo Egreso
                </CButton>
                <CButton 
                  color="dark" 
                  size="sm" 
                  className="text-white" 
                  onClick={() => setModalCierreVisible(true)}
                  disabled={!resumen.es_mi_caja}
                  title={!resumen.es_mi_caja ? 'Solo el titular puede cerrar su caja' : ''}
                >
                  <CIcon icon={cilLockLocked} className="me-1" /> Cerrar Caja
                </CButton>
              </div>
            </CCardHeader>
            <CCardBody className="p-2">
              <DataTableGenerico
                columns={columnas}
                data={movimientos}
                pagination
                buscador
                dense
                noDataText="No hay movimientos registrados en este turno."
              />
            </CCardBody>
          </CardGenerico>
        </>
      )}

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
        esCajaPendiente={Boolean(resumen && resumen.es_caja_hoy === false && resumen.es_mi_caja)}
        onPostCierre={() => navigate('/caja/apertura')}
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
