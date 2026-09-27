import React, { useState, useEffect } from 'react'
import Select from 'react-select'
import {
  CForm,
  CRow,
  CCol,
  CFormInput,
  CFormSelect,
  CFormTextarea,
  CButton,
  CCard,
  CCardBody,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CAccordion,
  CAccordionItem,
  CAccordionHeader,
  CAccordionBody,
  CListGroup,
  CListGroupItem,
} from '@coreui/react'
import BuscadorCliente from './BuscadorCliente'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { branchService } from '../../../services/branchService'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { isValidSalario, toUpperCaseText, formatATM } from '../../../utils/validaciones'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

const FormularioNuevaRemesa = ({ onGuardadoExitoso, idSucursalOrigen }) => {
  // Estados para capturar los clientes seleccionados
  const [remitente, setRemitente] = useState(null)
  const [beneficiario, setBeneficiario] = useState(null)
  
  // Keys para forzar el remounting y resetear los buscadores si son iguales
  const [remitenteKey, setRemitenteKey] = useState(() => Date.now())
  const [beneficiarioKey, setBeneficiarioKey] = useState(() => Date.now() + 1)
  const [activeAccordionKeys, setActiveAccordionKeys] = useState([1, 2])

  // Estados para los datos de la remesa
  const [monto, setMonto] = useState('')
  const [comision, setComision] = useState('')
  const [porcentajeComision, setPorcentajeComision] = useState('CUSTOM')
  const [observaciones, setObservaciones] = useState('')
  const [canalCobro, setCanalCobro] = useState('EFECTIVO')
  const [sucursalDestino, setSucursalDestino] = useState('')
  const [sucursalesDisponibles, setSucursalesDisponibles] = useState([])
  const [mensajeAlerta, setMensajeAlerta] = useState(null)

  // Estados para cuentas/billeteras del beneficiario
  const [idCuentaCliente, setIdCuentaCliente] = useState(null)
  const [idBilleteraDigital, setIdBilleteraDigital] = useState(null)
  const [metodoCobroConfirmado, setMetodoCobroConfirmado] = useState(false)

  // Estado para el modal
  const [modalResumenVisible, setModalResumenVisible] = useState(false)
  const [modalClienteVisible, setModalClienteVisible] = useState(false)
  const [cargando, setCargando] = useState(false)

  // Extraemos el token y la sucursal actual de la sesión logueada
  const { token, id_sucursal: sessionBranchId } = useSession()
  const SUCURSAL_ORIGEN_ID = idSucursalOrigen || sessionBranchId

  useEffect(() => {
    const cargarSucursales = async () => {
      if (!token) return

      try {
        const sucursales = await branchService.listarSucursales(token)
        const filtradas = sucursales.filter((s) => s.id_sucursal !== SUCURSAL_ORIGEN_ID && s.activo)
        setSucursalesDisponibles(filtradas)
      } catch (error) {
        console.error('Error al cargar sucursales:', error)
      }
    }
    cargarSucursales()
  }, [token, SUCURSAL_ORIGEN_ID])

  const handleMontoChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setMonto('')
      setComision('')
      return
    }
    
    const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
    setMonto(numericValue)

    if (porcentajeComision !== 'CUSTOM') {
      const parsedMonto = Number(numericValue)
      const parsedPorc = Number(porcentajeComision)
      if (!isNaN(parsedMonto) && !isNaN(parsedPorc)) {
        setComision((parsedMonto * (parsedPorc / 100)).toFixed(2))
      }
    }
  }

  const handlePorcentajeChange = (e) => {
    const val = e.target.value
    setPorcentajeComision(val)
    if (val !== 'CUSTOM') {
      const parsedMonto = Number(monto)
      const parsedPorc = Number(val)
      if (!isNaN(parsedMonto) && !isNaN(parsedPorc)) {
        setComision((parsedMonto * (parsedPorc / 100)).toFixed(2))
      }
    }
  }

  const handleComisionChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setComision('')
      setPorcentajeComision('CUSTOM')
      return
    }
    
    const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
    setComision(numericValue)
    setPorcentajeComision('CUSTOM')
  }

  const handleSetRemitente = (cliente) => {
    if (beneficiario && cliente && beneficiario.id_cliente === cliente.id_cliente) {
      setMensajeAlerta({ tipo: 'danger', texto: 'El Remitente y el Beneficiario no pueden ser la misma persona.' })
      setRemitenteKey(Date.now())
    } else {
      setRemitente(cliente)
      setActiveAccordionKeys(prev => prev.filter(k => k !== 2))
    }
  }

  const handleSetBeneficiario = (cliente) => {
    if (remitente && cliente && remitente.id_cliente === cliente.id_cliente) {
      setMensajeAlerta({ tipo: 'danger', texto: 'El Remitente y el Beneficiario no pueden ser la misma persona.' })
      setBeneficiarioKey(Date.now())
    } else {
      setBeneficiario(cliente)
      setIdCuentaCliente(null)
      setIdBilleteraDigital(null)
      setCanalCobro('EFECTIVO')
      setMetodoCobroConfirmado(false)
    }
  }

  const handleGuardarRemesa = async (e) => {
    e.preventDefault()

    setMensajeAlerta(null)

    if (!remitente || !beneficiario) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar un remitente y un beneficiario.' })
      return
    }
    if (!metodoCobroConfirmado) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar un método de cobro (Efectivo, Cuenta o Billetera) para el beneficiario.' })
      return
    }
    if (!isValidSalario(monto) || Number(monto) <= 0) {
      setMensajeAlerta({ tipo: 'danger', texto: 'El monto ingresado no es válido. Debe ser un número mayor a 0.' })
      return
    }
    if (!isValidSalario(comision) || Number(comision) < 0) {
      setMensajeAlerta({ tipo: 'danger', texto: 'La comisión ingresada no es válida. Debe ser un número mayor o igual a 0.' })
      return
    }
    if (!sucursalDestino) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar una sucursal de destino.' })
      return
    }
    if (canalCobro === 'CUENTA_BANCARIA' && !idCuentaCliente) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar una cuenta bancaria del beneficiario.' })
      return
    }
    if (canalCobro === 'BILLETERA_DIGITAL' && !idBilleteraDigital) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar una billetera digital del beneficiario.' })
      return
    }

    setModalResumenVisible(true)
  }

  const confirmarGuardarRemesa = async () => {
    setCargando(true)
    const payload = {
      id_remitente: remitente.id_cliente,
      id_beneficiario: beneficiario.id_cliente,
      id_sucursal_origen: SUCURSAL_ORIGEN_ID,
      id_sucursal_destino: sucursalDestino,
      monto: Number(monto),
      comision: Number(comision),
      modo_entrega: canalCobro,
      observacion: observaciones,
      id_cuenta_cliente: canalCobro === 'CUENTA_BANCARIA' ? idCuentaCliente : null,
      id_billetera_digital: canalCobro === 'BILLETERA_DIGITAL' ? idBilleteraDigital : null,
    }

    try {
      const respuesta = await remesasService.guardarRemesa(token, payload)
      const idRemesa = typeof respuesta === 'object' ? respuesta.id_remesa : respuesta
      const codigoRemesa = typeof respuesta === 'object' ? respuesta.codigo_remesa : null

      setMensajeAlerta({
        tipo: 'success',
        texto: codigoRemesa
          ? `Registrada con éxito! Código: ${codigoRemesa}`
          : `¡Registrada con éxito! ID de Transacción: ${idRemesa}`,
      })

      setMonto('')
      setComision('')
      setPorcentajeComision('CUSTOM')
      setObservaciones('')

      if (onGuardadoExitoso) {
        onGuardadoExitoso()
      }

      setRemitente(null)
      setBeneficiario(null)
      setIdCuentaCliente(null)
      setIdBilleteraDigital(null)
      setCanalCobro('EFECTIVO')
      setMetodoCobroConfirmado(false)
      setSucursalDestino('')
      setModalResumenVisible(false)
    } catch (error) {
      console.error('Error al guardar:', error)
      setMensajeAlerta({ tipo: 'danger', texto: 'Hubo un error al guardar el Giro: ' + error.message })
      setModalResumenVisible(false)
    } finally {
      setCargando(false)
    }
  }

  const renderBeneficiarioConfirmado = () => {
    if (!beneficiario) return null;
    
    let cuentaTxt = null;
    if (canalCobro === 'CUENTA_BANCARIA' && idCuentaCliente && beneficiario.cuentas) {
      const c = beneficiario.cuentas.find(x => String(x.id_cuenta) === String(idCuentaCliente))
      if (c) cuentaTxt = `Cuenta Bancaria: ${c.abreviatura_banco} - ${c.numero_cuenta}`
    }
    
    let billeteraTxt = null;
    if (canalCobro === 'BILLETERA_DIGITAL' && idBilleteraDigital && beneficiario.billeteras) {
      const b = beneficiario.billeteras.find(x => String(x.id_billetera_digital) === String(idBilleteraDigital))
      if (b) billeteraTxt = `Billetera Digital: ${b.nombre_billetera} - ${b.numero_telefono}`
    }
    
    let efectivoTxt = null;
    if (canalCobro === 'EFECTIVO' && metodoCobroConfirmado) {
      efectivoTxt = `Cobro en Efectivo (Ventanilla)`
    }

    return (
      <AutoDismissAlert color="success" className="p-2 mb-3 d-flex flex-column mt-2">
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <span className="small text-muted mb-1 d-block">Beneficiario seleccionado:</span>
            <span className="fw-bold fs-6 text-dark">{beneficiario.razon_social || `${beneficiario.nombres} ${beneficiario.apellidos}`}</span>
            <span className="small text-muted mb-1 d-block">{beneficiario.tipo_documento}: {beneficiario.numero_documento}</span>
            {cuentaTxt && <span className="small fw-bold text-dark d-block">{cuentaTxt}</span>}
            {billeteraTxt && <span className="small fw-bold text-dark d-block">{billeteraTxt}</span>}
            {efectivoTxt && <span className="small fw-bold text-dark d-block">{efectivoTxt}</span>}
          </div>
          <div className="d-flex flex-column gap-1">
            {metodoCobroConfirmado && (
              <CButton color="warning" variant="outline" size="sm" onClick={() => setMetodoCobroConfirmado(false)}>
                Cambiar
              </CButton>
            )}
            <CButton color="danger" variant="outline" size="sm" onClick={() => {
              setBeneficiario(null)
              setIdCuentaCliente(null)
              setIdBilleteraDigital(null)
              setCanalCobro('EFECTIVO')
              setMetodoCobroConfirmado(false)
            }}>
              Quitar
            </CButton>
          </div>
        </div>
      </AutoDismissAlert>
    )
  }

  const renderRemitenteConfirmado = () => {
    if (!remitente) return null;
    return (
      <AutoDismissAlert color="success" className="p-2 mb-3 d-flex flex-column mt-2">
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <span className="small text-muted mb-1 d-block">Remitente seleccionado:</span>
            <span className="fw-bold fs-6 text-dark">{remitente.razon_social || `${remitente.nombres} ${remitente.apellidos}`}</span>
            <span className="small text-muted mb-1 d-block">{remitente.tipo_documento}: {remitente.numero_documento}</span>
          </div>
          <CButton color="danger" variant="outline" size="sm" onClick={() => {
            setRemitente(null)
            setActiveAccordionKeys(prev => Array.from(new Set([...prev, 2])))
          }}>Quitar</CButton>
        </div>
      </AutoDismissAlert>
    )
  }

  const sucursalesOptions = sucursalesDisponibles.map((sucursal) => ({
    value: sucursal.id_sucursal,
    label: sucursal.nombre,
    direccion: sucursal.direccion,
  }));

  return (
    <CForm onSubmit={handleGuardarRemesa}>
      {mensajeAlerta && (
        <AutoDismissAlert color={mensajeAlerta.tipo} dismissible onClose={() => setMensajeAlerta(null)}>
          {mensajeAlerta.texto}
        </AutoDismissAlert>
      )}
      <h6 className="text-medium-emphasis mb-2">1. Datos de los Clientes</h6>
      
      <CAccordion alwaysOpen activeItemKey={activeAccordionKeys} className="mb-3 border rounded">
        <CAccordionItem itemKey={1}>
          <CAccordionHeader>
            <div className="d-flex justify-content-between align-items-center w-100 me-3">
              <span>Buscar Beneficiario</span>
              <CButton 
                color="info" 
                size="sm" 
                variant="outline" 
                disabled={!beneficiario}
                onClick={(e) => {
                  e.stopPropagation();
                  setModalClienteVisible(true);
                }}
              >
                + Agregar cuenta/billetera
              </CButton>
            </div>
          </CAccordionHeader>
          <CAccordionBody className="p-2 pt-3">
            <BuscadorCliente
              key={beneficiarioKey}
              label=""
              ocultarAlertaInterna={true}
              onCerrarAcordeon={() => {}}
              onClienteSeleccionado={handleSetBeneficiario}
            />
            {renderBeneficiarioConfirmado()}

            {beneficiario && !metodoCobroConfirmado && (
              <div className="mt-3 bg-light p-2 rounded border">
                <h6 className="small fw-bold">Seleccione un método de cobro:</h6>
                {(!beneficiario.cuentas || beneficiario.cuentas.length === 0) && (!beneficiario.billeteras || beneficiario.billeteras.length === 0) ? (
                  <AutoDismissAlert color="info" className="mb-2 small text-center p-2">
                    El cliente no tiene cuentas ni billeteras registradas. Seleccione "Cobro en Efectivo" o agregue una cuenta.
                  </AutoDismissAlert>
                ) : null}
                <CListGroup className="small">
                  <CListGroupItem 
                    component="button"
                    type="button"
                    onClick={() => {
                      setIdCuentaCliente(null);
                      setIdBilleteraDigital(null);
                      setCanalCobro('EFECTIVO');
                      setMetodoCobroConfirmado(true);
                      setActiveAccordionKeys(prev => Array.from(new Set([...prev.filter(k => k !== 1), 2])));
                    }}
                  >
                    <strong>Cobro en Efectivo (Ventanilla)</strong>
                  </CListGroupItem>
                  {beneficiario.cuentas && beneficiario.cuentas.map(cuenta => (
                    <CListGroupItem 
                      key={cuenta.id_cuenta}
                      component="button"
                      type="button"
                      onClick={() => {
                        setIdCuentaCliente(cuenta.id_cuenta);
                        setIdBilleteraDigital(null);
                        setCanalCobro('CUENTA_BANCARIA');
                        setMetodoCobroConfirmado(true);
                        setActiveAccordionKeys(prev => Array.from(new Set([...prev.filter(k => k !== 1), 2])));
                      }}
                    >
                      <div><strong>Cuenta Bancaria:</strong> {cuenta.abreviatura_banco} - {cuenta.numero_cuenta}</div>
                    </CListGroupItem>
                  ))}
                  {beneficiario.billeteras && beneficiario.billeteras.map(billetera => (
                    <CListGroupItem 
                      key={billetera.id_billetera_digital}
                      component="button"
                      type="button"
                      onClick={() => {
                        setIdBilleteraDigital(billetera.id_billetera_digital);
                        setIdCuentaCliente(null);
                        setCanalCobro('BILLETERA_DIGITAL');
                        setMetodoCobroConfirmado(true);
                        setActiveAccordionKeys(prev => Array.from(new Set([...prev.filter(k => k !== 1), 2])));
                      }}
                    >
                      <div><strong>Billetera Digital:</strong> {billetera.nombre_billetera} - {billetera.numero_telefono}</div>
                    </CListGroupItem>
                  ))}
                </CListGroup>
              </div>
            )}
          </CAccordionBody>
        </CAccordionItem>

        <CAccordionItem itemKey={2}>
          <CAccordionHeader>Buscar Remitente</CAccordionHeader>
          <CAccordionBody className="p-2 pt-3">
            <BuscadorCliente
              key={remitenteKey}
              label=""
              ocultarAlertaInterna={true}
              onCerrarAcordeon={() => setActiveAccordionKeys(prev => prev.filter(k => k !== 2))}
              onClienteSeleccionado={handleSetRemitente}
            />
            {renderRemitenteConfirmado()}
          </CAccordionBody>
        </CAccordionItem>
      </CAccordion>

      <ModalCreacionRapidaClientes
        visible={modalClienteVisible}
        setVisible={setModalClienteVisible}
        clienteExistente={beneficiario}
        onGuardar={(clienteActualizado) => {
          setBeneficiario(clienteActualizado)
        }}
      />

      <h6 className="text-medium-emphasis mb-1 mt-2">2. Detalles del Giro</h6>
      
      <CRow className="mb-2">
        <CCol xs={12}>
          <div className="mb-1">
            <span className="small fw-bold">Sucursal de Destino</span>
          </div>
          <Select
            options={sucursalesOptions}
            value={sucursalesOptions.find(opt => opt.value === sucursalDestino)}
            onChange={(selectedOption) => setSucursalDestino(selectedOption ? selectedOption.value : '')}
            placeholder="Seleccione una sucursal..."
            isClearable
            isSearchable
            styles={{
              control: (base) => ({
                ...base,
                minHeight: '35px',
              })
            }}
          />

          {sucursalDestino && (
            <CCard className="mt-2 bg-light border-info" style={{ borderLeft: '4px solid #39f' }}>
              <CCardBody className="p-2 d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="mb-0 text-info">
                    {sucursalesDisponibles.find(s => s.id_sucursal === sucursalDestino)?.nombre}
                  </h6>
                  <small className="text-muted">
                    {sucursalesDisponibles.find(s => s.id_sucursal === sucursalDestino)?.direccion || 'Sin dirección registrada'}
                  </small>
                </div>
                <CButton size="sm" color="secondary" variant="outline" onClick={() => setSucursalDestino('')}>
                  Quitar
                </CButton>
              </CCardBody>
            </CCard>
          )}
        </CCol>
      </CRow>

      <CRow className="mb-2 align-items-end">
        <CCol xs={4}>
          <CFormInput
            type="text"
            className="fs-5 fw-bold text-primary"
            label={<span className="small fw-bold">Monto a Enviar</span>}
            placeholder="S/. 0.00"
            value={formatATM(monto)}
            onChange={handleMontoChange}
            required
          />
        </CCol>
        <CCol xs={4}>
          <CFormSelect
            label={<span className="small fw-bold">% Comisión</span>}
            value={porcentajeComision}
            onChange={handlePorcentajeChange}
            size="sm"
            className="mb-1"
          >
            <option value="CUSTOM">Manual</option>
            {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(p => (
              <option key={p} value={p}>{p}%</option>
            ))}
          </CFormSelect>
        </CCol>
        <CCol xs={4}>
          <CFormInput
            type="text"
            className="fs-5 fw-bold text-success"
            label={<span className="small fw-bold">Comisión</span>}
            placeholder="S/. 0.00"
            value={formatATM(comision)}
            onChange={handleComisionChange}
            required
          />
        </CCol>
      </CRow>

      <CRow className="mb-3">
        <CCol xs={12}>
          <CFormTextarea
            label={<span className="small fw-bold">Observaciones (Opcional)</span>}
            size="sm"
            placeholder="Algún detalle extra sobre el Giro..."
            value={observaciones}
            onChange={(e) => setObservaciones(toUpperCaseText(e.target.value))}
            rows={1}
          />
        </CCol>
      </CRow>

      <div className="d-grid gap-2">
        <CButton type="submit" color="primary" size="lg">
          Revisar y Registrar Giro
        </CButton>
      </div>

      <CModal
        visible={modalResumenVisible}
        onClose={() => setModalResumenVisible(false)}
        alignment="center"
        size="sm"
      >
        <CModalHeader className="py-2">
          <CModalTitle className="fs-6">Resumen del Giro</CModalTitle>
        </CModalHeader>
        <CModalBody className="py-2">
          <p className="mb-2 small">Confirme los detalles antes de guardar.</p>
          <ul className="list-group mb-2 list-group-flush small">
            <li className="list-group-item py-1 px-0">
              <strong>Remitente:</strong> {remitente?.nombres || remitente?.razon_social}{' '}
              {remitente?.apellidos}
            </li>
            <li className="list-group-item py-1 px-0">
              <strong>Beneficiario:</strong> {beneficiario?.nombres || beneficiario?.razon_social}{' '}
              {beneficiario?.apellidos}
            </li>
            <li className="list-group-item py-1 px-0">
              <strong>Destino:</strong>{' '}
              {sucursalesDisponibles.find((s) => s.id_sucursal === sucursalDestino)?.nombre}
            </li>
            <li className="list-group-item py-1 px-0 border-bottom-0">
              <strong>Canal:</strong> {canalCobro}
            </li>
          </ul>
          <div className="alert alert-info py-2 mb-0">
            <h6 className="alert-heading text-center mb-0">
              <strong>Total a Cobrar: </strong>
              <span className="fs-5">S/ {(Number(monto) + Number(comision)).toFixed(2)}</span>
            </h6>
            <div className="text-center mt-1" style={{ fontSize: '0.75rem' }}>
              (Monto: S/ {Number(monto).toFixed(2)} + Com.: S/ {Number(comision).toFixed(2)})
            </div>
          </div>
        </CModalBody>
        <CModalFooter className="py-1">
          <CButton
            color="secondary"
            size="sm"
            onClick={() => setModalResumenVisible(false)}
            disabled={cargando}
          >
            Cancelar
          </CButton>
          <CButton color="primary" size="sm" onClick={confirmarGuardarRemesa} disabled={cargando}>
            {cargando ? 'Guardando...' : 'Confirmar y Guardar'}
          </CButton>
        </CModalFooter>
      </CModal>
    </CForm>
  )
}

export default FormularioNuevaRemesa
