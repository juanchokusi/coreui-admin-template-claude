import React, { useState } from 'react'
import {
  CForm,
  CRow,
  CCol,
  CFormInput,
  CFormSelect,
  CButton,
  CCard,
  CCardBody,
} from '@coreui/react'
import BuscadorCliente from './BuscadorCliente'

const FormularioNuevaRemesa = () => {
  // Estados para capturar los clientes seleccionados
  const [remitente, setRemitente] = useState(null)
  const [beneficiario, setBeneficiario] = useState(null)

  // Estados para los datos de la remesa
  const [monto, setMonto] = useState('')
  const [comision, setComision] = useState('')
  const [canalCobro, setCanalCobro] = useState('EFECTIVO')

  const handleGuardarRemesa = (e) => {
    e.preventDefault() // Evita que la página se recargue al enviar el formulario

    // Aquí es donde normalmente enviaríamos los datos a una API / Base de datos
    console.log('Datos a guardar:', {
      remitente,
      beneficiario,
      monto,
      comision,
      canalCobro,
    })

    alert('Remesa guardada exitosamente (Revisa la consola)')
  }

  return (
    <CForm onSubmit={handleGuardarRemesa}>
      {/* SECCIÓN 1: Actores de la remesa */}
      <h6 className="text-medium-emphasis mb-3">1. Datos de los Clientes</h6>
      <CCard className="mb-4 bg-light">
        <CCardBody>
          {/* Reutilizamos el buscador para el Remitente */}
          <BuscadorCliente
            label="Buscar Remitente"
            onClienteSeleccionado={(cliente) => setRemitente(cliente)}
          />

          <hr className="my-3" />

          {/* Reutilizamos el buscador para el Beneficiario */}
          <BuscadorCliente
            label="Buscar Beneficiario"
            onClienteSeleccionado={(cliente) => setBeneficiario(cliente)}
          />
        </CCardBody>
      </CCard>

      {/* SECCIÓN 2: Detalles de la operación */}
      <h6 className="text-medium-emphasis mb-3">2. Detalles de la Remesa</h6>
      <CRow className="mb-3">
        <CCol xs={6}>
          <CFormInput
            type="number"
            label="Monto"
            placeholder="0.00"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            required
          />
        </CCol>
        <CCol xs={6}>
          <CFormInput
            type="number"
            label="Comisión"
            placeholder="0.00"
            value={comision}
            onChange={(e) => setComision(e.target.value)}
          />
        </CCol>
      </CRow>

      <CRow className="mb-4">
        <CCol xs={12}>
          <CFormSelect
            label="Canal de Cobro"
            value={canalCobro}
            onChange={(e) => setCanalCobro(e.target.value)}
          >
            <option value="EFECTIVO">Efectivo (Ventanilla)</option>
            <option value="CUENTA_BANCARIA">Depósito a Cuenta Bancaria</option>
            <option value="BILLETERA_DIGITAL">Billetera Digital (Yape/Plin)</option>
          </CFormSelect>
        </CCol>
      </CRow>

      {/* Botón de envío */}
      <div className="d-grid gap-2">
        <CButton type="submit" color="primary" size="lg">
          Registrar y Generar Comprobante
        </CButton>
      </div>
    </CForm>
  )
}

export default FormularioNuevaRemesa
