import React, { useState } from 'react'
import { buscarClientesPorNombreYApellido } from '../../../services/clientesService'
import {
  CInputGroup,
  CFormInput,
  CButton,
  CAlert,
  CFormSelect,
  CSpinner,
  CFormLabel,
  CListGroup,
  CListGroupItem,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
} from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { useSession } from '../../../hooks/useSession'
import {
  isValidNameOrLastName,
  isPartialNameOrLastName,
} from '../../../utils/validaciones'

const BuscadorNombresApellidos = ({ label, onClienteSeleccionado, onCuentaSeleccionada, onBilleteraSeleccionada }) => {
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [modalEsperaVisible, setModalEsperaVisible] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [resultados, setResultados] = useState([])
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [clienteResaltado, setClienteResaltado] = useState(null)

  const { token } = useSession()

  const handleNombresChange = (e) => {
    const val = e.target.value
    if (!isPartialNameOrLastName(val)) return
    setNombres(val)
  }

  const handleApellidosChange = (e) => {
    const val = e.target.value
    if (!isPartialNameOrLastName(val)) return
    setApellidos(val)
  }

  const resetResultados = () => {
    setResultados([])
    setClienteEncontrado(null)
    setClienteResaltado(null)
    setMensaje(null)
  }

  const handleBuscar = async () => {
    if (!nombres || !apellidos) {
      setMensaje({ tipo: 'warning', texto: 'Debes ingresar tanto nombres como apellidos.' })
      return
    }

    if (!isValidNameOrLastName(nombres) || !isValidNameOrLastName(apellidos)) {
      setMensaje({ tipo: 'danger', texto: 'Los nombres y apellidos deben contener solo letras y espacios.' })
      return
    }

    setCargando(true)
    setModalEsperaVisible(true) // Mostrar modal de advertencia de espera
    resetResultados()

    const clientes = await buscarClientesPorNombreYApellido(nombres, apellidos, token)

    if (clientes && clientes.length > 0) {
      const limitados = clientes.slice(0, 100)
      setResultados(limitados)
      setMensaje({
        tipo: 'success',
        texto: `Se encontraron ${clientes.length > 100 ? '+100' : clientes.length} coincidencia(s). Haga doble click para seleccionar uno de la lista.`,
      })
    } else {
      setMensaje({ tipo: 'warning', texto: 'No se encontraron clientes con esos nombres y apellidos.' })
    }

    setCargando(false)
    setModalEsperaVisible(false) // Ocultar modal cuando termina
  }

  const handleSeleccionarCliente = (cliente) => {
    setClienteEncontrado(cliente)
    setResultados([]) // Limpiamos la lista una vez seleccionado
    setMensaje(null) // Quitamos el mensaje porque lo mostramos destacado arriba

    if (onClienteSeleccionado) {
      onClienteSeleccionado(cliente)
    }
  }

  return (
    <div className="mb-1">
      <span className="small d-block fw-semibold mb-1">{label || 'Buscar por Nombres y Apellidos'}</span>
      
      {!clienteEncontrado ? (
        <CInputGroup size="sm" className="mb-1">
          <CFormInput
            placeholder="Nombres"
            value={nombres}
            onChange={handleNombresChange}
            onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
          />
          <CFormInput
            placeholder="Apellidos"
            value={apellidos}
            onChange={handleApellidosChange}
            onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
          />
          <CButton type="button" color="secondary" size="sm" onClick={handleBuscar} disabled={cargando}>
            {cargando ? <CSpinner size="sm" /> : 'Buscar'}
          </CButton>
        </CInputGroup>
      ) : (
        <div className="d-flex align-items-stretch mb-1 gap-2">
           <div className="form-control bg-light flex-grow-1 d-flex flex-column py-2 border-success">
             <span className="fw-bold fs-6 text-dark m-0 lh-1">{clienteEncontrado.nombres} {clienteEncontrado.apellidos}</span>
             <span className="small text-muted mt-1 lh-1">{clienteEncontrado.tipo_documento}: {clienteEncontrado.numero_documento}</span>
           </div>
           <CButton type="button" color="danger" variant="outline" onClick={resetResultados}>
            Cambiar
          </CButton>
        </div>
      )}

      {/* Lista de resultados */}
      {!clienteEncontrado && resultados.length > 0 && (
        <CListGroup className="mb-1" style={{ maxHeight: '500px', overflowY: 'auto' }}>
          {resultados.map((cliente) => (
            <CListGroupItem 
              key={cliente.id_cliente} 
              component="button"
              active={clienteResaltado?.id_cliente === cliente.id_cliente}
              className="d-flex justify-content-between align-items-center"
              onClick={() => setClienteResaltado(cliente)}
              onDoubleClick={() => handleSeleccionarCliente(cliente)}
            >
              <div>
                <strong>{cliente.nombres} {cliente.apellidos}</strong>
                <div className={`small ${clienteResaltado?.id_cliente === cliente.id_cliente ? 'text-white' : 'text-muted'}`}>{cliente.tipo_documento}: {cliente.numero_documento}</div>
              </div>
            </CListGroupItem>
          ))}
        </CListGroup>
      )}

      {/* MOSTRAMOS SELECTS SOLO SI ENCONTRAMOS AL CLIENTE */}
      {clienteEncontrado && (
        <div className="mt-1 w-100">
          {/* Cuentas */}
          {clienteEncontrado.cuentas && clienteEncontrado.cuentas.length > 0 && (
            <div className="mb-1">
              <CFormSelect size="sm" onChange={(e) => onCuentaSeleccionada && onCuentaSeleccionada(e.target.value)}>
                <option value="">Seleccione una cuenta (Opcional)</option>
                {clienteEncontrado.cuentas.map((cuenta) => (
                  <option key={cuenta.id_cuenta} value={cuenta.id_cuenta}>
                    {cuenta.abreviatura_banco} - {cuenta.numero_cuenta}
                  </option>
                ))}
              </CFormSelect>
            </div>
          )}

          {/* Billeteras */}
          {clienteEncontrado.billeteras && clienteEncontrado.billeteras.length > 0 && (
            <div className="mb-1 mt-1">
              <CFormSelect size="sm" onChange={(e) => onBilleteraSeleccionada && onBilleteraSeleccionada(e.target.value)}>
                <option value="">Seleccione una billetera (Opcional)</option>
                {clienteEncontrado.billeteras.map((billetera) => (
                  <option key={billetera.id_billetera_digital} value={billetera.id_billetera_digital}>
                    {billetera.nombre_billetera} - {billetera.numero_telefono}
                  </option>
                ))}
              </CFormSelect>
            </div>
          )}
          <div className="mt-1 text-end">
            <CButton color="info" size="sm" variant="outline" onClick={() => setModalVisible(true)}>
              + Agregar Cuenta/Billetera
            </CButton>
          </div>
        </div>
      )}

      {/* Mensajes */}
      {mensaje && (
        <div className="mt-1">
          {mensaje.tipo === 'success' ? (
            <CAlert color="success" className="p-1 px-2 mb-0 small">
              {mensaje.texto}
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

      {/* Modal */}
      <ModalCreacionRapidaClientes
        visible={modalVisible}
        setVisible={setModalVisible}
        clienteExistente={clienteEncontrado}
        onGuardar={(nuevoCliente) => {
          handleSeleccionarCliente(nuevoCliente)
        }}
      />

      {/* Modal de Espera */}
      <CModal visible={modalEsperaVisible} backdrop="static" alignment="center">
        <CModalHeader closeButton={false}>
          <CModalTitle>Buscando Coincidencias</CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center py-4">
          <CSpinner color="primary" className="mb-3" />
          <p className="mb-0">
            La búsqueda aproximada por nombres puede demorar unos momentos. <br/>
            Por favor, espere...
          </p>
        </CModalBody>
      </CModal>
    </div>
  )
}

export default BuscadorNombresApellidos
