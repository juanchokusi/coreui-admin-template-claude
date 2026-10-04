import React, { useState, useEffect } from 'react'
import { 
  CBadge, CSpinner, CFormInput, CRow, CCol, CModal, CModalHeader, 
  CModalTitle, CModalBody, CModalFooter, CButton, CFormSelect, CImage 
} from '@coreui/react'
import DataTableGenerico, { RenderCeldaMedia } from '../../../components/common/DataTableGenerico'
import { useSelector } from 'react-redux'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { cilMoney, cilPrint, cilCloudUpload, cilCheckCircle, cilFile, cilImage } from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'
import VoucherUpload from '../../../components/VoucherUpload'

const TablaEntregaRemesas = ({ refreshKey, idSucursalFiltro }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  
  // Modales
  const [modalPagarVisible, setModalPagarVisible] = useState(false)
  const [remesaAPagar, setRemesaAPagar] = useState(null)
  const [fraccionSeleccionada, setFraccionSeleccionada] = useState('')
  const [procesandoPago, setProcesandoPago] = useState(false)

  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const [fraccionAImprimirId, setFraccionAImprimirId] = useState(null)

  const [modalVoucherVisible, setModalVoucherVisible] = useState(false)
  const [voucherSeleccionado, setVoucherSeleccionado] = useState(null)
  const [modalUploadVisible, setModalUploadVisible] = useState(false)
  const [remesaAVoucher, setRemesaAVoucher] = useState(null)

  const { token, id_sucursal, id_empresa } = useSession()
  const { currentShift: cajaActiva } = useSelector((state) => state)

  const clearAlert = () => {
    if (alertConfig.visible) {
      setAlertConfig(prev => ({ ...prev, visible: false }))
    }
  }

  // Cargamos remesas pendientes usando el nuevo endpoint
  const cargarRemesasPendientes = async () => {
    try {
      setCargando(true)
      const data = await remesasService.listarRemesasPendientes(token, idSucursalFiltro || id_sucursal, id_empresa)
      
      // Usar la data que ya trae las fracciones y ya viene filtrada por estado en el SP
      setRemesas(data || [])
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
  }, [token, refreshKey, idSucursalFiltro])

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

  const misAcciones = [
    {
      id: 'pagar',
      icono: cilMoney,
      color: 'success',
      title: 'Entregar / Pagar',
      onClick: (data) => {
        clearAlert()
        setRemesaAPagar(data)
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
    },
    {
      id: 'voucher',
      icono: cilCloudUpload,
      color: 'info',
      title: 'Cargar voucher',
      onClick: (data) => {
        clearAlert()
        setRemesaAVoucher(data)
        setModalUploadVisible(true)
      },
    }
  ]

  const columns = [
    {
      name: 'F. Registro',
      selector: (row) => row.fecha_creacion,
      sortable: true,
      width: '100px',
      cell: (row) => (
        <div className="small">
          {row.fecha_creacion ? new Date(row.fecha_creacion).toLocaleString() : '-'}
        </div>
      ),
    },
    {
      name: 'Voucher',
      cell: (row) => (
        <RenderCeldaMedia 
          url={row.voucher_url} 
          onClick={() => {
            setVoucherSeleccionado(row.voucher_url)
            setModalVoucherVisible(true)
          }} 
        />
      ),
      width: '90px',
      center: true,
    },
    {
      name: 'Código',
      selector: (row) => row.codigo_remesa,
      sortable: true,
      width: '140px',
      cell: (row) => (
        <div className="d-flex flex-column">
          <strong>{row.codigo_remesa || '-'}</strong>
          {row.fracciones && row.fracciones.length > 0 && (
            <CBadge color="info" className="mt-1" style={{ width: 'fit-content' }}>Fraccionada</CBadge>
          )}
        </div>
      ),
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
      name: 'Importe',
      selector: (row) => row.monto,
      sortable: true,
      right: true,
      cell: (row) => {
        const symbol = row.moneda === 'USD' ? '$' : 'S/'
        return (
          <div className="text-end">
            <span className="fw-bold">{symbol} {row.monto ? Number(row.monto).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</span>
          </div>
        )
      },
    },
    {
      name: 'Usuario',
      selector: (row) => row.usuario_creacion,
      sortable: true,
      cell: (row) => <span className="small">{row.usuario_creacion || '-'}</span>,
    },
    {
      name: 'Fecha Entrega',
      selector: (row) => row.fecha_entrega,
      sortable: true,
      cell: (row) => <span className="small">{row.fecha_entrega ? new Date(row.fecha_entrega).toLocaleString() : 'Pendiente'}</span>,
    },
    {
      name: 'Observaciones',
      selector: (row) => row.observacion,
      cell: (row) => <span className="small text-muted">{row.observacion || '-'}</span>,
      wrap: true,
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      sortable: true,
      width: '130px',
      center: true,
      cell: (row) => <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>,
    },
  ]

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

      <DataTableGenerico
        columns={columns}
        data={remesas}
        cargando={cargando}
        buscador={true}
        exportar={false}
        mostrarNumeracion={true}
        accionesFila={misAcciones}
        maxColumnasAcciones={3}
        paginationPerPage={10}
        expandableRows
        expandableRowsComponent={ExpandedComponent}
        noDataText="No hay remesas pendientes de entrega."
      />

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

      {/* Modal Visor de Voucher */}
      <CModal
        visible={modalVoucherVisible}
        onClose={() => {
          setModalVoucherVisible(false)
          setVoucherSeleccionado(null)
        }}
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>Voucher de la Remesa</CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center p-0">
          {voucherSeleccionado && voucherSeleccionado.toLowerCase().endsWith('.pdf') ? (
            <iframe 
              src={voucherSeleccionado} 
              width="100%" 
              style={{ height: '80vh', border: 'none' }} 
              title="Voucher PDF"
            />
          ) : (
            voucherSeleccionado && (
              <div className="p-3">
                <CImage
                  src={voucherSeleccionado}
                  alt="Voucher"
                  className="img-fluid border rounded"
                  style={{ maxHeight: '75vh', objectFit: 'contain' }}
                />
              </div>
            )
          )}
        </CModalBody>
      </CModal>

      {/* Modal Cargar Voucher */}
      <CModal
        visible={modalUploadVisible}
        onClose={() => {
          setModalUploadVisible(false)
          setRemesaAVoucher(null)
        }}
        backdrop="static"
      >
        <CModalHeader>
          <CModalTitle>Cargar Voucher - {remesaAVoucher?.codigo_remesa}</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>Sube el comprobante de la remesa seleccionada. Se reemplazará el anterior si ya existe uno.</p>
          <VoucherUpload 
            onUploadSuccess={async (url) => {
              try {
                await remesasService.registrarVoucherRemesa(token, remesaAVoucher.id_remesa, url)
                setModalUploadVisible(false)
                setRemesaAVoucher(null)
                setAlertConfig({ visible: true, color: 'success', message: 'Voucher guardado con éxito.' })
                cargarRemesasPendientes()
              } catch (err) {
                setAlertConfig({ visible: true, color: 'danger', message: err.message || 'Error al guardar el voucher en BD' })
              }
            }} 
          />
        </CModalBody>
      </CModal>
    </>
  )
}

export default TablaEntregaRemesas
