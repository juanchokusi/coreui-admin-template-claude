import React, { useState } from 'react'
import { buscarCliente } from '../../../services/clientesService'
import { CInputGroup, CFormInput, CButton, CAlert, CFormSelect, CSpinner } from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { useSession } from '../../../hooks/useSession'
import { isValidDNI, isValidPhone, isValidCuenta, isPartialDNI, isPartialPhone, isPartialCuenta } from '../../../utils/validaciones'

const BuscadorCliente = ({ label, onClienteSeleccionado }) => {
  const [busqueda, setBusqueda] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [tipoBusqueda, setTipoBusqueda] = useState('DNI')

  // Extraemos el token de la sesión
  const { token } = useSession()

  const handleTipoBusquedaChange = (e) => {
    setTipoBusqueda(e.target.value)
    setBusqueda('') // Limpiamos el input al cambiar de tipo
    setMensaje(null)
    setClienteEncontrado(null)
  }

  const handleBusquedaChange = (e) => {
    const val = e.target.value
    // VALIDACIONES EN TIEMPO REAL
    if (tipoBusqueda === 'DNI' && !isPartialDNI(val)) return
    if (tipoBusqueda === 'TELEFONO' && !isPartialPhone(val)) return
    if (tipoBusqueda === 'CUENTA' && !isPartialCuenta(val)) return
    
    setBusqueda(val)
  }

  const handleBuscar = async () => {
    if (!busqueda) return // No buscar si está vacío

    // VALIDACIONES ANTES DE BUSCAR
    if (tipoBusqueda === 'DNI' && !isValidDNI(busqueda)) {
      setMensaje({ tipo: 'danger', texto: 'El DNI debe tener exactamente 8 dígitos.' })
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

    setCargando(true)
    setMensaje(null)
    setClienteEncontrado(null)

    // Llamamos a Supabase enviando también el token
    const cliente = await buscarCliente(busqueda, tipoBusqueda, token)

    if (cliente) {
      setClienteEncontrado(cliente)
      setMensaje({
        tipo: 'success',
        texto: `Cliente encontrado: ${cliente.nombres} ${cliente.apellidos}`,
      })

      // Enviamos el cliente al padre, seleccionando por defecto la primera opción si existe
      if (onClienteSeleccionado) {
        onClienteSeleccionado(cliente)
      }
    } else {
      setMensaje({ tipo: 'warning', texto: 'Cliente no encontrado.' })
    }

    setCargando(false)
  }

  return (
    <div className="mb-3">
      <label className="form-label">{label}</label>
      <CInputGroup>
        <CInputGroup>
          {/* Selector de Tipo de Búsqueda */}
          <CFormSelect
            className="flex-grow-0 w-auto"
            value={tipoBusqueda}
            onChange={handleTipoBusquedaChange}
          >
            <option value="DNI">DNI / CE</option>
            <option value="TELEFONO">Teléfono (Billetera)</option>
            <option value="CUENTA">Nro. Cuenta</option>
          </CFormSelect>

          <CFormInput
            placeholder="Escriba aquí..."
            value={busqueda}
            onChange={handleBusquedaChange}
            onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
          /><CButton type="button" color="secondary" onClick={handleBuscar} disabled={cargando}>
            {cargando ? <CSpinner size="sm" /> : 'Buscar'}
          </CButton>
        </CInputGroup>

        {/*        <CFormInput
          placeholder="Buscar por DNI, Nombre, Teléfono o Cuenta..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        /> */}
        {/* MOSTRAMOS SELECTS SOLO SI ENCONTRAMOS AL CLIENTE */}
        {clienteEncontrado && (
          <div className="mt-3">
            {/* Solo mostrar si tiene cuentas y si el tipo de búsqueda aplica */}
            {(tipoBusqueda === 'DNI' || tipoBusqueda === 'CUENTA') && clienteEncontrado.cuentas && clienteEncontrado.cuentas.length > 0 && (
              <div className="mb-2">
                <CFormSelect size="sm">
                  <option>Seleccione una cuenta (Opcional)</option>
                  {clienteEncontrado.cuentas.map((cuenta) => (
                    <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                      {cuenta.abreviatura_banco} - {cuenta.numero_cuenta}
                    </option>
                  ))}
                </CFormSelect>
              </div>
            )}

            {/* Solo mostrar si tiene billeteras y si el tipo de búsqueda aplica */}
            {(tipoBusqueda === 'DNI' || tipoBusqueda === 'TELEFONO') && clienteEncontrado.billeteras && clienteEncontrado.billeteras.length > 0 && (
              <div className="mb-2">
                <CFormSelect size="sm">
                  <option>Seleccione una billetera (Opcional)</option>
                  {clienteEncontrado.billeteras.map((billetera) => (
                    <option key={billetera.id_billetera} value={billetera.id_billetera}>
                      {billetera.abreviatura_banco} - {billetera.numero_telefono}
                    </option>
                  ))}
                </CFormSelect>
              </div>
            )}
          </div>
        )}

        {/*         <CButton type="button" color="secondary" onClick={handleBuscar} disabled={cargando}>
          {cargando ? <CSpinner size="sm" /> : 'Buscar'}
        </CButton> */}
      </CInputGroup>

      {/* Si hay un mensaje, lo mostramos debajo del input */}
      {mensaje && (
        <div className="mt-2">
          {mensaje.tipo === 'success' ? (
            <CAlert color="success" className="p-2 mb-0">
              {mensaje.texto}
            </CAlert>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <CAlert color="warning" className="p-2 mb-0 flex-grow-1">
                {mensaje.texto}
              </CAlert>
              <CButton color="primary" size="sm" onClick={() => setModalVisible(true)}>
                + Crear Nuevo
              </CButton>
            </div>
          )}
        </div>
      )}
      {/* El modal que aparece cuando se hace clic en "Crear Nuevo" */}
      <ModalCreacionRapidaClientes
        visible={modalVisible}
        setVisible={setModalVisible}
        onGuardar={(nuevoCliente) => {
          // Cuando el modal guarde al cliente, lo seleccionamos aquí
          setMensaje({ tipo: 'success', texto: `Cliente creado: ${nuevoCliente.nombre}` })
          if (onClienteSeleccionado) onClienteSeleccionado(nuevoCliente)
        }}
      />
    </div>
  )
}

export default BuscadorCliente
