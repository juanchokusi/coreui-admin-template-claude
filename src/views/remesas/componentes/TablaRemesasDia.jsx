import React, { useState, useEffect } from 'react'
import { CBadge, CSpinner, CFormInput, CRow, CCol, CModal, CModalHeader, CModalTitle, CModalBody, CImage, CModalFooter, CButton, CFormTextarea } from '@coreui/react'
import DataTable from 'react-data-table-component'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { cilPencil, cilBan, cilPrint, cilCloudUpload, cilFile } from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import GrupoBotonesAccion from '../../../components/common/GrupoBotonesAccion'
import VoucherUpload from '../../../components/VoucherUpload'
import ModalEditarRemesa from './ModalEditarRemesa'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'

const TablaRemesasDia = ({ refreshKey, fechaFiltro }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [modalVoucherVisible, setModalVoucherVisible] = useState(false)
  const [voucherSeleccionado, setVoucherSeleccionado] = useState(null)
  const [modalUploadVisible, setModalUploadVisible] = useState(false)
  const [remesaAVoucher, setRemesaAVoucher] = useState(null)
  const [modalAnularVisible, setModalAnularVisible] = useState(false)
  const [remesaAAnular, setRemesaAAnular] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [procesandoAnulacion, setProcesandoAnulacion] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  const [modalEditarVisible, setModalEditarVisible] = useState(false)
  const [remesaAEditar, setRemesaAEditar] = useState(null)
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [remesaAImprimirId, setRemesaAImprimirId] = useState(null)
  const { token } = useSession()

  const clearAlert = () => {
    if (alertConfig.visible) {
      setAlertConfig(prev => ({ ...prev, visible: false }))
    }
  }

  const cargarRemesas = async () => {
    try {
      setCargando(true)
      let data = []
      if (fechaFiltro) {
        data = await remesasService.listarRemesasFiltros(token, { fechaInicio: fechaFiltro, fechaFin: fechaFiltro })
      } else {
        data = await remesasService.listarRemesasDelDia(token)
      }
      setRemesas(data || [])
    } catch (error) {
      console.error('Error cargando remesas:', error)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (token) {
      cargarRemesas()
    }
  }, [token, refreshKey, fechaFiltro])

  const confirmarAnulacion = async () => {
    if (!motivoAnulacion.trim()) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe ingresar un motivo para la anulación.' })
      return
    }
    
    try {
      setProcesandoAnulacion(true)
      await remesasService.anularRemesa(token, remesaAAnular.id_remesa, motivoAnulacion)
      setModalAnularVisible(false)
      setRemesaAAnular(null)
      setMotivoAnulacion('')
      setAlertConfig({ visible: true, color: 'success', message: 'Remesa anulada correctamente.' })
      cargarRemesas()
    } catch (error) {
      setAlertConfig({ visible: true, color: 'danger', message: error.message || 'Ocurrió un error al anular la remesa.' })
    } finally {
      setProcesandoAnulacion(false)
    }
  }

  // Función auxiliar para pintar el badge de estado
  const getBadgeColor = (estado) => {
    switch (estado) {
      case 'REGISTRADA':
        return 'warning'
      case 'COBRADA':
        return 'success'
      case 'ANULADA':
        return 'danger'
      default:
        return 'primary'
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
      (remesa.remitente_nombre || '').toLowerCase().includes(termino) ||
      (remesa.remitente_dni || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_nombre || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_dni || '').toLowerCase().includes(termino) ||
      (remesa.codigo_remesa || '').toLowerCase().includes(termino) ||
      (remesa.estado || '').toLowerCase().includes(termino) ||
      (remesa.monto || '').toString().includes(termino)
    )
  })

  const customStyles = {
    headRow: {
      style: {
        backgroundColor: '#f8f9fa',
        color: '#768192',
        fontWeight: '600',
      },
    },
    cells: {
      style: {
        paddingTop: '8px',
        paddingBottom: '8px',
      },
    },
  }

  const conditionalRowStyles = [
    {
      when: row => row.estado === 'ANULADA',
      style: {
        color: 'red',
      },
    },
    {
      when: row => row.estado === 'COBRADA',
      style: {
        color: 'blue',
      },
    },
  ]

  const renderDatosEdicion = (jsonString) => {
    if (!jsonString) return '-'
    try {
      const parsed = JSON.parse(jsonString)
      if (!parsed.cambios || parsed.cambios.length === 0) return '-'
      return (
        <div className="mt-2 bg-white p-2 border rounded" style={{ maxWidth: '600px' }}>
          <div className="small text-muted mb-1">
            <CIcon icon={cilPencil} size="sm" className="me-1" />
            Editado el: {new Date(parsed.fecha_edicion).toLocaleString()}
          </div>
          <table className="table table-sm table-bordered mb-0 small">
            <thead className="table-light">
              <tr>
                <th>Campo Modificado</th>
                <th>Valor Anterior</th>
                <th>Valor Nuevo</th>
              </tr>
            </thead>
            <tbody>
              {parsed.cambios.map((c, i) => (
                <tr key={i}>
                  <td><strong>{c.label}</strong></td>
                  <td className="text-danger">{c.antes || '-'}</td>
                  <td className="text-success fw-bold">{c.despues || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    } catch (error) {
      return <span className="text-muted d-block mt-1">{jsonString}</span>
    }
  }

  const ExpandedComponent = ({ data }) => {
    const [mostrarDetalles, setMostrarDetalles] = useState(false)

    return (
      <div className="p-3 bg-light border-bottom">
        <CRow className="mb-2">
          <CCol md={4}>
            <p className="mb-1">
              <strong>ID Remesa:</strong> {data.id_remesa || 'No especificado'}
            </p>
            <p className="mb-1">
              <strong>Moneda:</strong> {data.moneda || 'PEN'}
            </p>
          </CCol>
          <CCol md={4}>
            <p className="mb-1">
              <strong>Nro Operación:</strong> {data.nro_operacion || '-'}
            </p>
            <p className="mb-1">
              <strong>Sucursal Entrega:</strong> {data.sucursal_entrega || '-'}
            </p>
            <p className="mb-1">
              <strong>Entregado Por:</strong> {data.entregado_por || '-'}
            </p>
          </CCol>
          <CCol md={4}>
            <p className="mb-1">
              <strong>Fecha Creación:</strong>{' '}
              {data.fecha_creacion ? new Date(data.fecha_creacion).toLocaleString() : '-'}
            </p>
            <p className="mb-1">
              <strong>Fecha Entrega:</strong>{' '}
              {data.fecha_entrega ? new Date(data.fecha_entrega).toLocaleString() : 'Pendiente'}
            </p>
          </CCol>
        </CRow>
        <CRow>
          <CCol md={12}>
            <p className="mb-1">
              <strong>Observación:</strong> {data.observacion || 'Ninguna'}
            </p>
            {data.datos_pago_edicion && data.datos_pago_edicion !== '-' && (
              <div className="mb-1 mt-2">
                <CButton 
                  color="info" 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setMostrarDetalles(!mostrarDetalles)}
                >
                  {mostrarDetalles ? 'Ocultar Detalles' : 'Más Detalles de Edición'}
                </CButton>
                {mostrarDetalles && renderDatosEdicion(data.datos_pago_edicion)}
              </div>
            )}
          </CCol>
        </CRow>
        {(data.voucher_created_by || data.voucher_created_at) && (
          <CRow className="mt-2 pt-2 border-top">
            <CCol md={6}>
              <p className="mb-1 text-muted small">
                <strong>Voucher Registrado Por:</strong> {data.voucher_created_by || '-'}
              </p>
            </CCol>
            <CCol md={6}>
              <p className="mb-0 text-muted small">
                <strong>Voucher Registrado El:</strong> {data.voucher_created_at ? new Date(data.voucher_created_at).toLocaleString() : '-'}
              </p>
            </CCol>
          </CRow>
        )}
      </div>
    )
  }

  const columns = [
    {
      name: 'Voucher',
      cell: (row) =>
        row.voucher_url ? (
          <div
            style={{ cursor: 'pointer', padding: '4px 0' }}
            onClick={() => {
              setVoucherSeleccionado(row.voucher_url)
              setModalVoucherVisible(true)
            }}
            title="Ver voucher"
          >
            {row.voucher_url.toLowerCase().endsWith('.pdf') ? (
              <div className="d-flex flex-column align-items-center justify-content-center border rounded bg-light" style={{ width: 50, height: 50 }}>
                <CIcon icon={cilFile} size="lg" className="text-danger" />
                <span style={{ fontSize: '9px' }} className="fw-bold mt-1">PDF</span>
              </div>
            ) : (
              <CImage
                src={row.voucher_url}
                alt="Voucher"
                width={50}
                height={50}
                className="object-fit-cover border rounded"
              />
            )}
          </div>
        ) : (
          <span className="text-muted small">Sin voucher</span>
        ),
      width: '100px',
      center: true,
    },
    {
      name: 'Hora',
      selector: (row) => row.hora,
      sortable: true,
      width: '65px',
      compact: true,
    },
    {
      name: 'Código',
      selector: (row) => row.codigo_remesa,
      sortable: true,
      width: '100px',
      compact: true,
      cell: (row) => <strong>{row.codigo_remesa || '-'}</strong>,
    },
    {
      name: 'Remitente',
      selector: (row) => row.remitente_nombre,
      sortable: true,
      cell: (row) => (
        <div>
          <div>{row.remitente_nombre}</div>
          {row.remitente_dni && <div className="small text-muted">DNI: {row.remitente_dni}</div>}
        </div>
      ),
      wrap: true,
    },
    {
      name: 'Beneficiario',
      selector: (row) => row.beneficiario_nombre,
      sortable: true,
      cell: (row) => (
        <div>
          <div>{row.beneficiario_nombre}</div>
          {row.beneficiario_dni && (
            <div className="small text-muted">DNI: {row.beneficiario_dni}</div>
          )}
        </div>
      ),
      wrap: true,
    },
    {
      name: 'Origen / Destino',
      cell: (row) => (
        <div className="py-2">
          <div>
            <strong>Orig:</strong> {row.origen}
          </div>
          <div>
            <strong>Dest:</strong> {row.destino}
          </div>
        </div>
      ),
      minWidth: '160px',
      wrap: true,
    },
    {
      name: 'Importes',
      selector: (row) => row.monto,
      sortable: true,
      right: true,
      cell: (row) => {
        const symbol = row.moneda === 'USD' ? '$' : 'S/'
        return (
          <div className="text-end text-nowrap">
            <div>
              Monto: {symbol} {row.monto}
            </div>
            <div>
              Com.: {symbol} {row.comision}
            </div>
            <div className="text-success fw-bold">
              Total: {symbol} {(Number(row.monto) + Number(row.comision)).toFixed(2)}
            </div>
          </div>
        )
      },
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      sortable: true,
      width: '100px',
      compact: true,
      cell: (row) => <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>,
    },
    {
      name: 'Canal Cobro',
      cell: (row) => {
        if (row.numero_billetera && row.numero_billetera !== '-') {
          const nombre = row.nombre_billetera !== '-' ? row.nombre_billetera : 'Bill'
          return <span className="small">{`${nombre}-${row.numero_billetera}`}</span>
        }
        if (row.numero_cuenta && row.numero_cuenta !== '-') {
          const banco = row.abreviatura_banco !== '-' ? row.abreviatura_banco : 'Cta'
          return <span className="small">{`${banco}-${row.numero_cuenta}`}</span>
        }
        return <span className="small">Efectivo</span>
      },
    },
    {
      name: 'Acciones',
      cell: (row) => {
        const accionesFila = [
          {
            id: 'editar',
            icono: cilPencil,
            color: 'info',
            title: 'Editar remesa',
            onClick: (data) => {
              clearAlert()
              if (data.estado !== 'REGISTRADA') {
                setAlertConfig({ visible: true, color: 'warning', message: `No se puede editar una remesa ${data.estado.toLowerCase()}.` })
                return
              }
              setRemesaAEditar(data)
              setModalEditarVisible(true)
            },
          },
          {
            id: 'anular',
            icono: cilBan,
            color: 'danger',
            title: 'Anular remesa',
            onClick: (data) => {
              clearAlert()
              if (data.estado === 'ANULADA' || data.estado === 'COBRADA' || data.estado === 'COBRADA_PARCIALMENTE') {
                setAlertConfig({ visible: true, color: 'warning', message: `No se puede anular una remesa ${data.estado.toLowerCase()}.` })
                return
              }
              setRemesaAAnular(data)
              setMotivoAnulacion('')
              setModalAnularVisible(true)
            },
          },
          {
            id: 'imprimir',
            icono: cilPrint,
            color: 'secondary',
            title: 'Imprimir comprobante',
            onClick: (data) => {
              clearAlert()
              setRemesaAImprimirId(data.id_remesa)
              setModalImprimirVisible(true)
            },
          },
          {
            id: 'voucher',
            icono: cilCloudUpload,
            color: 'success',
            title: 'Cargar voucher',
            onClick: (data) => {
              clearAlert()
              setRemesaAVoucher(data)
              setModalUploadVisible(true)
            },
          },
        ]
        return <GrupoBotonesAccion acciones={accionesFila} rowData={row} maxColumnas={2} />
      },
      width: '100px',
      center: true,
    },
  ]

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
          placeholder="Buscar por remitente, beneficiario, estado o monto..."
          value={busqueda}
          onChange={(e) => {
            clearAlert()
            setBusqueda(e.target.value)
          }}
        />
      </div>
      <div className="border rounded">
        <DataTable
          columns={columns}
          data={remesasFiltradas}
          pagination
          striped
          highlightOnHover
          paginationPerPage={15}
          paginationRowsPerPageOptions={[10, 15, 30, 50, 100]}
          paginationComponentOptions={{
            rowsPerPageText: 'Filas por página:',
            rangeSeparatorText: 'de',
            selectAllRowsItem: true,
            selectAllRowsItemText: 'Todos',
          }}
          customStyles={customStyles}
          highlightOnHover
          pointerOnHover
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          conditionalRowStyles={conditionalRowStyles}
          noDataComponent={
            <div className="p-4 text-center text-muted">
              {busqueda
                ? 'No se encontraron remesas con ese término.'
                : 'No hay remesas registradas hoy para esta sucursal.'}
            </div>
          }
          responsive
        />
      </div>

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
                cargarRemesas()
              } catch (err) {
                setAlertConfig({ visible: true, color: 'danger', message: err.message || 'Error al guardar el voucher en BD' })
              }
            }} 
          />
        </CModalBody>
      </CModal>

      <CModal
        visible={modalAnularVisible}
        onClose={() => {
          if (!procesandoAnulacion) {
            setModalAnularVisible(false)
            setRemesaAAnular(null)
            setMotivoAnulacion('')
          }
        }}
        backdrop="static"
      >
        <CModalHeader>
          <CModalTitle>Anular Remesa</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>¿Está seguro de anular la remesa <strong>{remesaAAnular?.codigo_remesa}</strong>?</p>
          <CFormTextarea
            label="Motivo de anulación (Obligatorio)"
            rows={3}
            value={motivoAnulacion}
            onChange={(e) => setMotivoAnulacion(e.target.value)}
            disabled={procesandoAnulacion}
            placeholder="Ingrese el motivo por el cual anula la remesa..."
          />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalAnularVisible(false)} disabled={procesandoAnulacion}>
            Cancelar
          </CButton>
          <CButton color="danger" onClick={confirmarAnulacion} disabled={procesandoAnulacion || !motivoAnulacion.trim()}>
            {procesandoAnulacion ? <CSpinner size="sm" /> : 'Confirmar Anulación'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal Editar Remesa */}
      {modalEditarVisible && (
        <ModalEditarRemesa
          visible={modalEditarVisible}
          remesa={remesaAEditar}
          onClose={() => {
            setModalEditarVisible(false)
            setRemesaAEditar(null)
          }}
          onUpdateSuccess={() => {
            setModalEditarVisible(false)
            setRemesaAEditar(null)
            setAlertConfig({ visible: true, color: 'success', message: 'Remesa actualizada exitosamente.' })
            cargarRemesas()
          }}
        />
      )}

      {/* Modal Imprimir Ticket */}
      {modalImprimirVisible && (
        <ModalImprimirTicket
          visible={modalImprimirVisible}
          idRemesa={remesaAImprimirId}
          onClose={() => {
            setModalImprimirVisible(false)
            setRemesaAImprimirId(null)
          }}
        />
      )}
    </>
  )
}

export default TablaRemesasDia
