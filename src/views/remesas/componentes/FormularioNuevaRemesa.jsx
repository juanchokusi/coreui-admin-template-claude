import React, { useState, useEffect } from 'react'
import {
  CForm,
  CRow,
  CCol,
  CFormInput,
  CFormSelect,
  CFormTextarea,
  CButton,
  CCard,
  CCardBody,
} from '@coreui/react'
import BuscadorCliente from './BuscadorCliente'
import { branchService } from '../../../services/branchService'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { isValidSalario, isPartialSalario } from '../../../utils/validaciones'

const FormularioNuevaRemesa = ({ onGuardadoExitoso }) => {
  // Estados para capturar los clientes seleccionados
  const [remitente, setRemitente] = useState(null)
  const [beneficiario, setBeneficiario] = useState(null)

  // Estados para los datos de la remesa
  const [monto, setMonto] = useState('')
  const [comision, setComision] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [canalCobro, setCanalCobro] = useState('EFECTIVO')
  const [sucursalDestino, setSucursalDestino] = useState('')
  const [sucursalesDisponibles, setSucursalesDisponibles] = useState([])

  // Extraemos el token y la sucursal actual de la sesión logueada
  const { token, id_sucursal: SUCURSAL_ORIGEN_ID } = useSession()

  useEffect(() => {
    const cargarSucursales = async () => {
      // Si no hay token de sesión, no llamamos al backend
      if (!token) return

      try {
        const sucursales = await branchService.listarSucursales(token)
        // Filtramos para que no se pueda enviar dinero a la misma sucursal
        const filtradas = sucursales.filter(s => s.id_sucursal !== SUCURSAL_ORIGEN_ID && s.activo)
        setSucursalesDisponibles(filtradas)
      } catch (error) {
        console.error('Error al cargar sucursales:', error)
      }
    }
    cargarSucursales()
  }, [])

  const handleGuardarRemesa = async (e) => {
    e.preventDefault() // Evita que la página se recargue al enviar el formulario

    // VALIDACIONES
    if (!remitente || !beneficiario) {
      alert('Debes seleccionar un remitente y un beneficiario.')
      return
    }
    if (!isValidSalario(monto) || Number(monto) <= 0) {
      alert('El monto ingresado no es válido. Debe ser un número mayor a 0.')
      return
    }
    if (!isValidSalario(comision) || Number(comision) < 0) {
      alert('La comisión ingresada no es válida. Debe ser un número mayor o igual a 0.')
      return
    }
    if (!sucursalDestino) {
      alert('Debes seleccionar una sucursal de destino.')
      return
    }

    // Estructuramos los datos para enviarlos al backend
    const payload = {
      id_remitente: remitente.id_cliente,
      id_beneficiario: beneficiario.id_cliente,
      id_sucursal_origen: SUCURSAL_ORIGEN_ID,
      id_sucursal_destino: sucursalDestino,
      monto: Number(monto),
      comision: Number(comision),
      modo_entrega: canalCobro,
      observacion: observaciones,
      id_cuenta_cliente: null, // Pendiente capturar selección de BuscadorCliente
      id_billetera_digital: null, // Pendiente capturar selección de BuscadorCliente
    }

    try {
      // Guardar en base de datos
      const idRemesa = await remesasService.guardarRemesa(token, payload)
      
      alert(`¡Remesa registrada con éxito!\nID de Transacción: ${idRemesa}`)
      
      // Opcional: Aquí podríamos limpiar el formulario o redirigir al comprobante
      setMonto('')
      setComision('')
      setObservaciones('')
      // setRemitente(null)
      // setBeneficiario(null)

      if (onGuardadoExitoso) {
        onGuardadoExitoso()
      }
    } catch (error) {
      console.error('Error al guardar:', error)
      alert('Hubo un error al guardar la remesa: ' + error.message)
    }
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

      <CRow className="mb-3">
        <CCol xs={12}>
          <CFormTextarea
            label="Observaciones (Opcional)"
            placeholder="Algún detalle extra sobre el envío..."
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            rows={2}
          />
        </CCol>
      </CRow>

      {/* SECCIÓN 2: Detalles de la operación */}
      <h6 className="text-medium-emphasis mb-3">2. Detalles de la Remesa</h6>
      <CRow className="mb-3">
        <CCol xs={12}>
          <CFormSelect
            label="Sucursal de Destino"
            value={sucursalDestino}
            onChange={(e) => setSucursalDestino(e.target.value)}
            required
          >
            <option value="">Seleccione una sucursal...</option>
            {sucursalesDisponibles.map((sucursal) => (
              <option key={sucursal.id_sucursal} value={sucursal.id_sucursal}>
                {sucursal.nombre}
              </option>
            ))}
          </CFormSelect>
        </CCol>
      </CRow>
      <CRow className="mb-3">
        <CCol xs={6}>
          <CFormInput
            type="text"
            label="Monto a Enviar"
            placeholder="0.00"
            value={monto}
            onChange={(e) => {
              if (isPartialSalario(e.target.value)) setMonto(e.target.value)
            }}
            required
          />
        </CCol>
        <CCol xs={6}>
          <CFormInput
            type="text"
            label="Comisión"
            placeholder="0.00"
            value={comision}
            onChange={(e) => {
              if (isPartialSalario(e.target.value)) setComision(e.target.value)
            }}
            required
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
