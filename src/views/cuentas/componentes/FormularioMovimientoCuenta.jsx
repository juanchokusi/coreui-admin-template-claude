import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  CForm,
  CFormLabel,
  CFormInput,
  CFormTextarea,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CCardBody,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilSave, cilWarning, cilCheckCircle, cilBank } from '@coreui/icons'
import SelectGenerico from '../../../components/common/SelectGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import { cuentasEmpresaService } from '../../../services/cuentasEmpresaService'
import { isPartialNumeroOperacion, isValidNumeroOperacion } from '../../../utils/validaciones'

const FormularioMovimientoCuenta = ({
  cuentaSeleccionada,
  tiposTransaccion,
  token,
  onGuardadoExitoso,
}) => {
  const [idTipoTransaccion, setIdTipoTransaccion] = useState('')
  const [tipoSeleccionado, setTipoSeleccionado] = useState(null)
  const [monto, setMonto] = useState('')
  const [nroOperacion, setNroOperacion] = useState('')
  const [observacion, setObservacion] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Manejar cambio en número de operación (solo dígitos numéricos)
  const handleNroOperacionChange = (e) => {
    const val = e.target.value
    if (isPartialNumeroOperacion(val)) {
      setNroOperacion(val)
      if (errorMsg) setErrorMsg('')
    }
  }

  // Manejar selección del tipo de transacción (react-select entrega un objeto { value, label })
  const handleTipoChange = (opcion) => {
    if (!opcion || !opcion.value) {
      setIdTipoTransaccion('')
      setTipoSeleccionado(null)
      return
    }
    const id = opcion.value
    setIdTipoTransaccion(id)
    const encontrado = tiposTransaccion.find((t) => String(t.id_tipo_transaccion) === String(id))
    setTipoSeleccionado(encontrado || null)
    setErrorMsg('')
  }

  const simboloMoneda = cuentaSeleccionada?.moneda === 'USD' ? '$' : 'S/.'
  const saldoActual = Number(cuentaSeleccionada?.saldo_actual) || 0
  const montoNum = parseFloat(monto) || 0

  // Comprobar sobregiro comercial
  const esEgreso = tipoSeleccionado?.naturaleza === 'EGRESO'
  const saldoResultante = esEgreso ? saldoActual - montoNum : saldoActual + montoNum
  const esSobregiro = esEgreso && montoNum > saldoActual

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!cuentaSeleccionada) {
      setErrorMsg('Debe seleccionar una cuenta corporativa.')
      return
    }

    const idTipoNum = Number(idTipoTransaccion)
    if (!idTipoNum || isNaN(idTipoNum)) {
      setErrorMsg('Por favor seleccione un Tipo de Transacción válido.')
      return
    }

    if (!monto || montoNum <= 0) {
      setErrorMsg('Ingrese un monto válido mayor a 0.00.')
      return
    }

    if (nroOperacion && !isValidNumeroOperacion(nroOperacion.trim())) {
      setErrorMsg('El número de operación bancaria debe contener exclusivamente números.')
      return
    }

    setGuardando(true)

    try {
      const payload = {
        id_cuenta_empresa: Number(cuentaSeleccionada.id_cuenta_empresa),
        id_tipo_transaccion: idTipoNum,
        monto: montoNum,
        nro_operacion: nroOperacion ? nroOperacion.trim() : null,
        observacion: observacion ? observacion.trim() : null,
      }

      const res = await cuentasEmpresaService.registrarMovimientoCuenta(token, payload)

      setSuccessMsg('Movimiento registrado exitosamente.')

      // Notificar al componente padre tras breve pausa para reflejar éxito y cerrar offcanvas
      setTimeout(() => {
        if (onGuardadoExitoso) {
          onGuardadoExitoso(res)
        }
      }, 700)
    } catch (err) {
      console.error('Error al registrar movimiento:', err)
      setErrorMsg(err.message || 'Error inesperado al registrar el movimiento.')
    } finally {
      setGuardando(false)
    }
  }

  if (!cuentaSeleccionada) {
    return (
      <CardGenerico className="text-center py-4 border-dashed bg-body-secondary">
        <CIcon icon={cilBank} size="xxl" className="mb-2 text-secondary opacity-50" />
        <h6 className="text-body fw-bold">Ninguna cuenta seleccionada</h6>
        <p className="mb-0 text-muted small">
          Haga clic en una cuenta de la lista superior para habilitar el registro de movimientos.
        </p>
      </CardGenerico>
    )
  }

  return (
    <div className="formulario-movimiento-cuenta">
      {/* Resumen de Cuenta Seleccionada */}
      <CardGenerico className="mb-3 border-primary shadow-sm bg-body-secondary">
        <CCardBody className="py-2 px-3">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <span className="badge bg-primary me-2">{cuentaSeleccionada.banco_abreviatura || cuentaSeleccionada.banco_nombre}</span>
              <strong className="font-monospace text-body">{cuentaSeleccionada.numero_cuenta}</strong>
              <div className="text-muted small mt-1">
                Responsable: {cuentaSeleccionada.empleado_asignado_nombre || 'Sin asignar'}
              </div>
            </div>
            <div className="text-end">
              <div className="small text-muted">Saldo Disponible</div>
              <h5 className={`mb-0 ${saldoActual < 0 ? 'text-danger' : 'text-success'}`}>
                {simboloMoneda} {saldoActual.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h5>
            </div>
          </div>
        </CCardBody>
      </CardGenerico>

      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg('')} className="py-2 small">
          {errorMsg}
        </CAlert>
      )}

      {successMsg && (
        <CAlert color="success" className="py-2 small d-flex align-items-center">
          <CIcon icon={cilCheckCircle} className="me-2" />
          {successMsg}
        </CAlert>
      )}

      <CForm onSubmit={handleSubmit}>
        {/* Tipo de Transacción */}
        <div className="mb-3">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <CFormLabel className="mb-0 fw-semibold">Tipo de Transacción (*)</CFormLabel>
            {tipoSeleccionado && (
              <CBadge color={tipoSeleccionado.naturaleza === 'INGRESO' ? 'success' : 'danger'}>
                {tipoSeleccionado.naturaleza === 'INGRESO' ? 'INGRESO (+)' : 'EGRESO (-)'}
              </CBadge>
            )}
          </div>
          <SelectGenerico
            options={tiposTransaccion.map((t) => ({
              value: t.id_tipo_transaccion,
              label: `${t.nombre} (${t.naturaleza})`,
            }))}
            value={
              idTipoTransaccion
                ? {
                    value: idTipoTransaccion,
                    label: tipoSeleccionado
                      ? `${tipoSeleccionado.nombre} (${tipoSeleccionado.naturaleza})`
                      : tiposTransaccion.find((t) => String(t.id_tipo_transaccion) === String(idTipoTransaccion))?.nombre || 'Seleccione...',
                  }
                : null
            }
            onChange={handleTipoChange}
            placeholder="Seleccione el tipo de operación..."
            disabled={guardando}
            isClearable
          />
        </div>

        {/* Monto y Moneda */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Monto en {simboloMoneda} (*)
          </CFormLabel>
          <div className="input-group">
            <span className="input-group-text fw-bold bg-body-secondary text-body">{simboloMoneda}</span>
            <CFormInput
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              disabled={guardando}
              required
              className="fw-bold fs-6"
            />
          </div>
        </div>

        {/* Advertencia de Sobregiro Comercial */}
        {esSobregiro && (
          <CAlert color="warning" className="py-2 small d-flex align-items-start mb-3">
            <CIcon icon={cilWarning} className="me-2 flex-shrink-0 mt-1" />
            <div>
              <strong>Advertencia de Sobregiro Comercial:</strong>
              <div>
                El monto ingresado ({simboloMoneda} {montoNum.toFixed(2)}) supera el saldo disponible.
                La cuenta quedará con saldo negativo de{' '}
                <span className="text-danger fw-bold">
                  {simboloMoneda} {saldoResultante.toFixed(2)}
                </span>.
              </div>
            </div>
          </CAlert>
        )}

        {/* Número de Operación (Voucher Opcional) */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Nro. de Operación Bancaria / Voucher <span className="text-muted fw-normal">(Opcional)</span>
          </CFormLabel>
          <CFormInput
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="Ej: 00849201 (solo números)"
            value={nroOperacion}
            onChange={handleNroOperacionChange}
            disabled={guardando}
            maxLength={50}
          />
          <small className="text-muted" style={{ fontSize: '0.78rem' }}>
            Ingrese únicamente dígitos numéricos del voucher emitido por el banco para conciliación y control anti-duplicados.
          </small>
        </div>

        {/* Observaciones */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Observaciones / Motivo <span className="text-muted fw-normal">(Opcional)</span>
          </CFormLabel>
          <CFormTextarea
            rows={2}
            placeholder="Detalle o justificación de la transacción..."
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            disabled={guardando}
            maxLength={100}
          />
        </div>

        {/* Botón de Guardado */}
        <div className="d-grid mt-4">
          <CButton
            type="submit"
            color="primary"
            disabled={guardando || !idTipoTransaccion || montoNum <= 0}
            className="d-flex align-items-center justify-content-center py-2"
          >
            {guardando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Registrando Movimiento...
              </>
            ) : (
              <>
                <CIcon icon={cilSave} className="me-2" />
                Registrar Movimiento
              </>
            )}
          </CButton>
        </div>
      </CForm>
    </div>
  )
}

FormularioMovimientoCuenta.propTypes = {
  cuentaSeleccionada: PropTypes.object,
  tiposTransaccion: PropTypes.array.isRequired,
  token: PropTypes.string.isRequired,
  onGuardadoExitoso: PropTypes.func.isRequired,
}

export default FormularioMovimientoCuenta
