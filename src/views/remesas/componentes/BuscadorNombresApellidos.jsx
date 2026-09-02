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
      setResultados(clientes)
      setMensaje({
        tipo: 'success',
        texto: `Se encontraron ${clientes.length} coincidencia(s). Seleccione uno de la lista.`,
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
    setMensaje({
      tipo: 'success',
      texto: `Cliente seleccionado: ${cliente.nombres} ${cliente.apellidos}`,
    })

    if (onClienteSeleccionado) {
      onClienteSeleccionado(cliente)
    }
  }

  return (
    <div className="mb-3">
      <CFormLabel>{label || 'Buscar por Nombres y Apellidos'}</CFormLabel>
      
      {!clienteEncontrado ? (
        <CInputGroup className="mb-2">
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
          <CButton type="button" color="secondary" onClick={handleBuscar} disabled={cargando}>
            {cargando ? <CSpinner size="sm" /> : 'Buscar'}
          </CButton>
        </CInputGroup>
      ) : (
        <CInputGroup className="mb-2">
           <CFormInput
            value={`${clienteEncontrado.nombres} ${clienteEncontrado.apellidos} - ${clienteEncontrado.numero_documento}`}
            disabled
          />
           <CButton type="button" color="danger" variant="outline" onClick={resetResultados}>
            Cambiar
          </CButton>
        </CInputGroup>
      )}

      {/* Lista de resultados */}
      {!clienteEncontrado && resultados.length > 0 && (
        <CListGroup className="mb-3" style={{ maxHeight: '200px', overflowY: 'auto' }}>
          {resultados.map((cliente) => (
            <CListGroupItem 
              key={cliente.id_cliente} 
              component="button"
              className="d-flex justify-content-between align-items-center"
              onClick={() => handleSeleccionarCliente(cliente)}
            >
              <div>
                <strong>{cliente.nombres} {cliente.apellidos}</strong>
                <div className="small text-muted">{cliente.tipo_documento}: {cliente.numero_documento}</div>
              </div>
              <CButton color="primary" size="sm" variant="ghost">Seleccionar</CButton>
            </CListGroupItem>
          ))}
        </CListGroup>
      )}

      {/* MOSTRAMOS SELECTS SOLO SI ENCONTRAMOS AL CLIENTE */}
      {clienteEncontrado && (
        <div className="mt-3">
          {/* Cuentas */}
          {clienteEncontrado.cuentas && clienteEncontrado.cuentas.length > 0 && (
            <div className="mb-2">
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
            <div className="mb-2">
              <CFormSelect size="sm" onChange={(e) => onBilleteraSeleccionada && onBilleteraSeleccionada(e.target.value)}>
                <option value="">Seleccione una billetera (Opcional)</option>
                {clienteEncontrado.billeteras.map((billetera) => (
                  <option key={billetera.id_billetera} value={billetera.id_billetera}>
                    {billetera.abreviatura_banco} - {billetera.numero_telefono}
                  </option>
                ))}
              </CFormSelect>
            </div>
          )}
          <div className="mt-2 text-end">
            <CButton color="info" size="sm" variant="outline" onClick={() => setModalVisible(true)}>
              + Agregar Cuenta/Billetera
            </CButton>
          </div>
        </div>
      )}

      {/* Mensajes */}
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
