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
import SelectGenerico from '../../../components/common/SelectGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import { bancoService } from '../../../services/bancoServices'
import { cuentasEmpresaService } from '../../../services/cuentasEmpresaService'
import { CCard, CCardBody, CCardHeader, CCardText } from '@coreui/react'

const TablaEntregaRemesas = ({ refreshKey, idSucursalFiltro }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  
  // Modales
  const [modalPagarVisible, setModalPagarVisible] = useState(false)
  const [modalConfirmacionVisible, setModalConfirmacionVisible] = useState(false)
  const [remesaAPagar, setRemesaAPagar] = useState(null)
  const [fraccionSeleccionada, setFraccionSeleccionada] = useState('')
  const [formaPago, setFormaPago] = useState('')
  const [bancos, setBancos] = useState([])
  const [bancoSeleccionado, setBancoSeleccionado] = useState('')
  const [cuentasEmpresa, setCuentasEmpresa] = useState([])
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('')
  const [nroOperacion, setNroOperacion] = useState('')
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

  useEffect(() => {
    if (formaPago === 'Desde Asociado') {
      const fetchData = async () => {
        try {
          const resBancos = await bancoService.listarBancosActivos(token)
          setBancos(resBancos)
        } catch (error) {
          console.error('Error cargando bancos', error)
        }
      }
      fetchData()
    }
  }, [formaPago, token, id_empresa])

  useEffect(() => {
    if (formaPago === 'Desde Asociado' && bancoSeleccionado) {
      const fetchCuentas = async () => {
        try {
          const resCuentas = await cuentasEmpresaService.listarCuentasPorBanco(token, id_empresa, bancoSeleccionado)
          setCuentasEmpresa(resCuentas)
        } catch (error) {
          console.error('Error cargando cuentas por banco', error)
        }
      }
      fetchCuentas()
    } else {
      setCuentasEmpresa([])
    }
  }, [formaPago, bancoSeleccionado, token, id_empresa])

  const confirmarPago = () => {
    if (!fraccionSeleccionada && remesaAPagar?.fracciones?.length > 1) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una fracción para pagar.' })
      return
    }
    if (!formaPago) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una forma de pago.' })
      return
    }
    if (formaPago === 'Desde Asociado' && !cuentaSeleccionada) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una cuenta de empresa.' })
      return
    }
    if (formaPago === 'Desde Asociado' && !nroOperacion.trim()) {
      setAlertConfig({ visible: true, color: 'warning', message: 'El Nro de Operación es obligatorio.' })
      return
    }

    setModalConfirmacionVisible(true)
  }

  const ejecutarPago = async () => {
    try {
      setProcesandoPago(true)
      // Si no hay fraccionSeleccionada (caso de remesas antiguas sin fraccionar), pasamos null o 0 si la BD lo permite.
      // Pero asumiendo que la BD lo requiere, la BD debería tener al menos la fracción 1.
      await remesasService.pagarFraccionRemesa(token, remesaAPagar.id_remesa, fraccionSeleccionada || remesaAPagar?.fracciones?.[0]?.id_fraccion, cajaActiva?.id_caja_apertura, id_sucursal, formaPago, cuentaSeleccionada)
      
      setAlertConfig({ visible: true, color: 'success', message: 'Pago registrado exitosamente.' })
      setRemesaAImprimirId(remesaAPagar.id_remesa)
      setFraccionAImprimirId(fraccionSeleccionada)
      
      setModalConfirmacionVisible(false)
      setModalPagarVisible(false)
      setRemesaAPagar(null)
      setFraccionSeleccionada('')
      setFormaPago('')
      setBancoSeleccionado('')
      setCuentaSeleccionada('')
      setNroOperacion('')
      setModalImprimirVisible(true)
      
      cargarRemesasPendientes()
    } catch (error) {
      setAlertConfig({ visible: true, color: 'danger', message: error.message || 'Error al procesar el pago.' })
      setModalConfirmacionVisible(false)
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
        setFormaPago('')
        setBancoSeleccionado('')
        setCuentaSeleccionada('')
        setNroOperacion('')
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

  const bancosOptions = bancos.map(b => ({ value: b.id_banco, label: b.nombre }))

  return (
    <>
      {alertConfig.visible && !modalPagarVisible && !modalConfirmacionVisible && (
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
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>Entregar Remesa - {remesaAPagar?.codigo_remesa}</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {alertConfig.visible && !modalConfirmacionVisible && (
            <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
              {alertConfig.message}
            </AutoDismissAlert>
          )}

          <CardGenerico className="mb-4 bg-light">
            <CCardBody>
              <h6 className="mb-3">Resumen de la Operación</h6>
              <CRow>
                <CCol md={6}>
                  <p className="mb-1"><strong>Beneficiario:</strong> {remesaAPagar?.beneficiario_nombre}</p>
                  <p className="mb-1"><strong>Código Remesa:</strong> {remesaAPagar?.codigo_remesa}</p>
                  <p className="mb-1"><strong>Monto a Pagar:</strong> S/ {
                    remesaAPagar?.fracciones?.length > 1
                      ? (fraccionSeleccionada ? Number(remesaAPagar?.fracciones?.find(f => f.id_fraccion == fraccionSeleccionada)?.monto || 0).toFixed(2) : '0.00')
                      : Number(remesaAPagar?.monto || 0).toFixed(2)
                  }</p>
                  <p className="mb-1"><strong>Forma de Pago:</strong> {formaPago || '-'}</p>
                </CCol>
                <CCol md={6}>
                  {formaPago === 'Desde Asociado' && cuentaSeleccionada && (
                    <>
                      <p className="mb-1"><strong>Banco:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_abreviatura || cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_nombre || '-'}</p>
                      <p className="mb-1"><strong>Nro Cuenta:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.numero_cuenta || '-'}</p>
                      <p className="mb-1"><strong>Empleado:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.empleado_asignado_nombre || cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.nombres_empleado || 'Sin asignar'}</p>
                    </>
                  )}
                </CCol>
              </CRow>
            </CCardBody>
          </CardGenerico>

          {remesaAPagar?.fracciones?.length > 1 ? (
            <>
              <p className="mb-3">Seleccione la fracción que desea entregar al beneficiario <strong>{remesaAPagar?.beneficiario_nombre}</strong>:</p>
              
              <CFormSelect 
                value={fraccionSeleccionada}
                onChange={(e) => setFraccionSeleccionada(e.target.value)}
                disabled={procesandoPago}
                className="mb-3"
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
            </>
          ) : (
            <p className="mb-3">Se procesará la entrega por el monto total de <strong>S/ {remesaAPagar?.monto ? Number(remesaAPagar.monto).toFixed(2) : '0.00'}</strong> a favor de <strong>{remesaAPagar?.beneficiario_nombre}</strong>.</p>
          )}

          <p className="mb-2">Seleccione la Forma de Pago:</p>
          <CFormSelect 
            value={formaPago}
            onChange={(e) => {
              setFormaPago(e.target.value)
              setBancoSeleccionado('')
              setCuentaSeleccionada('')
            }}
            disabled={procesandoPago}
            className="mb-3"
          >
            <option value="">-- Seleccione forma de pago --</option>
            <option value="Desde Asociado">Desde Asociado</option>
            <option value="Desde Agente">Desde Agente</option>
            <option value="Efectivo-Sucursal">Efectivo-Sucursal</option>
            <option value="Efectivo">Efectivo</option>
          </CFormSelect>

          {formaPago === 'Desde Asociado' && (
            <CardGenerico className="mb-3">
              <CCardBody>
                <p className="mb-2">Seleccione el Banco:</p>
                <div className="mb-3">
                  <SelectGenerico
                    value={bancosOptions.find(opt => opt.value === bancoSeleccionado) || null}
                    onChange={(selected) => {
                      setBancoSeleccionado(selected ? selected.value : '')
                      setCuentaSeleccionada('')
                    }}
                    options={bancosOptions}
                    placeholder="-- Seleccione un banco --"
                    isDisabled={procesandoPago}
                    isClearable
                  />
                </div>

                {bancoSeleccionado && (
                  <>
                    <p className="mb-2">Nro de Operación:</p>
                    <CFormInput 
                      value={nroOperacion}
                      onChange={(e) => {
                        const val = e.target.value
                        if (/^\d*$/.test(val)) {
                          setNroOperacion(val)
                        }
                      }}
                      disabled={procesandoPago}
                      className="mb-4"
                      placeholder="Ingrese el número de operación"
                    />

                    <p className="mb-2">Seleccione la Cuenta Empresa (Doble clic para seleccionar):</p>
                    <DataTableGenerico
                      columns={[
                        { name: 'Nro Cuenta', selector: row => row.numero_cuenta, sortable: true },
                        { name: 'Banco', selector: row => row.banco_abreviatura, sortable: true },
                        { name: 'Nombres de Empleado', selector: row => row.empleado_asignado_nombre || row.nombres_empleado || 'Sin asignar', sortable: true }
                      ]}
                      data={cuentasEmpresa}
                      onRowDoubleClicked={(row) => {
                        if (!procesandoPago) setCuentaSeleccionada(row.id_cuenta_empresa)
                      }}
                      conditionalRowStyles={[
                        {
                          when: row => row.id_cuenta_empresa === cuentaSeleccionada,
                          style: {
                            backgroundColor: 'rgba(50, 31, 219, 0.15)',
                            fontWeight: 'bold',
                          },
                        },
                      ]}
                      paginationPerPage={5}
                      paginationRowsPerPageOptions={[5, 10, 20]}
                      noDataText="No hay cuentas de empresa asociadas a este banco."
                    />
                  </>
                )}
              </CCardBody>
            </CardGenerico>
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

      {/* Modal de Confirmación Definitiva */}
      <CModal
        visible={modalConfirmacionVisible}
        onClose={() => !procesandoPago && setModalConfirmacionVisible(false)}
        backdrop="static"
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Confirmar Pago</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {alertConfig.visible && (
            <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
              {alertConfig.message}
            </AutoDismissAlert>
          )}
          <p className="mb-0">
            ¿Está seguro de procesar el pago de <strong>S/ {
              remesaAPagar?.fracciones?.length > 1
                ? (fraccionSeleccionada ? Number(remesaAPagar?.fracciones?.find(f => f.id_fraccion == fraccionSeleccionada)?.monto || 0).toFixed(2) : '0.00')
                : Number(remesaAPagar?.monto || 0).toFixed(2)
            }</strong> a favor de <strong>{remesaAPagar?.beneficiario_nombre}</strong> mediante <strong>{formaPago}</strong>?
          </p>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalConfirmacionVisible(false)} disabled={procesandoPago}>
            Cancelar
          </CButton>
          <CButton color="success" onClick={ejecutarPago} disabled={procesandoPago}>
            {procesandoPago ? <><CSpinner size="sm" className="me-2"/>Ejecutando...</> : 'Sí, Ejecutar Pago'}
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
