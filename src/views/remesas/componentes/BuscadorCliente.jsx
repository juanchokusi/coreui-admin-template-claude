import React, { useState } from 'react'
import { CInputGroup, CFormInput, CButton, CAlert } from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'

const BuscadorCliente = ({ label, onClienteSeleccionado }) => {
  const [busqueda, setBusqueda] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)

  const handleBuscar = () => {
    // Aquí simularemos una búsqueda. Si escriben "11111111", encuentra a Juan.
    // Si escriben otra cosa, mostramos un botón para crearlo.
    if (busqueda === '11111111') {
      setMensaje({ tipo: 'success', texto: 'Cliente encontrado: Juan Pérez García' })
      // Avisamos al componente padre que encontramos al cliente
      if (onClienteSeleccionado)
        onClienteSeleccionado({ dni: '11111111', nombre: 'Juan Pérez García' })
    } else if (busqueda.length > 0) {
      setMensaje({ tipo: 'warning', texto: 'Cliente no encontrado.' })
    }
  }

  return (
    <div className="mb-3">
      <label className="form-label">{label}</label>
      <CInputGroup>
        <CFormInput
          placeholder="Buscar por DNI o Nombre..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <CButton type="button" color="secondary" onClick={handleBuscar}>
          Buscar
        </CButton>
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
