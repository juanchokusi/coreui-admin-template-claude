import React, { useState, useEffect } from 'react'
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
  CForm,
  CFormLabel,
  CFormInput,
  CFormTextarea,
  CAlert
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilMinus, cilTrash, cilWarning } from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import ModalAdvertenciaSucursal from '../../components/common/ModalAdvertenciaSucursal'
import SelectGenerico from '../../components/common/SelectGenerico'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'
import { formatMoneySoles } from '../../utils/validaciones'
import PanelMovimientosCaja from './PanelMovimientosCaja'

const GestionCaja = () => {
  const { token, rol, id_sucursal: sessionBranchId } = useSession()
  const [cargando, setCargando] = useState(true)
  
  // Advertencia Sucursal (Admin)
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false)
  
  // Estados de Resumen
  const [resumen, setResumen] = useState(null)
  
  // Estados de Movimientos
  const [movimientos, setMovimientos] = useState([])
  const [conceptos, setConceptos] = useState([])
  
  // Estados del Panel Lateral (Offcanvas)
  const [modalVisible, setModalVisible] = useState(false)
  const [naturalezaFiltro, setNaturalezaFiltro] = useState('INGRESO')

  // Mensajes de alerta y confirmación
  const [alerta, setAlerta] = useState({ visible: false, color: 'danger', mensaje: '' })
  const [modalConfirmacion, setModalConfirmacion] = useState({ visible: false, idMovimiento: null })

  const mostrarAlerta = (mensaje, color = 'danger') => {
    setAlerta({ visible: true, color, mensaje })
    // Auto ocultar después de 5 segundos
    setTimeout(() => setAlerta(prev => ({ ...prev, visible: false })), 5000)
  }

  const cargarDatos = async () => {
    try {
      setCargando(true)
      
      // 1. Obtener Resumen de la caja activa
      const resData = await cajaService.obtenerResumenCajaActiva(token)
      
      if (resData.exito) {
        setResumen(resData)
        
        // 2. Cargar Movimientos de esa caja
        const movs = await cajaService.obtenerMovimientosCaja(token, resData.id_caja)
        setMovimientos(movs)
      } else {
        setResumen(null)
      }

      // 3. Cargar Conceptos Activos
      const conc = await cajaService.obtenerConceptos(token)
      setConceptos(conc)

    } catch (error) {
      console.error('Error cargando Gestión de Caja:', error)
      mostrarAlerta('Error cargando los datos de caja.')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      setCargando(false)
      return
    }

    if (token) cargarDatos()
  }, [token, rol, sessionBranchId])

  const abrirModal = (naturaleza) => {
    if (rol === 'ADMIN' && (sessionBranchId == 0 || sessionBranchId == '0')) {
      setModalSucursalVisible(true)
      return
    }

    setNaturalezaFiltro(naturaleza)
    setModalVisible(true)
  }

  const handleGuardadoExitoso = (mensaje) => {
    mostrarAlerta(mensaje, 'success')
    cargarDatos() // Recargar para actualizar saldos y tabla
  }

  const solicitarAnulacion = (id_movimiento) => {
    setModalConfirmacion({ visible: true, idMovimiento: id_movimiento })
  }

  const confirmarAnular = async () => {
    const { idMovimiento } = modalConfirmacion
    if (!idMovimiento) return

    try {
      setModalConfirmacion({ visible: false, idMovimiento: null })
      const data = await cajaService.anularMovimiento(token, idMovimiento)
      
      if (data.exito) {
        mostrarAlerta(data.mensaje || 'Movimiento anulado correctamente', 'success')
        cargarDatos()
      } else {
        mostrarAlerta(data.mensaje)
      }
    } catch (error) {
      console.error('Error anulando:', error)
      mostrarAlerta('Error al intentar anular el movimiento.')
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
        // Solo mostramos botón si es de hoy y NO está anulado
        const esHoy = new Date(row.created_at).toDateString() === new Date().toDateString()
        const estaActivo = row.estado !== 'ANULADO'
        
        if (esHoy && estaActivo) {
          return (
            <CButton color="danger" variant="ghost" size="sm" onClick={() => solicitarAnulacion(row.id_movimiento_caja)} title="Anular Movimiento">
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

  if (!resumen) {
    return (
      <>
        <CardGenerico className="text-center p-5">
          <CCardBody>
            <h3 className="text-danger">No tienes una caja abierta</h3>
            <p className="text-muted">Debes aperturar tu turno antes de gestionar la caja.</p>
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
          <strong>Libro Diario de Movimientos</strong>
          <div>
            <CButton color="success" size="sm" className="me-2 text-white" onClick={() => abrirModal('INGRESO')}>
              <CIcon icon={cilPlus} className="me-1" /> Nuevo Ingreso
            </CButton>
            <CButton color="danger" size="sm" className="text-white" onClick={() => abrirModal('EGRESO')}>
              <CIcon icon={cilMinus} className="me-1" /> Nuevo Egreso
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

      {/* Modal de Confirmación de Anulación */}
      <CModal visible={modalConfirmacion.visible} onClose={() => setModalConfirmacion({ visible: false, idMovimiento: null })} alignment="center">
        <CModalHeader className="bg-danger text-white border-0">
          <CModalTitle className="d-flex align-items-center fw-bold">
            <CIcon icon={cilWarning} size="xl" className="me-2 text-white" />
            Confirmar Anulación
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center py-4">
          <h5 className="mb-3 fw-bold">¿Estás completamente seguro?</h5>
          <p className="text-medium-emphasis mb-0">
            Esta acción es irreversible. El movimiento será marcado como <strong>ANULADO</strong> y el saldo de la caja se recalculará automáticamente.
          </p>
        </CModalBody>
        <CModalFooter className="border-0 justify-content-center">
          <CButton color="secondary" onClick={() => setModalConfirmacion({ visible: false, idMovimiento: null })}>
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
