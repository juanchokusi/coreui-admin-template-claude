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
  CAlert,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormSwitch,
} from '@coreui/react'
import BuscadorCliente from './BuscadorCliente'
import BuscadorNombresApellidos from './BuscadorNombresApellidos'
import { branchService } from '../../../services/branchService'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'
import { isValidSalario, isPartialSalario, toUpperCaseText } from '../../../utils/validaciones'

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
  const [mensajeAlerta, setMensajeAlerta] = useState(null)

  // Estados para cuentas/billeteras del beneficiario
  const [idCuentaCliente, setIdCuentaCliente] = useState(null)
  const [idBilleteraDigital, setIdBilleteraDigital] = useState(null)

  // Estados para alternar tipo de búsqueda
  const [buscarRemitentePorNombre, setBuscarRemitentePorNombre] = useState(false)
  const [buscarBeneficiarioPorNombre, setBuscarBeneficiarioPorNombre] = useState(false)

  // Estado para el modal de resumen
  const [modalResumenVisible, setModalResumenVisible] = useState(false)
  const [cargando, setCargando] = useState(false)

  // Extraemos el token y la sucursal actual de la sesión logueada
  const { token, id_sucursal: SUCURSAL_ORIGEN_ID } = useSession()

  useEffect(() => {
    const cargarSucursales = async () => {
      // Si no hay token de sesión, no llamamos al backend
      if (!token) return

      try {
        const sucursales = await branchService.listarSucursales(token)
        // Filtramos para que no se pueda enviar dinero a la misma sucursal
        const filtradas = sucursales.filter((s) => s.id_sucursal !== SUCURSAL_ORIGEN_ID && s.activo)
        setSucursalesDisponibles(filtradas)
      } catch (error) {
        console.error('Error al cargar sucursales:', error)
      }
    }
    cargarSucursales()
  }, [])

  const handleGuardarRemesa = async (e) => {
    e.preventDefault() // Evita que la página se recargue al enviar el formulario

    setMensajeAlerta(null) // Limpiar alerta anterior

    // VALIDACIONES
    if (!remitente || !beneficiario) {
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'Debes seleccionar un remitente y un beneficiario.',
      })
      return
    }
    if (!isValidSalario(monto) || Number(monto) <= 0) {
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'El monto ingresado no es válido. Debe ser un número mayor a 0.',
      })
      return
    }
    if (!isValidSalario(comision) || Number(comision) < 0) {
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'La comisión ingresada no es válida. Debe ser un número mayor o igual a 0.',
      })
      return
    }
    if (!sucursalDestino) {
      setMensajeAlerta({ tipo: 'danger', texto: 'Debes seleccionar una sucursal de destino.' })
      return
    }
    if (canalCobro === 'CUENTA_BANCARIA' && !idCuentaCliente) {
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'Debes seleccionar una cuenta bancaria del beneficiario.',
      })
      return
    }
    if (canalCobro === 'BILLETERA_DIGITAL' && !idBilleteraDigital) {
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'Debes seleccionar una billetera digital del beneficiario.',
      })
      return
    }

    // Si todo está bien, mostramos el modal de resumen
    setModalResumenVisible(true)
  }

  const confirmarGuardarRemesa = async () => {
    setCargando(true)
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
      id_cuenta_cliente: canalCobro === 'CUENTA_BANCARIA' ? idCuentaCliente : null,
      id_billetera_digital: canalCobro === 'BILLETERA_DIGITAL' ? idBilleteraDigital : null,
    }

    try {
      // Guardar en base de datos
      const idRemesa = await remesasService.guardarRemesa(token, payload)

      setMensajeAlerta({
        tipo: 'success',
        texto: `¡Remesa registrada con éxito! ID de Transacción: ${idRemesa}`,
      })

      // Opcional: Aquí podríamos limpiar el formulario o redirigir al comprobante
      setMonto('')
      setComision('')
      setObservaciones('')
      // setRemitente(null)
      // setBeneficiario(null)

      if (onGuardadoExitoso) {
        onGuardadoExitoso()
      }

      // Limpiar datos
      setRemitente(null)
      setBeneficiario(null)
      setIdCuentaCliente(null)
      setIdBilleteraDigital(null)
      setCanalCobro('EFECTIVO')
      setSucursalDestino('')
      setModalResumenVisible(false)
    } catch (error) {
      console.error('Error al guardar:', error)
      setMensajeAlerta({
        tipo: 'danger',
        texto: 'Hubo un error al guardar la remesa: ' + error.message,
      })
      setModalResumenVisible(false)
    } finally {
      setCargando(false)
    }
  }

  return (
    <CForm onSubmit={handleGuardarRemesa}>
      {mensajeAlerta && (
        <CAlert color={mensajeAlerta.tipo} dismissible onClose={() => setMensajeAlerta(null)}>
          {mensajeAlerta.texto}
        </CAlert>
      )}
      {/* SECCIÓN 1: Actores de la remesa */}
      <h6 className="text-medium-emphasis mb-3">1. Datos de los Clientes</h6>
      <CCard className="mb-4">
        <CCardBody>
          <div className="d-flex justify-content-end mb-2">
            <CFormSwitch 
              label="Búsqueda avanzada por nombres" 
              checked={buscarRemitentePorNombre}
              onChange={() => setBuscarRemitentePorNombre(!buscarRemitentePorNombre)}
            />
          </div>
          {!buscarRemitentePorNombre ? (
            <BuscadorCliente
              label="Buscar Remitente"
              onClienteSeleccionado={(cliente) => setRemitente(cliente)}
            />
          ) : (
            <BuscadorNombresApellidos
              label="Buscar Remitente"
              onClienteSeleccionado={(cliente) => setRemitente(cliente)}
            />
          )}

          <hr className="my-3" />

          <div className="d-flex justify-content-end mb-2">
            <CFormSwitch 
              label="Búsqueda avanzada por nombres" 
              checked={buscarBeneficiarioPorNombre}
              onChange={() => setBuscarBeneficiarioPorNombre(!buscarBeneficiarioPorNombre)}
            />
          </div>
          {!buscarBeneficiarioPorNombre ? (
            <BuscadorCliente
              label="Buscar Beneficiario"
              onClienteSeleccionado={(cliente) => setBeneficiario(cliente)}
              onCuentaSeleccionada={(id) => setIdCuentaCliente(id)}
              onBilleteraSeleccionada={(id) => setIdBilleteraDigital(id)}
            />
          ) : (
            <BuscadorNombresApellidos
              label="Buscar Beneficiario"
              onClienteSeleccionado={(cliente) => setBeneficiario(cliente)}
              onCuentaSeleccionada={(id) => setIdCuentaCliente(id)}
              onBilleteraSeleccionada={(id) => setIdBilleteraDigital(id)}
            />
          )}
        </CCardBody>
      </CCard>

      <CRow className="mb-3">
        <CCol xs={12}>
          <CFormTextarea
            label="Observaciones (Opcional)"
            placeholder="Algún detalle extra sobre el envío..."
            value={observaciones}
            onChange={(e) => setObservaciones(toUpperCaseText(e.target.value))}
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
          Revisar y Registrar Remesa
        </CButton>
      </div>

      {/* Modal de Resumen */}
      <CModal
        visible={modalResumenVisible}
        onClose={() => setModalResumenVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Resumen de la Remesa</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>Por favor, confirme los detalles de la remesa antes de guardarla.</p>
          <ul className="list-group mb-3">
            <li className="list-group-item">
              <strong>Remitente:</strong> {remitente?.nombres || remitente?.razon_social}{' '}
              {remitente?.apellidos}
            </li>
            <li className="list-group-item">
              <strong>Beneficiario:</strong> {beneficiario?.nombres || beneficiario?.razon_social}{' '}
              {beneficiario?.apellidos}
            </li>
            <li className="list-group-item">
              <strong>Destino:</strong>{' '}
              {sucursalesDisponibles.find((s) => s.id_sucursal === sucursalDestino)?.nombre}
            </li>
            <li className="list-group-item">
              <strong>Canal de Cobro:</strong> {canalCobro}
            </li>
          </ul>
          <div className="alert alert-info">
            <h5 className="alert-heading text-center mb-0">
              <strong>Total a Cobrar: </strong>
              <span className="fs-4">S/ {(Number(monto) + Number(comision)).toFixed(2)}</span>
            </h5>
            <div className="text-center mt-2">
              (Monto: S/ {Number(monto).toFixed(2)} + Comisión: S/ {Number(comision).toFixed(2)})
            </div>
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            onClick={() => setModalResumenVisible(false)}
            disabled={cargando}
          >
            Cancelar
          </CButton>
          <CButton color="primary" onClick={confirmarGuardarRemesa} disabled={cargando}>
            {cargando ? 'Guardando...' : 'Confirmar y Guardar'}
          </CButton>
        </CModalFooter>
      </CModal>
    </CForm>
  )
}

export default FormularioNuevaRemesa
