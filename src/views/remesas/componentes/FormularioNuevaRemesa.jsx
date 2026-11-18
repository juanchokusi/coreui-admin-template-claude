import React, { useState, useEffect } from 'react'
import SelectGenerico from '../../../components/common/SelectGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import {
  CForm,
  CRow,
  CCol,
  CFormInput,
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
  CAlert,
} from '@coreui/react'
import BuscadorCliente from './BuscadorCliente'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { buscarCliente } from '../../../services/clientesService'
import { branchService } from '../../../services/branchService'
import { remesasService } from '../../../services/remesasService'
import { parametrosService } from '../../../services/parametrosService'
import { mensajeriaService } from '../../../services/mensajeriaService'
import { useSession } from '../../../hooks/useSession'
import { isValidSalario, toUpperCaseText, formatATM } from '../../../utils/validaciones'
import LogoBilletera from '../../../components/common/LogoBilletera'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilLockUnlocked, cilWarning, cilShieldAlt } from '@coreui/icons'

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
  const [comisionSugeridaMatriz, setComisionSugeridaMatriz] = useState(null)
  const [esComisionManual, setEsComisionManual] = useState(false)
  const [porcentajeComision, setPorcentajeComision] = useState('CUSTOM')
  const [otrosGastos, setOtrosGastos] = useState('')
  const [monedaPago, setMonedaPago] = useState('PEN')
  const [tipoCambio, setTipoCambio] = useState('')
  const [tcOficialVigente, setTcOficialVigente] = useState(null)
  const [tcEsDelDia, setTcEsDelDia] = useState(true)
  const [tcDesbloqueadoPIN, setTcDesbloqueadoPIN] = useState(false)
  const [modalPinVisible, setModalPinVisible] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(null)
  const [validandoPin, setValidandoPin] = useState(false)

  // Políticas de empresa y umbrales PIN (RN-PAR-07)
  const [politicasEmpresa, setPoliticasEmpresa] = useState(null)
  const [montoAutorizadoPIN, setMontoAutorizadoPIN] = useState(false)
  const [modalPinMontoVisible, setModalPinMontoVisible] = useState(false)
  const [pinMontoInput, setPinMontoInput] = useState('')
  const [pinMontoError, setPinMontoError] = useState(null)
  const [validandoPinMonto, setValidandoPinMonto] = useState(false)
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
  const [modalFraccionamientoVisible, setModalFraccionamientoVisible] = useState(false)
  const [modalConfirmarFraccionamientoVisible, setModalConfirmarFraccionamientoVisible] = useState(false)
  const [fracciones, setFracciones] = useState([])
  const [cargando, setCargando] = useState(false)

  // Extraemos el token y la sucursal actual de la sesión logueada
  const { token, id_sucursal: sessionBranchId } = useSession()
  const SUCURSAL_ORIGEN_ID = idSucursalOrigen || sessionBranchId

  useEffect(() => {
    const cargarSucursales = async () => {
      if (!token) return

      try {
        const sucursales = await branchService.listarSucursalesActivas(token, SUCURSAL_ORIGEN_ID)
        setSucursalesDisponibles(sucursales)
      } catch (error) {
        console.error('Error al cargar sucursales:', error)
      }
    }
    cargarSucursales()
  }, [token, SUCURSAL_ORIGEN_ID])

  // Carga del Tipo de Cambio Oficial Vigente (RN-PAR-02)
  useEffect(() => {
    const cargarTipoCambio = async () => {
      if (!token) return
      try {
        const res = await parametrosService.obtenerTipoCambioVigente(token)
        if (res?.exito && res?.hay_tipo_cambio && res.tipo_cambio) {
          setTcOficialVigente(res.tipo_cambio)
          setTcEsDelDia(Boolean(res.es_del_dia))
          if (monedaPago === 'USD' && !tcDesbloqueadoPIN) {
            setTipoCambio(String(res.tipo_cambio.tc_remesas || res.tipo_cambio.compra || ''))
          }
        }
      } catch (err) {
        console.warn('No se pudo precargar el tipo de cambio oficial:', err.message)
      }
    }
    cargarTipoCambio()
  }, [token, monedaPago, tcDesbloqueadoPIN])

  // Carga de Políticas de Empresa y Umbrales PIN (RN-PAR-07)
  useEffect(() => {
    if (!token) return
    parametrosService
      .obtenerPoliticasEmpresa(token)
      .then((res) => {
        if (res?.exito && res?.politicas) {
          setPoliticasEmpresa(res.politicas)
        }
      })
      .catch((err) => console.warn('Error al cargar políticas de empresa:', err.message))
  }, [token])

  // Desbloqueo de T/C mediante PIN de Supervisor (RN-PAR-03)
  const handleValidarPinTc = async (e) => {
    e.preventDefault()
    setPinError(null)
    const pinLimpio = pinInput.trim().toUpperCase()
    if (!pinLimpio || pinLimpio.length !== 6) {
      setPinError('El PIN debe contener exactamente 6 caracteres.')
      return
    }

    setValidandoPin(true)
    try {
      await mensajeriaService.validarYConsumirPin(token, {
        codigo: pinLimpio,
        accion_esperada: 'MODIFICAR_TC',
      })
      setTcDesbloqueadoPIN(true)
      setModalPinVisible(false)
      setPinInput('')
      setMensajeAlerta({
        tipo: 'info',
        texto: 'Tipo de cambio desbloqueado por código PIN de supervisor.',
      })
    } catch (err) {
      setPinError(err.message || 'Código PIN inválido, revocado o expirado.')
    } finally {
      setValidandoPin(false)
    }
  }

  // Autorización de Monto Superior al Umbral mediante PIN de Supervisor (RN-PAR-07)
  const handleValidarPinMonto = async (e) => {
    e.preventDefault()
    setPinMontoError(null)
    const pinLimpio = pinMontoInput.trim().toUpperCase()
    if (!pinLimpio || pinLimpio.length !== 6) {
      setPinMontoError('El PIN debe contener exactamente 6 caracteres.')
      return
    }

    setValidandoPinMonto(true)
    try {
      await mensajeriaService.validarYConsumirPin(token, {
        codigo: pinLimpio,
        accion_esperada: 'GENERICO',
      })
      setMontoAutorizadoPIN(true)
      setModalPinMontoVisible(false)
      setPinMontoInput('')
      setMensajeAlerta({
        tipo: 'info',
        texto: 'Monto superior al umbral autorizado correctamente por supervisor.',
      })
      setModalResumenVisible(true)
    } catch (err) {
      setPinMontoError(err.message || 'Código PIN inválido, revocado o expirado.')
    } finally {
      setValidandoPinMonto(false)
    }
  }

  const handleMontoChange = (e) => {
    setMontoAutorizadoPIN(false)
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setMonto('')
      setComision('')
      setComisionSugeridaMatriz(null)
      setEsComisionManual(false)
      return
    }
    
    const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
    setMonto(numericValue)

    // Si no es comisión manual, consultar matriz de tarifas (RN-PAR-06)
    if (!esComisionManual && token) {
      parametrosService
        .calcularComisionRemesa(token, numericValue, monedaPago, tipoCambio)
        .then((res) => {
          if (res?.exito && res?.tiene_tarifa) {
            setComision(String(res.comision_sugerida))
            setComisionSugeridaMatriz(res.comision_sugerida)
            setPorcentajeComision('CUSTOM')
          } else if (porcentajeComision !== 'CUSTOM') {
            const parsedMonto = Number(numericValue)
            const parsedPorc = Number(porcentajeComision)
            if (!isNaN(parsedMonto) && !isNaN(parsedPorc)) {
              setComision((parsedMonto * (parsedPorc / 100)).toFixed(2))
            }
          }
        })
        .catch(() => {})
    } else if (porcentajeComision !== 'CUSTOM') {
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
    setEsComisionManual(val === 'CUSTOM')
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
      setEsComisionManual(true)
      return
    }
    
    const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
    setComision(numericValue)
    setPorcentajeComision('CUSTOM')
    setEsComisionManual(true)
  }

  const handleOtrosGastosChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setOtrosGastos('')
      return
    }
    const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
    setOtrosGastos(numericValue)
  }

  const handleTipoCambioChange = (e) => {
    // Allows only digits
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setTipoCambio('')
      return
    }
    const numericValue = (parseInt(rawVal, 10) / 10000).toFixed(4)
    setTipoCambio(numericValue)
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

  const handleBeneficiarioActualizado = async (clienteGuardado) => {
    if (!clienteGuardado) return
    try {
      setBeneficiario((prev) => ({
        ...prev,
        ...clienteGuardado,
        cuentas: clienteGuardado.cuentas || [],
        billeteras: clienteGuardado.billeteras || [],
      }))
      setMetodoCobroConfirmado(false)

      if (clienteGuardado.numero_documento) {
        const clienteActualizado = await buscarCliente(
          clienteGuardado.numero_documento,
          clienteGuardado.tipo_documento || 'DOCUMENTO',
          token,
        )
        if (clienteActualizado) {
          setBeneficiario(clienteActualizado)
        }
      }
    } catch (err) {
      console.error('Error refrescando beneficiario:', err)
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
    if (otrosGastos !== '' && (isNaN(Number(otrosGastos)) || Number(otrosGastos) < 0)) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Los otros gastos deben ser un número válido mayor o igual a 0.' })
      return
    }
    if (tipoCambio !== '' && (isNaN(Number(tipoCambio)) || Number(tipoCambio) < 0)) {
      setMensajeAlerta({ tipo: 'danger', texto: 'El tipo de cambio debe ser un número válido mayor o igual a 0.' })
      return
    }
    if (!sucursalDestino) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar una sucursal de destino.' })
      return
    }
    if (String(sucursalDestino) === String(SUCURSAL_ORIGEN_ID)) {
      setMensajeAlerta({ tipo: 'danger', texto: 'La sucursal de destino no puede ser igual a la sucursal de origen.' })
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

    // Validación de Umbral Máximo de Envío por PIN (RN-PAR-07)
    const maxEnvio = Number(politicasEmpresa?.max_monto_envio_remesa) || 0
    if (maxEnvio > 0 && !montoAutorizadoPIN) {
      const montoNum = Number(monto) || 0
      const tcNum = Number(tipoCambio) || 1
      const montoPen = monedaPago === 'USD' ? montoNum * tcNum : montoNum
      if (montoPen > maxEnvio) {
        setPinMontoError(null)
        setPinMontoInput('')
        setModalPinMontoVisible(true)
        return
      }
    }

    setModalResumenVisible(true)
  }

  const initFracciones = () => {
    let restante = Number(monto);
    let partes = [];
    let id = 1;
    while (restante > 0) {
      if (restante > 2000) {
        partes.push({ id, monto: 2000 });
        restante -= 2000;
      } else {
        partes.push({ id, monto: Number(restante.toFixed(2)) });
        restante = 0;
      }
      id++;
    }
    setFracciones(partes);
  };

  const handleFraccionChange = (index, value) => {
    let newMonto = Number(value);
    if (isNaN(newMonto) || newMonto < 0) return;
    if (newMonto > 2000) newMonto = 2000;
    
    let totalRemesa = Number(monto);
    let newFracciones = [...fracciones];
    newFracciones[index].monto = newMonto;
    
    let sumUpToIndex = 0;
    for (let i = 0; i <= index; i++) {
       sumUpToIndex += newFracciones[i].monto;
    }
    
    if (sumUpToIndex >= totalRemesa) {
       newFracciones[index].monto = totalRemesa - (sumUpToIndex - newMonto);
       newFracciones = newFracciones.slice(0, index + 1);
    } else {
       newFracciones = newFracciones.slice(0, index + 1);
       let restante = totalRemesa - sumUpToIndex;
       let nextId = newFracciones[newFracciones.length - 1].id + 1;
       while (restante > 0) {
         if (restante > 2000) {
           newFracciones.push({ id: nextId++, monto: 2000 });
           restante -= 2000;
         } else {
           newFracciones.push({ id: nextId++, monto: Number(restante.toFixed(2)) });
           restante = 0;
         }
       }
    }
    setFracciones(newFracciones);
  };

  const handlePreguntarFraccionamiento = () => {
    setModalResumenVisible(false);
    // RN-REM-10: Fraccionamiento reservado exclusivamente para moneda nacional (PEN)
    if (moneda === 'PEN' && Number(monto) > 2000) {
        initFracciones();
        setModalFraccionamientoVisible(true);
    } else if (moneda === 'PEN') {
        setModalConfirmarFraccionamientoVisible(true);
    } else {
        confirmarGuardarRemesa(false);
    }
  };

  const confirmarGuardarRemesa = async (usaFracciones = false) => {
    setCargando(true)
    const payload = {
      id_remitente: remitente.id_cliente,
      id_beneficiario: beneficiario.id_cliente,
      id_sucursal_origen: SUCURSAL_ORIGEN_ID,
      id_sucursal_destino: sucursalDestino,
      monto: Number(monto),
      comision: Number(comision),
      otros_gastos: Number(otrosGastos) || 0,
      modo_entrega: canalCobro,
      observacion: observaciones,
      moneda_pago: monedaPago,
      tipo_cambio: Number(tipoCambio) || 0.00,
      id_cuenta_cliente:
        canalCobro === 'CUENTA_BANCARIA' &&
        Number.isInteger(Number(idCuentaCliente)) &&
        Number(idCuentaCliente) > 0
          ? Number(idCuentaCliente)
          : null,
      id_billetera_digital:
        canalCobro === 'BILLETERA_DIGITAL' &&
        Number.isInteger(Number(idBilleteraDigital)) &&
        Number(idBilleteraDigital) > 0
          ? Number(idBilleteraDigital)
          : null,
    }

    let fraccionesPayload = [];
    if (usaFracciones) {
        fraccionesPayload = fracciones.map((f, i) => ({
            numero_parte: i + 1,
            monto: Number(f.monto)
        }));
    }

    try {
      const respuesta = await remesasService.guardarRemesa(token, payload, fraccionesPayload)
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
      setOtrosGastos('')
      setMonedaPago('PEN')
      setTipoCambio('')
      setObservaciones('')

      if (onGuardadoExitoso) {
        onGuardadoExitoso(idRemesa, codigoRemesa)
      }

      setRemitente(null)
      setBeneficiario(null)
      setIdCuentaCliente(null)
      setIdBilleteraDigital(null)
      setCanalCobro('EFECTIVO')
      setMetodoCobroConfirmado(false)
      setSucursalDestino('')
      setModalResumenVisible(false)
      setModalFraccionamientoVisible(false)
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
    let billeteraObj = null;
    if (canalCobro === 'BILLETERA_DIGITAL' && idBilleteraDigital && beneficiario.billeteras) {
      billeteraObj = beneficiario.billeteras.find(x => String(x.id_billetera_digital) === String(idBilleteraDigital))
      if (billeteraObj) billeteraTxt = `Billetera Digital: ${billeteraObj.nombre_billetera} - ${billeteraObj.numero_telefono}`
    }
    
    let efectivoTxt = null;
    if (canalCobro === 'EFECTIVO' && metodoCobroConfirmado) {
      efectivoTxt = `Cobro en Efectivo (Ventanilla)`
    }

    return (
      <CardGenerico className="border-success bg-light mb-3 mt-2">
        <CCardBody className="p-2 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <span className="small text-muted mb-1 d-block">Beneficiario seleccionado:</span>
              <span className="fw-bold fs-6 text-body">{beneficiario.razon_social || `${beneficiario.nombres} ${beneficiario.apellidos}`}</span>
              <span className="small text-muted mb-1 d-block">{beneficiario.tipo_documento}: {beneficiario.numero_documento}</span>
              {cuentaTxt && <span className="small fw-bold text-body d-block">{cuentaTxt}</span>}
              {billeteraTxt && (
                <div className="d-flex align-items-center gap-2 mt-1">
                  <LogoBilletera
                    src={billeteraObj?.logo_url}
                    nombre={billeteraObj?.nombre_billetera}
                    size={24}
                  />
                  <span className="small fw-bold text-body">{billeteraTxt}</span>
                </div>
              )}
              {efectivoTxt && <span className="small fw-bold text-body d-block">{efectivoTxt}</span>}
            </div>
            <div className="d-flex flex-column gap-1">
              {metodoCobroConfirmado && (
                <CButton color="warning" variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setMetodoCobroConfirmado(false) }}>
                  Cambiar
                </CButton>
              )}
              <CButton color="danger" variant="outline" size="sm" onClick={(e) => {
                e.stopPropagation()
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
        </CCardBody>
      </CardGenerico>
    )
  }

  const renderRemitenteConfirmado = () => {
    if (!remitente) return null;
    return (
      <CardGenerico className="border-success bg-light mb-3 mt-2">
        <CCardBody className="p-2 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <span className="small text-muted mb-1 d-block">Remitente seleccionado:</span>
              <span className="fw-bold fs-6 text-body">{remitente.razon_social || `${remitente.nombres} ${remitente.apellidos}`}</span>
              <span className="small text-muted mb-1 d-block">{remitente.tipo_documento}: {remitente.numero_documento}</span>
            </div>
            <CButton color="danger" variant="outline" size="sm" onClick={(e) => {
              e.stopPropagation()
              setRemitente(null)
              setActiveAccordionKeys(prev => Array.from(new Set([...prev, 2])))
            }}>Quitar</CButton>
          </div>
        </CCardBody>
      </CardGenerico>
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
        <CAlert color={mensajeAlerta.tipo} dismissible onClose={() => setMensajeAlerta(null)}>
          {mensajeAlerta.texto}
        </CAlert>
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
              <div className="mt-3 p-2 rounded border" style={{ backgroundColor: 'var(--cui-secondary-bg)' }}>
                <h6 className="small fw-bold">Seleccione un método de cobro:</h6>
                {(!beneficiario.cuentas || beneficiario.cuentas.length === 0) && (!beneficiario.billeteras || beneficiario.billeteras.length === 0) ? (
                  <CAlert color="info" className="mb-2 small text-center p-2">
                    El cliente no tiene cuentas ni billeteras registradas. Seleccione "Cobro en Efectivo" o agregue una cuenta.
                  </CAlert>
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
                      className="d-flex align-items-center gap-2 py-2"
                      onClick={() => {
                        setIdBilleteraDigital(billetera.id_billetera_digital);
                        setIdCuentaCliente(null);
                        setCanalCobro('BILLETERA_DIGITAL');
                        setMetodoCobroConfirmado(true);
                        setActiveAccordionKeys(prev => Array.from(new Set([...prev.filter(k => k !== 1), 2])));
                      }}
                    >
                      <LogoBilletera
                        src={billetera.logo_url}
                        nombre={billetera.nombre_billetera}
                        size={28}
                      />
                      <div>
                        <strong>Billetera Digital:</strong>{' '}
                        <span className="fw-semibold text-primary">{billetera.nombre_billetera}</span> - {billetera.numero_telefono}
                      </div>
                    </CListGroupItem>
                  ))}
                </CListGroup>
              </div>
            )}
          </CAccordionBody>
        </CAccordionItem>

        <CAccordionItem itemKey={2}>
          <CAccordionHeader>
            <div className="d-flex justify-content-between align-items-center w-100 me-3">
              <span>Buscar Remitente</span>
            </div>
          </CAccordionHeader>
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


      <h6 className="text-medium-emphasis mb-1 mt-2">2. Detalles del Giro</h6>
      
      <CRow className="mb-2">
        <CCol xs={12}>
          <div className="mb-1">
            <span className="small fw-bold">Sucursal de Destino</span>
          </div>
          <SelectGenerico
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
            <CardGenerico className="mt-2 bg-light border-info" style={{ borderLeft: '4px solid #39f' }}>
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
            </CardGenerico>
          )}
        </CCol>
      </CRow>

      <CRow className="mb-2 align-items-end">
        <CCol xs={4}>
          <CFormInput
            type="text"
            className="fs-5 fw-bold text-primary"
            label={
              <div className="d-flex justify-content-between align-items-center">
                <span className="small fw-bold">Monto a Enviar</span>
                {(() => {
                  const maxEnvio = Number(politicasEmpresa?.max_monto_envio_remesa) || 0
                  const montoNum = Number(monto) || 0
                  const tcNum = Number(tipoCambio) || 1
                  const montoPen = monedaPago === 'USD' ? montoNum * tcNum : montoNum
                  if (maxEnvio > 0 && montoPen > maxEnvio) {
                    return montoAutorizadoPIN ? (
                      <span className="badge bg-success-subtle text-success border border-success-subtle py-0 px-1" style={{ fontSize: '0.68rem' }}>
                        PIN OK
                      </span>
                    ) : (
                      <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle py-0 px-1" style={{ fontSize: '0.68rem' }} title={`Excede el tope de S/ ${maxEnvio}. Requerirá PIN de supervisor.`}>
                        Excede Tope (PIN)
                      </span>
                    )
                  }
                  return null
                })()}
              </div>
            }
            placeholder="S/. 0.00"
            value={formatATM(monto)}
            onChange={handleMontoChange}
            required
          />
        </CCol>
        <CCol xs={4}>
          <span className="small fw-bold d-block mb-1">% Comisión</span>
          <SelectGenerico
            value={
              porcentajeComision === 'CUSTOM'
                ? { value: 'CUSTOM', label: 'Manual' }
                : { value: porcentajeComision, label: `${porcentajeComision}%` }
            }
            onChange={(option) => handlePorcentajeChange({ target: { value: option ? option.value : 'CUSTOM' } })}
            options={[
              { value: 'CUSTOM', label: 'Manual' },
              ...[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(p => ({ value: p, label: `${p}%` }))
            ]}
          />
        </CCol>
        <CCol xs={4}>
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold">Comisión</span>
            {comisionSugeridaMatriz !== null && (
              esComisionManual ? (
                <CButton
                  color="link"
                  size="sm"
                  className="p-0 text-decoration-none small text-warning fw-semibold"
                  style={{ fontSize: '0.7rem' }}
                  onClick={() => {
                    setComision(String(comisionSugeridaMatriz))
                    setEsComisionManual(false)
                    setPorcentajeComision('CUSTOM')
                  }}
                  title="Restablecer a la tarifa calculada por la matriz"
                >
                  Restablecer Matriz
                </CButton>
              ) : (
                <span className="badge bg-info-subtle text-info border border-info-subtle py-0 px-1" style={{ fontSize: '0.7rem' }}>
                  Matriz
                </span>
              )
            )}
          </div>
          <CFormInput
            type="text"
            className={`fs-5 fw-bold ${esComisionManual ? 'text-warning-emphasis' : 'text-success'}`}
            placeholder="S/. 0.00"
            value={formatATM(comision)}
            onChange={handleComisionChange}
            required
          />
        </CCol>
      </CRow>

      <CRow className="mb-2 align-items-end">
        <CCol xs={4}>
          <CFormInput
            type="text"
            className="fs-5 fw-bold text-danger"
            label={<span className="small fw-bold">Otros Gastos</span>}
            placeholder="S/. 0.00"
            value={formatATM(otrosGastos)}
            onChange={handleOtrosGastosChange}
          />
        </CCol>
        <CCol xs={4}>
          <span className="small fw-bold d-block mb-1">Moneda Pago</span>
          <SelectGenerico
            value={{ value: monedaPago, label: monedaPago }}
            onChange={(option) => setMonedaPago(option ? option.value : 'PEN')}
            options={[
              { value: 'PEN', label: 'PEN' },
              { value: 'USD', label: 'USD' }
            ]}
          />
        </CCol>
        <CCol xs={4}>
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold">Tipo Cambio</span>
            {monedaPago === 'USD' && (
              tcDesbloqueadoPIN ? (
                <span className="badge bg-success-subtle text-success border border-success-subtle py-0 px-1" style={{ fontSize: '0.7rem' }}>
                  <CIcon icon={cilLockUnlocked} className="me-1" size="sm" />
                  PIN OK
                </span>
              ) : (
                <CButton
                  color="link"
                  size="sm"
                  className="p-0 text-decoration-none small text-warning fw-semibold d-flex align-items-center"
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => {
                    setPinError(null)
                    setPinInput('')
                    setModalPinVisible(true)
                  }}
                  title="Solicitar PIN de supervisor para modificar la tasa oficial"
                >
                  <CIcon icon={cilLockLocked} className="me-1" size="sm" />
                  Modificar
                </CButton>
              )
            )}
          </div>
          <CFormInput
            type="text"
            className={`fs-5 fw-bold ${tcDesbloqueadoPIN ? 'text-primary bg-white' : 'text-info bg-light'}`}
            placeholder="0.0000"
            value={tipoCambio}
            onChange={handleTipoCambioChange}
            disabled={monedaPago === 'PEN' || (monedaPago === 'USD' && !tcDesbloqueadoPIN)}
          />
          {monedaPago === 'USD' && !tcEsDelDia && tcOficialVigente && (
            <div className="text-warning small mt-1 font-monospace" style={{ fontSize: '0.7rem' }}>
              <CIcon icon={cilWarning} size="sm" className="me-1" />
              Heredado ({tcOficialVigente.fecha})
            </div>
          )}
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
              <span className="fs-5">S/ {(Number(monto) + Number(comision) + (Number(otrosGastos) || 0)).toFixed(2)}</span>
            </h6>
            <div className="text-center mt-1" style={{ fontSize: '0.75rem' }}>
              (Monto: S/ {Number(monto).toFixed(2)} + Com.: S/ {Number(comision).toFixed(2)} + Otros: S/ {(Number(otrosGastos) || 0).toFixed(2)})
            </div>
            {monedaPago === 'USD' && (
              <div className="text-center fw-bold mt-1" style={{ fontSize: '0.80rem' }}>
                Se entregará en USD (T.C.: {Number(tipoCambio || 0).toFixed(4)})
              </div>
            )}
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
          <CButton color="primary" size="sm" onClick={handlePreguntarFraccionamiento} disabled={cargando}>
            {cargando ? 'Guardando...' : 'Confirmar y Guardar'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal de Fraccionamiento */}
      <CModal
        visible={modalFraccionamientoVisible}
        onClose={() => setModalFraccionamientoVisible(false)}
        size="lg"
        backdrop="static"
      >
        <CModalHeader>
          <CModalTitle>Fraccionar Remesa</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <div className="mb-3 text-center">
             <h5 className="mb-0"><strong>Total a Fraccionar:</strong> S/ {Number(monto).toFixed(2)}</h5>
          </div>
          
          {fracciones.length > 10 && (
            <AutoDismissAlert color="danger">
               Advertencia: Se han generado más de 10 partes ({fracciones.length}). El límite permitido por transacción es 10. Por favor, ajuste los montos.
            </AutoDismissAlert>
          )}

          <table className="table table-bordered table-sm text-center align-middle">
             <thead className="table-light">
                <tr>
                   <th style={{ width: '20%' }}>Parte</th>
                   <th>Monto (S/) (Max 2000)</th>
                </tr>
             </thead>
             <tbody>
                {fracciones.map((f, i) => (
                   <tr key={f.id}>
                      <td className="fw-bold">Fracción {i + 1}</td>
                      <td>
                         <CFormInput 
                           type="number" 
                           max="2000" 
                           min="0" 
                           step="0.01"
                           value={f.monto === 0 ? '' : f.monto} 
                           onChange={(e) => handleFraccionChange(i, e.target.value)} 
                           className="text-center fw-bold text-primary"
                         />
                      </td>
                   </tr>
                ))}
             </tbody>
          </table>
          <div className="d-flex justify-content-end">
            <CButton color="secondary" size="sm" onClick={initFracciones}>
              Recalcular / Reiniciar
            </CButton>
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => {
              if (Number(monto) > 2000) {
                 setMensajeAlerta({tipo: 'danger', texto: 'El monto supera S/ 2000. Debe fraccionarse obligatoriamente.'});
                 setModalFraccionamientoVisible(false);
              } else {
                 setModalFraccionamientoVisible(false);
                 confirmarGuardarRemesa(false);
              }
          }} disabled={cargando}>
            Cancelar (Guardar sin fraccionar)
          </CButton>
          <CButton 
            color="primary" 
            onClick={() => confirmarGuardarRemesa(true)} 
            disabled={cargando || fracciones.length > 10 || fracciones.some(f => f.monto > 2000 || f.monto <= 0)}
          >
            {cargando ? 'Guardando...' : 'Confirmar y Guardar Fracciones'}
          </CButton>
        </CModalFooter>
      </CModal>

      <CModal visible={modalConfirmarFraccionamientoVisible} onClose={() => setModalConfirmarFraccionamientoVisible(false)}>
        <CModalHeader>
          <CModalTitle>Confirmar Fraccionamiento</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>¿Desea fraccionar esta remesa o prefiere guardarla completa?</p>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => {
            setModalConfirmarFraccionamientoVisible(false);
            confirmarGuardarRemesa(false);
          }}>
            Guardar Completa
          </CButton>
          <CButton color="primary" onClick={() => {
            setModalConfirmarFraccionamientoVisible(false);
            initFracciones();
            setModalFraccionamientoVisible(true);
          }}>
            Sí, Fraccionar
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal para Editar Cliente y Agregar Cuentas / Billeteras */}
      <ModalCreacionRapidaClientes
        visible={modalClienteVisible}
        setVisible={setModalClienteVisible}
        clienteExistente={beneficiario}
        onGuardar={handleBeneficiarioActualizado}
      />

      {/* Modal para Autorización de Modificación de Tipo de Cambio (RN-PAR-03) */}
      <CModal visible={modalPinVisible} onClose={() => setModalPinVisible(false)} alignment="center" size="sm">
        <CModalHeader className="py-2">
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilShieldAlt} className="text-warning" />
            Autorización de Supervisor
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="py-3">
          <p className="small text-body-secondary mb-3">
            Para modificar el Tipo de Cambio oficial fijado en la pizarra, ingrese el código <strong>PIN de 6 dígitos</strong> otorgado por su supervisor:
          </p>
          {pinError && (
            <CAlert color="danger" className="py-2 small mb-3">
              {pinError}
            </CAlert>
          )}
          <CForm onSubmit={handleValidarPinTc}>
            <CFormInput
              type="text"
              maxLength={6}
              placeholder="CÓDIGO PIN (6 DÍGITOS)"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.toUpperCase())}
              className="text-center fs-4 font-monospace fw-bold tracking-widest text-primary mb-3"
              autoFocus
              required
              disabled={validandoPin}
            />
            <div className="d-flex justify-content-end gap-2">
              <CButton color="secondary" size="sm" variant="ghost" onClick={() => setModalPinVisible(false)} disabled={validandoPin}>
                Cancelar
              </CButton>
              <CButton type="submit" color="primary" size="sm" disabled={validandoPin || pinInput.trim().length !== 6}>
                {validandoPin ? 'Validando...' : 'Desbloquear T/C'}
              </CButton>
            </div>
          </CForm>
        </CModalBody>
      </CModal>

      {/* Modal para Autorización de Monto Superior a Umbral de Envío (RN-PAR-07) */}
      <CModal visible={modalPinMontoVisible} onClose={() => setModalPinMontoVisible(false)} alignment="center" size="sm">
        <CModalHeader className="py-2">
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilShieldAlt} className="text-warning" />
            Umbral de Supervisión Excedido
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="py-3">
          <p className="small text-body-secondary mb-3">
            El monto del giro supera el tope máximo permitido por la empresa (
            <strong>S/ {Number(politicasEmpresa?.max_monto_envio_remesa || 0).toFixed(2)}</strong>). Ingrese el código <strong>PIN de 6 dígitos</strong> otorgado por su supervisor:
          </p>
          {pinMontoError && (
            <CAlert color="danger" className="py-2 small mb-3">
              {pinMontoError}
            </CAlert>
          )}
          <CForm onSubmit={handleValidarPinMonto}>
            <CFormInput
              type="text"
              maxLength={6}
              placeholder="CÓDIGO PIN (6 DÍGITOS)"
              value={pinMontoInput}
              onChange={(e) => setPinMontoInput(e.target.value.toUpperCase())}
              className="text-center fs-4 font-monospace fw-bold tracking-widest text-primary mb-3"
              autoFocus
              required
              disabled={validandoPinMonto}
            />
            <div className="d-flex justify-content-end gap-2">
              <CButton color="secondary" size="sm" variant="ghost" onClick={() => setModalPinMontoVisible(false)} disabled={validandoPinMonto}>
                Cancelar
              </CButton>
              <CButton type="submit" color="primary" size="sm" disabled={validandoPinMonto || pinMontoInput.trim().length !== 6}>
                {validandoPinMonto ? 'Validando...' : 'Autorizar Giro'}
              </CButton>
            </div>
          </CForm>
        </CModalBody>
      </CModal>
    </CForm>
  )
}

export default FormularioNuevaRemesa
