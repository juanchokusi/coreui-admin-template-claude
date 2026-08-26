import React, { useState } from 'react'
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
} from '@coreui/react'

const ModalCreacionRapidaCliente = ({ visible, setVisible, onGuardar }) => {
  // Estados para cada campo del formulario
  const [dni, setDni] = useState('')
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [telefono, setTelefono] = useState('')
  const [nroCuenta, setNroCuenta] = useState('')

  const handleGuardar = () => {
    // Aquí empaquetamos los datos y los enviamos al padre
    const nuevoCliente = {
      dni,
      nombre: `${nombres} ${apellidos}`,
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
          <CRow className="mb-3">
            <CCol xs={12} md={6}>
              <CFormInput label="DNI" value={dni} onChange={(e) => setDni(e.target.value)} />
            </CCol>
            <CCol xs={12} md={6}>
              <CFormInput
                label="Teléfono"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </CCol>
          </CRow>
          <CRow className="mb-3">
            <CCol xs={12}>
              <CFormInput
                label="Nombres"
                value={nombres}
                onChange={(e) => setNombres(e.target.value)}
              />
            </CCol>
          </CRow>
          <CRow className="mb-3">
            <CCol xs={12}>
              <CFormInput
                label="Apellidos"
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
              />
            </CCol>
          </CRow>
          <CRow>
            <CCol xs={12}>
              <CFormInput
                label="Nro de Cuenta (Opcional)"
                value={nroCuenta}
                onChange={(e) => setNroCuenta(e.target.value)}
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
