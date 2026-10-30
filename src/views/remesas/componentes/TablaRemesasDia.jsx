import React, { useState, useEffect } from 'react'
import { CBadge, CSpinner, CRow, CCol, CModal, CModalHeader, CModalTitle, CModalBody, CImage, CModalFooter, CButton, CFormTextarea, CAlert } from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import DataTableGenerico, { RenderCeldaMedia } from '../../../components/common/DataTableGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { cilPencil, cilBan, cilPrint, cilCloudUpload, cilDescription } from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import VoucherUpload from '../../../components/VoucherUpload'
import ModalEditarRemesa from './ModalEditarRemesa'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'
import ModalImprimirComprobante from '../../facturacion/ModalImprimirComprobante'
import LogoBilletera from '../../../components/common/LogoBilletera'
import { aCentavosEnteros, deCentavosAMonto } from '../../../utils/validaciones'

const TablaRemesasDia = ({ refreshKey, fechaFiltro, modoSoloLectura = false }) => {
  const navigate = useNavigate()
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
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
  const [modalComprobanteVisible, setModalComprobanteVisible] = useState(false)
  const [idComprobanteAImprimir, setIdComprobanteAImprimir] = useState(null)
  const { token, id_sucursal: sessionBranchId, id_empresa: sessionCompanyId } = useSession()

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
        data = await remesasService.listarRemesasFiltros(token, { 
          fechaInicio: fechaFiltro, 
          fechaFin: fechaFiltro,
          idSucursal: sessionBranchId,
          idEmpresa: sessionCompanyId
        })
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
      const res = await remesasService.anularRemesa(token, remesaAAnular.id_remesa, motivoAnulacion)
      setModalAnularVisible(false)
      setRemesaAAnular(null)
      setMotivoAnulacion('')
      setAlertConfig({ visible: true, color: 'success', message: res?.mensaje || 'Remesa anulada correctamente.' })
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

  const misAcciones = [
    {
      id: 'editar',
      icono: cilPencil,
      color: 'info',
      title: modoSoloLectura ? 'No disponible: la caja está cerrada o en modo lectura' : 'Editar remesa',
      disabled: (data) => modoSoloLectura || data.estado !== 'REGISTRADA',
      onClick: (data) => {
        clearAlert()
        if (modoSoloLectura) {
          setAlertConfig({ visible: true, color: 'warning', message: 'La caja se encuentra cerrada o sin apertura hoy. No se permite editar remesas.' })
          return
        }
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
      title: modoSoloLectura ? 'No disponible: la caja está cerrada o en modo lectura' : 'Anular remesa',
      disabled: (data) => modoSoloLectura || data.estado === 'ANULADA' || data.estado === 'COBRADA' || data.estado === 'COBRADA_PARCIALMENTE',
      onClick: (data) => {
        clearAlert()
        if (modoSoloLectura) {
          setAlertConfig({ visible: true, color: 'warning', message: 'La caja se encuentra cerrada o sin apertura hoy. No se permite anular remesas.' })
          return
        }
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
      title: 'Imprimir ticket de remesa',
      onClick: (data) => {
        clearAlert()
        setRemesaAImprimirId(data.id_remesa)
        setModalImprimirVisible(true)
      },
    },
    {
      id: 'facturar',
      icono: cilDescription,
      color: 'primary',
      title: 'Comprobante de Pago (Emitir / Ver)',
      disabled: (data) => !data.id_comprobante && (data.estado === 'ANULADA' || Number(data.comision || 0) <= 0),
      onClick: (data) => {
        clearAlert()
        if (data.id_comprobante) {
          setIdComprobanteAImprimir(data.id_comprobante)
          setModalComprobanteVisible(true)
          return
        }
        if (data.estado === 'ANULADA' || Number(data.comision || 0) <= 0) {
          setAlertConfig({ visible: true, color: 'warning', message: 'Solo se puede emitir comprobante para remesas no anuladas con comisión mayor a cero.' })
          return
        }
        navigate(`/facturacion/emitir?id_remesa=${data.id_remesa}`)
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

  const renderDatosEdicion = (jsonString) => {
    if (!jsonString) return '-'
    try {
      const parsed = JSON.parse(jsonString)
      if (!parsed.cambios || parsed.cambios.length === 0) return '-'
      return (
        <CardGenerico className="mt-2 p-2 border" style={{ maxWidth: '600px' }}>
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
        </CardGenerico>
      )
    } catch (error) {
      return <span className="text-muted d-block mt-1">{jsonString}</span>
    }
  }

  const ExpandedComponent = ({ data }) => {
    const [mostrarDetalles, setMostrarDetalles] = useState(false)

    return (
      <FilaExpandibleGenerica>
        <CRow className="mb-2">
          <CCol md={4}>
            <p className="mb-1">
              <strong>ID Remesa:</strong> {data.id_remesa || 'No especificado'}
            </p>
            <p className="mb-1">
              <strong>Moneda:</strong> {data.moneda || 'PEN'}
            </p>
            <p className="mb-1">
              <strong>Comprobante:</strong>{' '}
              {data.id_comprobante ? (
                <CBadge
                  color={data.comprobante_codigo_sunat === '00' ? 'secondary' : 'primary'}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIdComprobanteAImprimir(data.id_comprobante)
                    setModalComprobanteVisible(true)
                  }}
                >
                  {data.comprobante_tipo_nombre}: {data.comprobante_numero}
                </CBadge>
              ) : (
                <span className="text-muted">Sin emitir</span>
              )}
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
      </FilaExpandibleGenerica>
    )
  }

  const columns = [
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
        const totalExacto = deCentavosAMonto(
          aCentavosEnteros(row.monto) + aCentavosEnteros(row.comision)
        ).toFixed(2)
        return (
          <div className="text-end text-nowrap">
            <div>
              Monto: {symbol} {row.monto}
            </div>
            <div>
              Com.: {symbol} {row.comision}
            </div>
            <div className="text-success fw-bold">
              Total: {symbol} {totalExacto}
            </div>
          </div>
        )
      },
    },
    {
      name: 'Estado / CPE',
      selector: (row) => row.estado,
      sortable: true,
      width: '125px',
      compact: true,
      cell: (row) => (
        <div className="d-flex flex-column align-items-start gap-1 my-1">
          <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>
          {row.id_comprobante ? (
            <CBadge
              color={row.comprobante_codigo_sunat === '00' ? 'secondary' : 'primary'}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setIdComprobanteAImprimir(row.id_comprobante)
                setModalComprobanteVisible(true)
              }}
              title={`Ver ${row.comprobante_tipo_nombre || 'Comprobante'}`}
            >
              {row.comprobante_numero}
            </CBadge>
          ) : (
            row.estado !== 'ANULADA' &&
            Number(row.comision || 0) > 0 && (
              <span
                className="badge bg-light text-secondary border"
                style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                onClick={() => navigate(`/facturacion/emitir?id_remesa=${row.id_remesa}`)}
                title="Emitir comprobante por la comisión de esta remesa"
              >
                + Emitir CPE
              </span>
            )
          )}
        </div>
      ),
    },
    {
      name: 'Canal Cobro',
      cell: (row) => {
        const isBilletera = row.numero_billetera && row.numero_billetera !== '-'
        const isCuenta = row.numero_cuenta && row.numero_cuenta !== '-'
        
        let text = 'Efectivo';
        if (isBilletera) {
          const nombre = row.nombre_billetera !== '-' ? row.nombre_billetera : 'Billetera'
          text = `${nombre}-${row.numero_billetera}`;
        } else if (isCuenta) {
          const banco = row.abreviatura_banco !== '-' ? row.abreviatura_banco : 'Cta'
          text = `${banco}-${row.numero_cuenta}`;
        }
        
        return (
          <div className="d-flex flex-column align-items-start gap-1 my-1">
            <div className="d-flex align-items-center gap-1">
              {isBilletera && (
                <LogoBilletera
                  nombre={row.nombre_billetera}
                  size={20}
                  className="flex-shrink-0"
                />
              )}
              <span className="small fw-semibold">{text}</span>
            </div>
            {row.origen_pago && row.origen_pago !== '-' && (
              <CBadge color="info" shape="rounded-pill">{row.origen_pago}</CBadge>
            )}
          </div>
        )
      },
    },
  ]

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
        exportar={true}
        nombreExportacion="reporte_remesas_dia"
        mostrarNumeracion={true}
        accionesFila={misAcciones}
        maxColumnasAcciones={3}
        paginationPerPage={15}
        expandableRows
        expandableRowsComponent={ExpandedComponent}
        conditionalRowStyles={conditionalRowStyles}
        noDataText="No hay remesas registradas hoy para esta sucursal."
      />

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
          {remesaAAnular?.id_comprobante && remesaAAnular?.comprobante_codigo_sunat !== '00' && (
            <CAlert color="danger" className="small py-2">
              <strong>Comprobante Fiscal Vigente ({remesaAAnular.comprobante_numero}):</strong> Esta remesa cuenta con una {remesaAAnular.comprobante_tipo_nombre} emitida. Debe emitir primero una <strong>Nota de Crédito</strong> antes de poder anular la remesa (`RN-FAC-22`).
            </CAlert>
          )}
          {remesaAAnular?.id_comprobante && remesaAAnular?.comprobante_codigo_sunat === '00' && (
            <CAlert color="info" className="small py-2">
              <strong>Ticket Interno Vinculado ({remesaAAnular.comprobante_numero}):</strong> Si fue emitido hoy, se anulará automáticamente junto con la remesa (`RN-FAC-22`).
            </CAlert>
          )}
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
          <CButton
            color="danger"
            onClick={confirmarAnulacion}
            disabled={
              procesandoAnulacion ||
              !motivoAnulacion.trim() ||
              Boolean(remesaAAnular?.id_comprobante && remesaAAnular?.comprobante_codigo_sunat !== '00')
            }
          >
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

      {/* Modal Imprimir Comprobante de Pago (80mm / A4 / WhatsApp) */}
      {modalComprobanteVisible && (
        <ModalImprimirComprobante
          visible={modalComprobanteVisible}
          idComprobante={idComprobanteAImprimir}
          onClose={() => {
            setModalComprobanteVisible(false)
            setIdComprobanteAImprimir(null)
          }}
        />
      )}
    </>
  )
}

export default TablaRemesasDia
