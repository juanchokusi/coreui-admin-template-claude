import React, { useState, useEffect } from 'react'
import { 
  CBadge, CSpinner, CFormInput, CRow, CCol, CModal, CModalHeader, 
  CModalTitle, CModalBody, CModalFooter, CButton, CFormSelect 
} from '@coreui/react'
import DataTable from 'react-data-table-component'
import { useSelector } from 'react-redux'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { cilMoney, cilPrint, cilCloudUpload, cilCheckCircle } from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import GrupoBotonesAccion from '../../../components/common/GrupoBotonesAccion'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'
import VoucherUpload from '../../../components/VoucherUpload'

const TablaEntregaRemesas = ({ refreshKey }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  
  // Modales
  const [modalPagarVisible, setModalPagarVisible] = useState(false)
  const [remesaAPagar, setRemesaAPagar] = useState(null)
  const [fraccionSeleccionada, setFraccionSeleccionada] = useState('')
  const [procesandoPago, setProcesandoPago] = useState(false)

  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const [fraccionAImprimirId, setFraccionAImprimirId] = useState(null)

  const { token, id_sucursal } = useSession()
  const { currentShift: cajaActiva } = useSelector((state) => state)

  const clearAlert = () => {
    if (alertConfig.visible) {
      setAlertConfig(prev => ({ ...prev, visible: false }))
    }
  }

  // TODO: Reemplazar con el endpoint específico de "remesas pendientes de entrega"
  const cargarRemesasPendientes = async () => {
    try {
      setCargando(true)
      const data = await remesasService.listarRemesasDelDia(token) // Ajustar al endpoint de entrega
      // Filtramos solo las que se pueden cobrar (REGISTRADA o COBRADA_PARCIALMENTE)
      const pendientes = (data || []).filter(r => r.estado === 'REGISTRADA' || r.estado === 'COBRADA_PARCIALMENTE')
      
      // Usar la data que ya trae las fracciones
      setRemesas(pendientes)
    } catch (error) {
      console.error('Error cargando remesas para entrega:', error)
      setAlertConfig({ visible: true, color: 'danger', message: 'Error cargando remesas.' })
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (token) {
      cargarRemesasPendientes()
    }
  }, [token, refreshKey])

  const confirmarPago = async () => {
    if (!fraccionSeleccionada) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una fracción para pagar.' })
      return
    }

    try {
      setProcesandoPago(true)
      await remesasService.pagarFraccionRemesa(token, remesaAPagar.id_remesa, fraccionSeleccionada, cajaActiva?.id_caja_apertura, id_sucursal)
      
      setAlertConfig({ visible: true, color: 'success', message: 'Pago registrado exitosamente.' })
      setRemesaAImprimirId(remesaAPagar.id_remesa)
      setFraccionAImprimirId(fraccionSeleccionada)
      
      setModalPagarVisible(false)
      setRemesaAPagar(null)
      setFraccionSeleccionada('')
      setModalImprimirVisible(true)
      
      cargarRemesasPendientes()
    } catch (error) {
      setAlertConfig({ visible: true, color: 'danger', message: error.message || 'Error al procesar el pago.' })
    } finally {
      setProcesandoPago(false)
    }
  }

  const getBadgeColor = (estado) => {
    switch (estado) {
      case 'REGISTRADA': return 'warning'
      case 'COBRADA_PARCIALMENTE': return 'info'
      case 'COBRADA': return 'success'
      case 'ANULADA': return 'danger'
      default: return 'primary'
    }
  }

  if (cargando && remesas.length === 0) {
    return (
      <div className="text-center my-4">
        <CSpinner color="primary" />
      </div>
    )
  }

  const remesasFiltradas = remesas.filter((remesa) => {
    const termino = busqueda.toLowerCase()
    return (
      (remesa.codigo_remesa || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_nombre || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_dni || '').toLowerCase().includes(termino)
    )
  })

  const columns = [
    {
      name: 'Código',
      selector: (row) => row.codigo_remesa,
      sortable: true,
      width: '120px',
      cell: (row) => <strong>{row.codigo_remesa || '-'}</strong>,
    },
    {
      name: 'Beneficiario',
      selector: (row) => row.beneficiario_nombre,
      sortable: true,
      cell: (row) => (
        <div>
          <div className="fw-bold">{row.beneficiario_nombre}</div>
          <div className="small text-muted">Doc: {row.beneficiario_dni}</div>
        </div>
      ),
      wrap: true,
    },
    {
      name: 'Remitente',
      selector: (row) => row.remitente_nombre,
      sortable: true,
      cell: (row) => <span className="small">{row.remitente_nombre}</span>,
      wrap: true,
    },
    {
      name: 'Monto Total',
      selector: (row) => row.monto,
      sortable: true,
      right: true,
      cell: (row) => {
        const symbol = row.moneda === 'USD' ? '$' : 'S/'
        return (
          <div className="text-end">
            <span className="fw-bold">{symbol} {row.monto}</span>
          </div>
        )
      },
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      sortable: true,
      width: '150px',
      center: true,
      cell: (row) => <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>,
    },
    {
      name: 'Acciones',
      cell: (row) => {
        const accionesFila = [
          {
            id: 'pagar',
            icono: cilMoney, // Usamos cilMoney como equivalente a cobrar/pagar
            color: 'success',
            title: 'Entregar / Pagar',
            onClick: (data) => {
              clearAlert()
              setRemesaAPagar(data)
              // Seleccionamos la primera fracción pendiente por defecto
              const pendiente = data.fracciones?.find(f => f.estado === 'PENDIENTE')
              if (pendiente) setFraccionSeleccionada(pendiente.id_fraccion)
              setModalPagarVisible(true)
            },
          },
          {
            id: 'imprimir',
            icono: cilPrint,
            color: 'secondary',
            title: 'Imprimir Ticket de Entrega',
            onClick: (data) => {
              clearAlert()
              setRemesaAImprimirId(data.id_remesa)
              setFraccionAImprimirId(null)
              setModalImprimirVisible(true)
            },
          }
        ]
        return <GrupoBotonesAccion acciones={accionesFila} rowData={row} maxColumnas={2} />
      },
      width: '120px',
      center: true,
    },
  ]

  const customStyles = {
    headRow: {
      style: { backgroundColor: '#f8f9fa', color: '#768192', fontWeight: '600' },
    },
    cells: {
      style: { paddingTop: '8px', paddingBottom: '8px' },
    },
  }

  // Expanded component para ver las fracciones
  const ExpandedComponent = ({ data }) => {
    const symbol = data.moneda === 'USD' ? '$' : 'S/'
    return (
      <div className="p-3 bg-light border-bottom">
        <h6 className="mb-2">Detalle de Fracciones</h6>
        {data.fracciones && data.fracciones.length > 0 ? (
          <table className="table table-sm table-bordered mb-0" style={{ maxWidth: '400px' }}>
            <thead className="table-secondary">
              <tr>
                <th>Parte</th>
                <th className="text-end">Monto</th>
                <th className="text-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.fracciones.map((f, i) => (
                <tr key={i}>
                  <td>Parte {f.numero_parte}</td>
                  <td className="text-end">{symbol} {Number(f.monto).toFixed(2)}</td>
                  <td className="text-center">
                    <CBadge color={f.estado === 'PAGADA' ? 'success' : 'warning'}>
                      {f.estado}
                    </CBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <span className="text-muted small">No hay fracciones registradas.</span>
        )}
      </div>
    )
  }

  return (
    <>
      {alertConfig.visible && (
        <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
          {alertConfig.message}
        </AutoDismissAlert>
      )}

      <div className="mb-3">
        <CFormInput
          type="text"
          placeholder="Buscar remesa por código o beneficiario..."
          value={busqueda}
          onChange={(e) => {
            clearAlert()
            setBusqueda(e.target.value)
          }}
        />
      </div>

      <div className="border rounded bg-white">
        <DataTable
          columns={columns}
          data={remesasFiltradas}
          pagination
          paginationPerPage={10}
          customStyles={customStyles}
          highlightOnHover
          pointerOnHover
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          noDataComponent={
            <div className="p-4 text-center text-muted">
              No hay remesas pendientes de entrega.
            </div>
          }
          responsive
        />
      </div>

      {/* Modal Pagar Fracción */}
      <CModal
        visible={modalPagarVisible}
        onClose={() => !procesandoPago && setModalPagarVisible(false)}
        backdrop="static"
      >
        <CModalHeader>
          <CModalTitle>Entregar Remesa - {remesaAPagar?.codigo_remesa}</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="mb-3">Seleccione la fracción que desea entregar al beneficiario <strong>{remesaAPagar?.beneficiario_nombre}</strong>:</p>
          
          <CFormSelect 
            value={fraccionSeleccionada}
            onChange={(e) => setFraccionSeleccionada(e.target.value)}
            disabled={procesandoPago}
          >
            <option value="">-- Seleccione una fracción --</option>
            {remesaAPagar?.fracciones
              ?.filter(f => f.estado === 'PENDIENTE')
              .map(f => (
                <option key={f.id_fraccion} value={f.id_fraccion}>
                  Parte {f.numero_parte} - {remesaAPagar.moneda === 'USD' ? '$' : 'S/'} {Number(f.monto).toFixed(2)}
                </option>
            ))}
          </CFormSelect>

          {remesaAPagar?.fracciones?.length > 0 && (
            <div className="mt-4 pt-3 border-top">
              <h6>Resumen de Saldo:</h6>
              <ul className="list-unstyled mb-0">
                <li>Total Remesa: <strong>S/ {remesaAPagar.monto}</strong></li>
                <li>Por Cobrar (incluyendo esta parte): <strong>S/ {
                  remesaAPagar.fracciones
                    .filter(f => f.estado === 'PENDIENTE')
                    .reduce((sum, f) => sum + Number(f.monto), 0)
                    .toFixed(2)
                }</strong></li>
              </ul>
            </div>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalPagarVisible(false)} disabled={procesandoPago}>
            Cancelar
          </CButton>
          <CButton color="success" onClick={confirmarPago} disabled={procesandoPago || !fraccionSeleccionada}>
            {procesandoPago ? <CSpinner size="sm" /> : <><CIcon icon={cilCheckCircle} className="me-2" />Confirmar Pago</>}
          </CButton>
        </CModalFooter>
      </CModal>

      {modalImprimirVisible && (
        <ModalImprimirTicket
          visible={modalImprimirVisible}
          idRemesa={remesaAImprimirId}
          idFraccion={fraccionAImprimirId}
          onClose={() => setModalImprimirVisible(false)}
        />
      )}
    </>
  )
}

export default TablaEntregaRemesas
