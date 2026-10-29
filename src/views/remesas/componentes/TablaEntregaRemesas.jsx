import React, { useState, useEffect } from 'react'
import { 
  CBadge, CSpinner, CRow, CCol, CModal, CModalHeader, 
  CModalTitle, CModalBody, CImage 
} from '@coreui/react'
import DataTableGenerico, { RenderCeldaMedia } from '../../../components/common/DataTableGenerico'
import { remesasService } from '../../../services/remesasService'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'
import { useSession } from '../../../hooks/useSession'
import { cilMoney, cilPrint, cilCloudUpload } from '@coreui/icons'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'
import VoucherUpload from '../../../components/VoucherUpload'
import PanelPagarRemesa from './PanelPagarRemesa'

const TablaEntregaRemesas = ({ refreshKey, idSucursalFiltro, modoSoloLectura = false }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  
  // Modales
  const [modalPagarVisible, setModalPagarVisible] = useState(false)
  const [remesaAPagar, setRemesaAPagar] = useState(null)

  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const [fraccionAImprimirId, setFraccionAImprimirId] = useState(null)

  const [modalVoucherVisible, setModalVoucherVisible] = useState(false)
  const [voucherSeleccionado, setVoucherSeleccionado] = useState(null)
  const [modalUploadVisible, setModalUploadVisible] = useState(false)
  const [remesaAVoucher, setRemesaAVoucher] = useState(null)

  const { token, id_sucursal, id_empresa } = useSession()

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

  const handlePaymentSuccess = (idRemesa, idFraccion) => {
    setModalPagarVisible(false)
    setRemesaAPagar(null)
    setRemesaAImprimirId(idRemesa)
    setFraccionAImprimirId(idFraccion)
    setModalImprimirVisible(true)
    cargarRemesasPendientes()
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
      title: modoSoloLectura ? 'No disponible: la caja está cerrada o sin apertura hoy' : 'Entregar / Pagar',
      disabled: (data) => modoSoloLectura || data.estado === 'COBRADA',
      onClick: (data) => {
        if (modoSoloLectura) {
          setAlertConfig({ visible: true, color: 'warning', message: 'La caja se encuentra cerrada o sin apertura hoy. No se permite entregar ni pagar remesas.' })
          return
        }
        if (data.estado === 'COBRADA') return;
        clearAlert()
        setRemesaAPagar(data)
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
      selector: (row) => row.registrado_por || row.usuario_creacion,
      sortable: true,
      cell: (row) => <span className="small">{row.registrado_por || row.usuario_creacion || '-'}</span>,
    },
    {
      name: 'Fecha Entrega',
      selector: (row) => row.fecha_entrega,
      sortable: true,
      cell: (row) => <span className="small">{row.fecha_entrega ? new Date(row.fecha_entrega).toLocaleString() : 'Pendiente'}</span>,
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      sortable: true,
      width: '130px',
      center: true,
      cell: (row) => <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>,
    },
    {
      name: 'Observaciones',
      selector: (row) => row.observacion,
      cell: (row) => <span className="small text-muted">{row.observacion || '-'}</span>,
      wrap: true,
    },
  ]

  // Expanded component para ver las fracciones
  const ExpandedComponent = ({ data }) => {
    const symbol = data.moneda === 'USD' ? '$' : 'S/'
    return (
      <FilaExpandibleGenerica>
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
      </FilaExpandibleGenerica>
    )
  }


  return (
    <>
      {alertConfig.visible && !modalPagarVisible && (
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
        posicionAcciones="antesDeObservaciones"
        paginationPerPage={10}
        expandableRows
        expandableRowsComponent={ExpandedComponent}
        noDataText="No hay remesas pendientes de entrega."
      />

      {modalPagarVisible && (
        <PanelPagarRemesa
          visible={modalPagarVisible}
          onClose={() => setModalPagarVisible(false)}
          onSuccess={handlePaymentSuccess}
          remesaAPagar={remesaAPagar}
        />
      )}
      {modalImprimirVisible && (
        <ModalImprimirTicket
          visible={modalImprimirVisible}
          idRemesa={remesaAImprimirId}
          idFraccion={fraccionAImprimirId}
          tipoTicket="entrega"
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
