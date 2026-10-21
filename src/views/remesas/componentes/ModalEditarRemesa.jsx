import React, { useState, useEffect } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CRow,
  CCol,
  CFormInput,
  CFormSelect,
  CFormTextarea,
  CSpinner,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  } from '@coreui/react'
import { remesasService } from '../../../services/remesasService'
import { branchService } from '../../../services/branchService'
import { buscarCliente } from '../../../services/clientesService'
import { useSession } from '../../../hooks/useSession'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import LogoBilletera from '../../../components/common/LogoBilletera'

const ModalEditarRemesa = ({ visible, onClose, remesa, onUpdateSuccess }) => {
  const { token, id_sucursal: sessionBranchId } = useSession()

  // Estado para los datos editables
  const [formData, setFormData] = useState({
    id_remitente: '',
    remitente_nombre: '',
    id_beneficiario: '',
    beneficiario_nombre: '',
    id_sucursal_destino: '',
    monto: '',
    comision: '',
    otros_gastos: '',
    moneda_pago: 'PEN',
    tipo_cambio: '',
    modo_entrega: '',
    id_cuenta_cliente: '',
    id_billetera_digital: '',
    observacion: '',
  })

  const [modalConfirmacion, setModalConfirmacion] = useState(false)
  const [cambiosDetectados, setCambiosDetectados] = useState([])
  const [procesando, setProcesando] = useState(false)

  const [sucursales, setSucursales] = useState([])
  const [beneficiarioDetalle, setBeneficiarioDetalle] = useState(null)
  const [cargandoDependencias, setCargandoDependencias] = useState(false)
  const [alerta, setAlerta] = useState({ visible: false, color: 'danger', mensaje: '' })

  const clearAlerta = () => {
    if (alerta.visible) {
      setAlerta((prev) => ({ ...prev, visible: false }))
    }
  }

  // Cargar dependencias (sucursales y detalles del beneficiario)
  useEffect(() => {
    const cargarDatos = async () => {
      if (!remesa || !visible || !token) return
      setCargandoDependencias(true)

      try {
        // Cargar sucursales activas excluyendo la de origen
        const sucursalesData = await branchService.listarSucursalesActivas(token, sessionBranchId)
        setSucursales(sucursalesData)

        // Cargar detalles del beneficiario para obtener sus cuentas y billeteras
        if (remesa.beneficiario_dni) {
          const cliente = await buscarCliente(remesa.beneficiario_dni, 'DNI', token)
          if (cliente) {
            setBeneficiarioDetalle(cliente)
          }
        }

        // Setear datos iniciales del formulario
        setFormData({
          id_remitente: remesa.id_remitente,
          remitente_nombre: remesa.remitente_nombre || '',
          id_beneficiario: remesa.id_beneficiario,
          beneficiario_nombre: remesa.beneficiario_nombre || '',
          id_sucursal_destino: remesa.id_sucursal_destino || '',
          monto: remesa.monto ? parseFloat(remesa.monto).toFixed(2) : '',
          comision: remesa.comision ? parseFloat(remesa.comision).toFixed(2) : '0.00',
          otros_gastos: remesa.otros_gastos ? parseFloat(remesa.otros_gastos).toFixed(2) : '0.00',
          moneda_pago: remesa.moneda_pago || 'PEN',
          tipo_cambio: remesa.tipo_cambio ? parseFloat(remesa.tipo_cambio).toFixed(4) : '',
          modo_entrega: remesa.modo_entrega || 'EFECTIVO',
          id_cuenta_cliente: remesa.id_cuenta_cliente || '',
          id_billetera_digital: remesa.id_billetera_digital || '',
          observacion: remesa.observacion || '',
        })
      } catch (error) {
        console.error('Error al cargar dependencias:', error)
      } finally {
        setCargandoDependencias(false)
      }
    }

    cargarDatos()
  }, [remesa, visible, token, sessionBranchId])

  const handleChange = (e) => {
    clearAlerta()
    const { name, value } = e.target
    setFormData((prev) => {
      const nextData = { ...prev, [name]: value }
      
      // Limpiar cuenta o billetera si cambia el modo de entrega
      if (name === 'modo_entrega') {
        if (value === 'EFECTIVO') {
          nextData.id_cuenta_cliente = ''
          nextData.id_billetera_digital = ''
        } else if (value === 'CUENTA_BANCARIA') {
          nextData.id_billetera_digital = ''
          // Autoseleccionar la primera si existe
          if (beneficiarioDetalle?.cuentas?.length > 0) {
            nextData.id_cuenta_cliente = beneficiarioDetalle.cuentas[0].id_cuenta
          } else {
            nextData.id_cuenta_cliente = ''
          }
        } else if (value === 'BILLETERA_DIGITAL') {
          nextData.id_cuenta_cliente = ''
          // Autoseleccionar la primera si existe
          if (beneficiarioDetalle?.billeteras?.length > 0) {
            nextData.id_billetera_digital = beneficiarioDetalle.billeteras[0].id_billetera_digital
          } else {
            nextData.id_billetera_digital = ''
          }
        }
      }
      return nextData
    })
  }

  const handleBlur = (e) => {
    const { name, value } = e.target
    if (value && !isNaN(value)) {
      setFormData((prev) => ({
        ...prev,
        [name]: parseFloat(value).toFixed(2),
      }))
    }
  }

  // Pre-guardar: Evaluar qué cambió
  const handlePreGuardar = () => {
    const cambios = []
    
    // Función auxiliar para comparar
    const comparar = (campo, label, valorOriginal, valorNuevo) => {
      const oldVal = (valorOriginal || '').toString().trim()
      const newVal = (valorNuevo || '').toString().trim()
      if (oldVal !== newVal) {
        cambios.push({
          campo: campo,
          label: label,
          antes: oldVal,
          despues: newVal
        })
      }
    }

    const modoEntregaFinal = formData.modo_entrega || remesa.modo_entrega;

    const cuentaFinal = modoEntregaFinal === 'CUENTA_BANCARIA' 
      ? (formData.id_cuenta_cliente || remesa.id_cuenta_cliente)
      : null;

    const billeteraFinal = modoEntregaFinal === 'BILLETERA_DIGITAL'
      ? (formData.id_billetera_digital || remesa.id_billetera_digital)
      : null;

    const sucursalFinal = formData.id_sucursal_destino || remesa.id_sucursal_destino;

    comparar('id_sucursal_destino', 'Sucursal Destino', remesa.id_sucursal_destino, sucursalFinal)
    comparar('monto', 'Monto', remesa.monto, formData.monto)
    comparar('comision', 'Comisión', remesa.comision, formData.comision)
    comparar('otros_gastos', 'Otros Gastos', remesa.otros_gastos, formData.otros_gastos)
    comparar('moneda_pago', 'Moneda Pago', remesa.moneda_pago, formData.moneda_pago)
    comparar('tipo_cambio', 'Tipo Cambio', remesa.tipo_cambio, formData.tipo_cambio)
    comparar('modo_entrega', 'Modo Entrega', remesa.modo_entrega, modoEntregaFinal)
    comparar('id_cuenta_cliente', 'Cuenta Bancaria ID', remesa.id_cuenta_cliente, cuentaFinal)
    comparar('id_billetera_digital', 'Billetera Digital ID', remesa.id_billetera_digital, billeteraFinal)
    comparar('observacion', 'Observación', remesa.observacion, formData.observacion)

    if (cambios.length === 0) {
      setAlerta({ visible: true, color: 'info', mensaje: 'No se detectaron cambios.' })
      return
    }

    // Se han removido las validaciones estrictas de cuenta y billetera 
    // a petición del usuario. Si no hay cuenta ni original, se pasará nulo.    
    if (!sucursalFinal) {
      setAlerta({ visible: true, color: 'warning', mensaje: 'Debe seleccionar una sucursal destino.' })
      return
    }

    const sucursalOrigen = remesa.id_sucursal_origen || sessionBranchId;
    if (String(sucursalFinal) === String(sucursalOrigen)) {
      setAlerta({ visible: true, color: 'warning', mensaje: 'La sucursal de destino no puede ser igual a la sucursal de origen.' })
      return
    }

    setCambiosDetectados(cambios)
    setModalConfirmacion(true)
  }

  // Guardado real a la BD
  const handleConfirmarGuardado = async () => {
    try {
      setProcesando(true)
      const jsonAuditoria = JSON.stringify({
        fecha_edicion: new Date().toISOString(),
        cambios: cambiosDetectados
      })

      // Convertir valores numéricos y preparar payload
      const payload = {
        ...formData,
        id_remitente: parseInt(formData.id_remitente, 10),
        id_beneficiario: parseInt(formData.id_beneficiario, 10),
        id_sucursal_destino: parseInt(formData.id_sucursal_destino || remesa.id_sucursal_destino, 10),
        monto: parseFloat(formData.monto),
        comision: parseFloat(formData.comision),
        otros_gastos: parseFloat(formData.otros_gastos || 0),
        moneda_pago: formData.moneda_pago || 'PEN',
        tipo_cambio: formData.tipo_cambio ? parseFloat(formData.tipo_cambio) : null,
        modo_entrega: formData.modo_entrega || remesa.modo_entrega,
        id_cuenta_cliente: ((formData.modo_entrega || remesa.modo_entrega) === 'CUENTA_BANCARIA' && (formData.id_cuenta_cliente || remesa.id_cuenta_cliente)) ? parseInt((formData.id_cuenta_cliente || remesa.id_cuenta_cliente), 10) : null,
        id_billetera_digital: ((formData.modo_entrega || remesa.modo_entrega) === 'BILLETERA_DIGITAL' && (formData.id_billetera_digital || remesa.id_billetera_digital)) ? parseInt((formData.id_billetera_digital || remesa.id_billetera_digital), 10) : null,
      }

      await remesasService.actualizarRemesa(token, remesa.id_remesa, payload, jsonAuditoria)
      
      setModalConfirmacion(false)
      onUpdateSuccess()
    } catch (error) {
      setAlerta({ visible: true, color: 'danger', mensaje: error.message || 'Error al actualizar remesa' })
    } finally {
      setProcesando(false)
    }
  }

  return (
    <>
      <CModal visible={visible} onClose={onClose} size="lg" backdrop="static">
        <CModalHeader>
          <CModalTitle>Editar Remesa {remesa?.codigo_remesa}</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {alerta.visible && (
            <AutoDismissAlert color={alerta.color} dismissible onClose={() => setAlerta({ ...alerta, visible: false })}>
              {alerta.mensaje}
            </AutoDismissAlert>
          )}

          {cargandoDependencias ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
              <p className="mt-2 text-muted">Cargando datos...</p>
            </div>
          ) : (
            <>
              {remesa?.estado !== 'REGISTRADA' && (
                <AutoDismissAlert color="warning">
                  Sólo se pueden editar remesas en estado REGISTRADA.
                </AutoDismissAlert>
              )}

              <CRow className="mb-3">
                <CCol md={6}>
                  <CFormInput
                    label="Remitente (No editable)"
                    value={formData.remitente_nombre || remesa?.remitente_dni || ''}
                    disabled
                  />
                </CCol>
                <CCol md={6}>
                  <CFormInput
                    label="Beneficiario (No editable)"
                    value={formData.beneficiario_nombre || remesa?.beneficiario_dni || ''}
                    disabled
                  />
                </CCol>
              </CRow>
              
              <CRow className="mb-3">
                <CCol md={12}>
                  <CFormSelect
                    label="Sucursal Destino"
                    name="id_sucursal_destino"
                    value={formData.id_sucursal_destino}
                    onChange={handleChange}
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  >
                    {sucursales.map(s => (
                      <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>
                    ))}
                  </CFormSelect>
                </CCol>
              </CRow>

              <CRow className="mb-3">
                <CCol md={4}>
                  <CFormInput
                    label="Monto"
                    type="number"
                    name="monto"
                    value={formData.monto}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="text-end fw-bold"
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  />
                </CCol>
                <CCol md={4}>
                  <CFormInput
                    label="Comisión"
                    type="number"
                    name="comision"
                    value={formData.comision}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="text-end"
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  />
                </CCol>
                <CCol md={4}>
                  <CFormInput
                    label="Otros Gastos"
                    type="number"
                    name="otros_gastos"
                    value={formData.otros_gastos}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="text-end text-danger"
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  />
                </CCol>
              </CRow>
              
              <CRow className="mb-3">
                <CCol md={6}>
                  <CFormSelect
                    label="Moneda Pago"
                    name="moneda_pago"
                    value={formData.moneda_pago}
                    onChange={handleChange}
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  >
                    <option value="PEN">PEN</option>
                    <option value="USD">USD</option>
                  </CFormSelect>
                </CCol>
                <CCol md={6}>
                  <CFormInput
                    label="Tipo Cambio"
                    type="number"
                    name="tipo_cambio"
                    value={formData.tipo_cambio}
                    onChange={handleChange}
                    onBlur={(e) => {
                       const v = e.target.value;
                       if(v && !isNaN(v)) setFormData(p => ({...p, tipo_cambio: parseFloat(v).toFixed(4)}))
                    }}
                    className="text-end"
                    disabled={remesa?.estado !== 'REGISTRADA' || formData.moneda_pago === 'PEN'}
                  />
                </CCol>
              </CRow>

              <CRow className="mb-3">
                <CCol md={12}>
                  <CFormSelect
                    label="Modo de Entrega"
                    name="modo_entrega"
                    value={formData.modo_entrega}
                    onChange={handleChange}
                    disabled={remesa?.estado !== 'REGISTRADA'}
                  >
                    <option value="EFECTIVO">EFECTIVO</option>
                    <option value="CUENTA_BANCARIA">CUENTA BANCARIA</option>
                    <option value="BILLETERA_DIGITAL">BILLETERA DIGITAL</option>
                  </CFormSelect>
                </CCol>
              </CRow>

              {(formData.modo_entrega || remesa?.modo_entrega) === 'CUENTA_BANCARIA' && (
                <CRow className="mb-3">
                  <CCol md={12}>
                    <CFormSelect
                      label="Seleccionar Cuenta Bancaria"
                      name="id_cuenta_cliente"
                      value={formData.id_cuenta_cliente}
                      onChange={handleChange}
                      disabled={remesa?.estado !== 'REGISTRADA'}
                    >
                      {beneficiarioDetalle?.cuentas?.map(c => (
                        <option key={c.id_cuenta} value={c.id_cuenta}>
                          {c.abreviatura_banco} - {c.numero_cuenta}
                        </option>
                      ))}
                    </CFormSelect>
                    {(!beneficiarioDetalle?.cuentas || beneficiarioDetalle.cuentas.length === 0) && (
                      <div className="text-danger small mt-1">El beneficiario no tiene cuentas registradas.</div>
                    )}
                  </CCol>
                </CRow>
              )}

              {(formData.modo_entrega || remesa?.modo_entrega) === 'BILLETERA_DIGITAL' && (
                <CRow className="mb-3">
                  <CCol md={12}>
                    <CFormSelect
                      label="Seleccionar Billetera Digital"
                      name="id_billetera_digital"
                      value={formData.id_billetera_digital}
                      onChange={handleChange}
                      disabled={remesa?.estado !== 'REGISTRADA'}
                    >
                      {beneficiarioDetalle?.billeteras?.map(b => (
                        <option key={b.id_billetera_digital} value={b.id_billetera_digital}>
                          {b.nombre_billetera} - {b.numero_telefono}
                        </option>
                      ))}
                    </CFormSelect>

                    {(() => {
                      const selectedBilleteraId = formData.id_billetera_digital || remesa?.id_billetera_digital
                      const selectedBilletera = beneficiarioDetalle?.billeteras?.find(
                        b => String(b.id_billetera_digital) === String(selectedBilleteraId)
                      )
                      if (!selectedBilletera) return null
                      return (
                        <div className="d-flex align-items-center gap-2 mt-2 p-2 rounded bg-light border">
                          <LogoBilletera
                            src={selectedBilletera.logo_url}
                            nombre={selectedBilletera.nombre_billetera}
                            size={28}
                          />
                          <span className="small fw-semibold">
                            {selectedBilletera.nombre_billetera} - {selectedBilletera.numero_telefono}
                          </span>
                        </div>
                      )
                    })()}

                    {(!beneficiarioDetalle?.billeteras || beneficiarioDetalle.billeteras.length === 0) && (
                      <div className="text-danger small mt-1">El beneficiario no tiene billeteras registradas.</div>
                    )}
                  </CCol>
                </CRow>
              )}

              <CRow className="mb-1">
                <CCol md={12}>
                  <CFormTextarea
                    label="Observación"
                    name="observacion"
                    value={formData.observacion}
                    onChange={handleChange}
                    disabled={remesa?.estado !== 'REGISTRADA'}
                    rows={2}
                  />
                </CCol>
              </CRow>
            </>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={onClose} disabled={procesando || cargandoDependencias}>
            Cancelar
          </CButton>
          <CButton 
            color="primary" 
            onClick={handlePreGuardar} 
            disabled={procesando || cargandoDependencias || remesa?.estado !== 'REGISTRADA'}
          >
            Guardar Cambios
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal de Confirmación de Cambios */}
      <CModal visible={modalConfirmacion} onClose={() => !procesando && setModalConfirmacion(false)} backdrop="static">
        <CModalHeader>
          <CModalTitle>Confirmar Cambios</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>Por favor revise los cambios que se van a aplicar a la remesa <strong>{remesa?.codigo_remesa}</strong>:</p>
          <CTable bordered small>
            <CTableHead color="light">
              <CTableRow>
                <CTableHeaderCell>Campo</CTableHeaderCell>
                <CTableHeaderCell>Anterior</CTableHeaderCell>
                <CTableHeaderCell>Nuevo</CTableHeaderCell>
              </CTableRow>
            </CTableHead>
            <CTableBody>
              {cambiosDetectados.map((c, i) => (
                <CTableRow key={i}>
                  <CTableDataCell><strong>{c.label}</strong></CTableDataCell>
                  <CTableDataCell className="text-danger">{c.antes || '-'}</CTableDataCell>
                  <CTableDataCell className="text-success">{c.despues || '-'}</CTableDataCell>
                </CTableRow>
              ))}
            </CTableBody>
          </CTable>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalConfirmacion(false)} disabled={procesando}>
            Volver a Editar
          </CButton>
          <CButton color="success" onClick={handleConfirmarGuardado} disabled={procesando}>
            {procesando ? <CSpinner size="sm" /> : 'Aceptar y Guardar'}
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default ModalEditarRemesa
