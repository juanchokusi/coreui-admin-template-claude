import React, { useState } from 'react'
import { buscarCliente } from '../../../services/clientesService'
import { CInputGroup, CFormInput, CButton, CAlert, CFormSelect, CSpinner } from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'

const BuscadorCliente = ({ label, onClienteSeleccionado }) => {
  const [busqueda, setBusqueda] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [tipoBusqueda, setTipoBusqueda] = useState('DNI')

  const handleBuscar = async () => {
    if (!busqueda) return // No buscar si está vacío

    setCargando(true)
    setMensaje(null)
    setClienteEncontrado(null)

    // Llamamos a Supabase! (Fíjate en el await)
    const cliente = await buscarCliente(busqueda, tipoBusqueda)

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
            onChange={(e) => setTipoBusqueda(e.target.value)}
          >
            <option value="DNI">DNI / CE</option>
            <option value="TELEFONO">Teléfono (Billetera)</option>
            <option value="CUENTA">Nro. Cuenta</option>
          </CFormSelect>

          <CFormInput
            placeholder="Escriba aquí..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <CButton type="button" color="secondary" onClick={handleBuscar} disabled={cargando}>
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
            {/* Solo mostrar si tiene cuentas (el array no está vacío) */}
            {clienteEncontrado.cuentas && clienteEncontrado.cuentas.length > 0 && (
              <div className="mb-2">
                <CFormSelect size="sm">
                  <option>Seleccione una cuenta (Opcional)</option>
                  {clienteEncontrado.cuentas.map((cuenta) => (
                    <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                      Cuenta: {cuenta.numero_cuenta}
                    </option>
                  ))}
                </CFormSelect>
              </div>
            )}

            {/* Solo mostrar si tiene billeteras */}
            {clienteEncontrado.billeteras && clienteEncontrado.billeteras.length > 0 && (
              <div className="mb-2">
                <CFormSelect size="sm">
                  <option>Seleccione una billetera (Opcional)</option>
                  {clienteEncontrado.billeteras.map((billetera) => (
                    <option key={billetera.id_billetera} value={billetera.id_billetera}>
                      Billetera: {billetera.numero_telefono}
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
