import React, { useState } from 'react'
// Agrega CAlert a la lista de importaciones de @coreui/react
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CForm,
  CFormInput,
  CRow,
  CCol,
  CAlert,
} from '@coreui/react'

// Importa las utilidades (ajusta la ruta según la ubicación de tu componente)
import {
  isPartialDNI,
  isPartialPhone,
  isPartialNameOrLastName,
  isPartialCuenta,
  isValidDNI,
  isValidPhone,
  isValidNameOrLastName,
  isValidCuenta,
} from '../../../utils/validaciones'

const ModalCreacionRapidaCliente = ({ visible, setVisible, onGuardar }) => {
  // Estados para cada campo del formulario
  const [dni, setDni] = useState('')
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [telefono, setTelefono] = useState('')
  const [nroCuenta, setNroCuenta] = useState('')
  const [errorMensaje, setErrorMensaje] = useState('')

  const handleGuardar = () => {
    // 1. Limpiamos cualquier error previo
    setErrorMensaje('')
    // 2. Validamos campos obligatorios
    if (!isValidDNI(dni)) {
      setErrorMensaje('El DNI debe tener exactamente 8 dígitos.')
      return
    }
    if (!isValidNameOrLastName(nombres) || nombres.trim() === '') {
      setErrorMensaje('Los nombres son obligatorios y no deben contener caracteres inválidos.')
      return
    }
    if (!isValidNameOrLastName(apellidos) || apellidos.trim() === '') {
      setErrorMensaje('Los apellidos son obligatorios y no deben contener caracteres inválidos.')
      return
    }
    // 3. Validamos campos opcionales solo si el usuario escribió algo
    if (telefono && !isValidPhone(telefono)) {
      setErrorMensaje('El teléfono debe tener entre 9 y 12 dígitos numéricos.')
      return
    }
    if (nroCuenta && !isValidCuenta(nroCuenta)) {
      setErrorMensaje('El número de cuenta tiene un formato inválido.')
      return
    }

    // Aquí empaquetamos los datos y los enviamos al padre
    const nuevoCliente = {
      dni,
      nombres,
      apellidos,
      telefono,
      nroCuenta,
    }

    // Si el padre nos pasó la función, la ejecutamos
    if (onGuardar) {
      onGuardar(nuevoCliente)
    }

    // Limpiamos el formulario y cerramos el modal
    setDni('')
    setNombres('')
    setApellidos('')
    setTelefono('')
    setNroCuenta('')
    setVisible(false)
  }

  return (
    <CModal visible={visible} onClose={() => setVisible(false)} alignment="center">
      <CModalHeader>
        <CModalTitle>Creación Rápida de Cliente</CModalTitle>
      </CModalHeader>
      <CModalBody>
        <CForm>
          {/* Mostrar alerta si hay errorMensaje */}
          {errorMensaje && (
            <CAlert color="danger" dismissible onClose={() => setErrorMensaje('')}>
              {errorMensaje}
            </CAlert>
          )}
          <CRow className="mb-3">
            <CCol xs={12} md={6}>
              <CFormInput
                label="DNI"
                value={dni}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialDNI(val)) setDni(val)
                }}
              />
            </CCol>
            <CCol xs={12} md={6}>
              <CFormInput
                label="Teléfono"
                value={telefono}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialPhone(val)) setTelefono(val)
                }}
              />
            </CCol>
          </CRow>
          <CRow className="mb-3">
            <CCol xs={12}>
              <CFormInput
                label="Nombres"
                value={nombres}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialNameOrLastName(val)) setNombres(val)
                }}
              />
            </CCol>
          </CRow>
          <CRow className="mb-3">
            <CCol xs={12}>
              <CFormInput
                label="Apellidos"
                value={apellidos}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialNameOrLastName(val)) setApellidos(val)
                }}
              />
            </CCol>
          </CRow>
          <CRow>
            <CCol xs={12}>
              <CFormInput
                label="Nro de Cuenta (Opcional)"
                value={nroCuenta}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialCuenta(val)) setNroCuenta(val)
                }}
              />
            </CCol>
          </CRow>
        </CForm>
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" onClick={() => setVisible(false)}>
          Cancelar
        </CButton>
        <CButton color="primary" onClick={handleGuardar}>
          Guardar Cliente
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ModalCreacionRapidaCliente
