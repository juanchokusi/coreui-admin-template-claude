import React, { useState } from 'react'
import { buscarCliente, buscarClientesPorNombreYApellido, buscarClienteCompleto } from '../../../services/clientesService'
import {
  CInputGroup,
  CFormInput,
  CButton,
  CAlert,
  CFormSelect,
  CSpinner,
  CFormLabel,
} from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { useSession } from '../../../hooks/useSession'
import {
  isValidDocumento,
  isValidSearchName,
  isValidPhone,
  isValidCuenta,
  isPartialDocumento,
  isPartialSearchName,
  isPartialPhone,
  isPartialCuenta,
  toUpperCaseText,
} from '../../../utils/validaciones'

const BuscadorCliente = ({
  label,
  onClienteSeleccionado,
  onCuentaSeleccionada,
  onBilleteraSeleccionada,
  onResultadosObtenidos,
  modoCompleto = false,
}) => {
  const [busqueda, setBusqueda] = useState('')
  const [busquedaNombres, setBusquedaNombres] = useState('')
  const [busquedaApellidos, setBusquedaApellidos] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [tipoBusqueda, setTipoBusqueda] = useState('DOCUMENTO')

  const [cuentaSeleccionadaId, setCuentaSeleccionadaId] = useState('')
  const [billeteraSeleccionadaId, setBilleteraSeleccionadaId] = useState('')

  // Extraemos el token de la sesión
  const { token } = useSession()

  const tipoDocumentoTexto = (tipo) => {
    if (tipo === 'DOCUMENTO') return 'Documento'
    if (tipo === 'DOCUMENTO') return 'Documento'
    if (tipo === 'NOMBRES_APELLIDOS') return 'Nombres y Apellidos'
    if (tipo === 'TELEFONO') return 'Teléfono'
    if (tipo === 'CUENTA') return 'Cuenta'
    return tipo
  }

  const handleTipoBusquedaChange = (e) => {
    setTipoBusqueda(e.target.value)
    setBusqueda('') // Limpiamos el input al cambiar de tipo
    setBusquedaNombres('')
    setBusquedaApellidos('')
    setMensaje(null)
    setClienteEncontrado(null)
    setCuentaSeleccionadaId('')
    setBilleteraSeleccionadaId('')
  }

  const handleBusquedaChange = (e) => {
    let val = e.target.value
    // VALIDACIONES EN TIEMPO REAL
    if (tipoBusqueda === 'DOCUMENTO') {
      if (!isPartialDocumento(val)) return
      val = toUpperCaseText(val)
    } else {
      if (tipoBusqueda === 'TELEFONO' && !isPartialPhone(val)) return
      if (tipoBusqueda === 'CUENTA' && !isPartialCuenta(val)) return
    }

    setBusqueda(val)
  }

  const handleBusquedaNombresChange = (e) => {
    const val = e.target.value
    if (!isPartialSearchName(val)) return
    setBusquedaNombres(toUpperCaseText(val))
  }

  const handleBusquedaApellidosChange = (e) => {
    const val = e.target.value
    if (!isPartialSearchName(val)) return
    setBusquedaApellidos(toUpperCaseText(val))
  }

  const handleBuscar = async () => {
    if (tipoBusqueda === 'NOMBRES_APELLIDOS') {
      if (!busquedaNombres && !busquedaApellidos) return // Nada que buscar
      if ((busquedaNombres && !isValidSearchName(busquedaNombres)) || (busquedaApellidos && !isValidSearchName(busquedaApellidos))) {
        setMensaje({ tipo: 'danger', texto: 'Si llena un campo, debe tener al menos 2 caracteres.' })
        return
      }
    } else {
      if (!busqueda) return // No buscar si está vacío
      // VALIDACIONES ANTES DE BUSCAR
      if (tipoBusqueda === 'DOCUMENTO' && !isValidDocumento(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El documento debe tener entre 8 y 15 caracteres.' })
        return
      }
      if (tipoBusqueda === 'TELEFONO' && !isValidPhone(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El teléfono debe tener entre 9 y 12 dígitos.' })
        return
      }
      if (tipoBusqueda === 'CUENTA' && !isValidCuenta(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El número de cuenta contiene caracteres inválidos.' })
        return
      }
    }

    setCargando(true)
    setMensaje(null)
    setClienteEncontrado(null)
    setCuentaSeleccionadaId('')
    setBilleteraSeleccionadaId('')

    // Llamamos a Supabase enviando también el token
    let resultado = null
    if (modoCompleto) {
      resultado = await buscarClienteCompleto(busqueda, tipoBusqueda, busquedaNombres, busquedaApellidos, token)
    } else {
      if (tipoBusqueda === 'NOMBRES_APELLIDOS') {
        resultado = await buscarClientesPorNombreYApellido(busquedaNombres, busquedaApellidos, token)
      } else {
        resultado = await buscarCliente(busqueda, tipoBusqueda, token)
      }
    }

    if (resultado && (!Array.isArray(resultado) || resultado.length > 0)) {
      const esArreglo = Array.isArray(resultado)
      const primerCliente = esArreglo ? resultado[0] : resultado
      
      // Si la función onResultadosObtenidos existe, pasamos todos los resultados
      if (onResultadosObtenidos) {
        onResultadosObtenidos(esArreglo ? resultado : [resultado])
        setMensaje({
          tipo: 'success',
          texto: `Se encontraron ${esArreglo ? resultado.length : 1} clientes.`,
        })
      } else {
        // Modo Remesas (Seleccionar uno)
        setClienteEncontrado(primerCliente)
        setMensaje({
          tipo: 'success',
          texto: 'Cliente encontrado',
          nombre: primerCliente.razon_social || `${primerCliente.nombres} ${primerCliente.apellidos}`,
          documento: primerCliente.numero_documento
        })

        if (onClienteSeleccionado) {
          onClienteSeleccionado(primerCliente)
        }
      }
    } else {
      setMensaje({ tipo: 'warning', texto: 'Cliente no encontrado.' })
      if (onResultadosObtenidos) onResultadosObtenidos([]) // Limpiar tabla si es que se usaba
    }

    setCargando(false)
  }

  const handleCuentaChange = (e) => {
    const id = e.target.value
    setCuentaSeleccionadaId(id)
    if (id) {
      setBilleteraSeleccionadaId('') // exclusión mutua
      if (onBilleteraSeleccionada) onBilleteraSeleccionada(null)
    }
    if (onCuentaSeleccionada) onCuentaSeleccionada(id || null)
  }

  const handleBilleteraChange = (e) => {
    const id = e.target.value
    setBilleteraSeleccionadaId(id)
    if (id) {
      setCuentaSeleccionadaId('') // exclusión mutua
      if (onCuentaSeleccionada) onCuentaSeleccionada(null)
    }
    if (onBilleteraSeleccionada) onBilleteraSeleccionada(id || null)
  }

  const getCuentaDetalle = () => {
    if (!cuentaSeleccionadaId || !clienteEncontrado?.cuentas) return null
    const c = clienteEncontrado.cuentas.find(x => x.id_cuenta === cuentaSeleccionadaId)
    return c ? `Cuenta: ${c.abreviatura_banco} - ${c.numero_cuenta}` : null
  }

  const getBilleteraDetalle = () => {
    if (!billeteraSeleccionadaId || !clienteEncontrado?.billeteras) return null
    const b = clienteEncontrado.billeteras.find(x => x.id_billetera_digital === billeteraSeleccionadaId)
    return b ? `Billetera: ${b.nombre_billetera} - ${b.numero_telefono}` : null
  }

  return (
    <div className="mb-1">
      <span className="small d-block fw-semibold mb-1">{label}</span>
      <CInputGroup size="sm">
        <CInputGroup size="sm">
          {/* Selector de Tipo de Búsqueda */}
          <CFormSelect
            className="flex-grow-0 w-auto"
            value={tipoBusqueda}
            onChange={handleTipoBusquedaChange}
          >
            <option value="DOCUMENTO">Documento (DNI/CE/RUC)</option>
            <option value="NOMBRES_APELLIDOS">Nombres y Apellidos</option>
            <option value="TELEFONO">Teléfono (Billetera)</option>
            <option value="CUENTA">Nro. Cuenta</option>
          </CFormSelect>

          {tipoBusqueda === 'NOMBRES_APELLIDOS' ? (
            <>
              <CFormInput
                placeholder="Nombres..."
                value={busquedaNombres}
                onChange={handleBusquedaNombresChange}
                onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
              />
              <CFormInput
                placeholder="Apellidos..."
                value={busquedaApellidos}
                onChange={handleBusquedaApellidosChange}
                onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
              />
            </>
          ) : (
            <CFormInput
              placeholder="Escriba aquí..."
              value={busqueda}
              onChange={handleBusquedaChange}
              onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
            />
          )}
          <CButton type="button" color="secondary" size="sm" onClick={handleBuscar} disabled={cargando}>
            {cargando ? <CSpinner size="sm" /> : 'Buscar'}
          </CButton>
        </CInputGroup>

        {/* MOSTRAMOS SELECTS SOLO SI ENCONTRAMOS AL CLIENTE */}
        {clienteEncontrado && (
          <div className="mt-1 w-100">
            {/* Solo mostrar si tiene cuentas y si el tipo de búsqueda aplica */}
            {onCuentaSeleccionada && (tipoBusqueda === 'DOCUMENTO' || tipoBusqueda === 'CUENTA') &&
              clienteEncontrado.cuentas &&
              clienteEncontrado.cuentas.length > 0 && (
                <div className="mb-1 mt-1">
                  <CFormSelect
                    size="sm"
                    value={cuentaSeleccionadaId}
                    onChange={handleCuentaChange}
                  >
                    <option value="">Seleccione una cuenta (Opcional)</option>
                    {clienteEncontrado.cuentas.map((cuenta) => (
                      <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                        {cuenta.abreviatura_banco} - {cuenta.numero_cuenta}
                      </option>
                    ))}
                  </CFormSelect>
                </div>
              )}

            {/* Solo mostrar si tiene billeteras y si el tipo de búsqueda aplica */}
            {onBilleteraSeleccionada && (tipoBusqueda === 'DOCUMENTO' || tipoBusqueda === 'TELEFONO') &&
              clienteEncontrado.billeteras &&
              clienteEncontrado.billeteras.length > 0 && (
                <div className="mb-1 mt-1">
                  <CFormSelect
                    size="sm"
                    value={billeteraSeleccionadaId}
                    onChange={handleBilleteraChange}
                  >
                    <option value="">Seleccione una billetera (Opcional)</option>
                    {clienteEncontrado.billeteras.map((billetera) => (
                      <option key={billetera.id_billetera_digital} value={billetera.id_billetera_digital}>
                        {billetera.nombre_billetera} - {billetera.numero_telefono}
                      </option>
                    ))}
                  </CFormSelect>
                </div>
              )}
            {(onCuentaSeleccionada || onBilleteraSeleccionada) && (
              <div className="mt-1 text-end">
                <CButton
                  color="info"
                  size="sm"
                  variant="outline"
                  onClick={() => setModalVisible(true)}
                >
                  + Agregar Cuenta/Billetera
                </CButton>
              </div>
            )}
          </div>
        )}
      </CInputGroup>

      {/* Si hay un mensaje, lo mostramos debajo del input */}
      {mensaje && (
        <div className="mt-1">
          {mensaje.tipo === 'success' ? (
            <CAlert color="success" className="p-2 mb-0 d-flex flex-column">
              <span className="small text-muted mb-1">Cliente seleccionado:</span>
              <span className="fw-bold fs-6 text-dark">{mensaje.nombre}</span>
              <span className="small text-muted mb-1">{tipoDocumentoTexto(tipoBusqueda)}: {mensaje.documento}</span>
              {getCuentaDetalle() && (
                <span className="small fw-bold text-primary">{getCuentaDetalle()}</span>
              )}
              {getBilleteraDetalle() && (
                <span className="small fw-bold text-primary">{getBilleteraDetalle()}</span>
              )}
            </CAlert>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <CAlert color="warning" className="p-1 px-2 mb-0 flex-grow-1 small">
                {mensaje.texto}
              </CAlert>
              <CButton color="primary" size="sm" onClick={() => setModalVisible(true)}>
                + Crear Nuevo
              </CButton>
            </div>
          )}
        </div>
      )}
      {/* El modal que aparece cuando se hace clic en "Crear Nuevo" o "Agregar Cuenta/Billetera" */}
      <ModalCreacionRapidaClientes
        visible={modalVisible}
        setVisible={setModalVisible}
        clienteExistente={clienteEncontrado}
        onGuardar={(nuevoCliente) => {
          // 1. Seteamos al cliente como "encontrado" para que aparezcan los Selects de cuentas/billeteras
          setClienteEncontrado(nuevoCliente)

          // 2. Actualizamos los inputs de búsqueda visualmente
          setBusqueda(nuevoCliente.numero_documento)
          setTipoBusqueda(nuevoCliente.tipo_documento === 'RUC' ? 'DNI' : 'DNI') // Mantenemos DNI/CE como genérico

          // 3. Mostramos el mensaje de éxito
          const nombreAMostrar =
            nuevoCliente.razon_social || `${nuevoCliente.nombres} ${nuevoCliente.apellidos}`
          setMensaje({ 
            tipo: 'success', 
            texto: 'Cliente creado',
            nombre: nombreAMostrar,
            documento: nuevoCliente.numero_documento 
          })

          if (onClienteSeleccionado) onClienteSeleccionado(nuevoCliente)
        }}
      />
    </div>
  )
}

export default BuscadorCliente
