import React, { useState } from 'react'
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
import {
  cilSave,
  cilWarning,
  cilCheckCircle,
  cilBank,
  cilLockLocked,
  cilPlus,
  cilCash,
  cilCreditCard,
  cilSwapVertical,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import SelectGenerico from '../../../components/common/SelectGenerico'
import { agenteBancarioService } from '../../../services/agenteBancarioService'
import {
  isPartialNumeroOperacion,
  isValidNumeroOperacion,
  formatMoneySoles,
  formatMoneyDivisa,
  formatATM,
} from '../../../utils/validaciones'

const FormularioMovimientoAgente = ({
  agenteSeleccionado,
  tiposTransaccion,
  token,
  onGuardadoExitoso,
  onAperturarTurno,
}) => {
  const [idTipoTransaccion, setIdTipoTransaccion] = useState('')
  const [tipoSeleccionado, setTipoSeleccionado] = useState(null)
  const [monto, setMonto] = useState('')
  const [nroOperacion, setNroOperacion] = useState('')
  const [observacion, setObservacion] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Manejar cambio en número de operación bancaria (solo dígitos numéricos)
  const handleNroOperacionChange = (e) => {
    const val = e.target.value
    if (isPartialNumeroOperacion(val)) {
      setNroOperacion(val)
      if (errorMsg) setErrorMsg('')
    }
  }

  // Manejar cambio en monto con máscara estilo ATM (S/. 1,250.35)
  const handleMontoChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setMonto('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setMonto(numericValue)
    }
    if (errorMsg) setErrorMsg('')
  }

  // Manejar selección del tipo de transacción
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

  const moneda = agenteSeleccionado?.moneda || 'PEN'
  const simboloMoneda = moneda === 'USD' ? '$' : 'S/.'
  const prefixMoneda = moneda === 'USD' ? '$ ' : 'S/. '

  const formatMoneda = (val) => {
    if (moneda === 'USD') return formatMoneyDivisa(val, 'USD')
    return formatMoneySoles(val)
  }

  if (!agenteSeleccionado) {
    return (
      <div className="text-center py-4 bg-body-tertiary rounded border text-muted">
        <CIcon icon={cilBank} size="xxl" className="mb-2 text-secondary opacity-50" />
        <p className="mb-0 fw-semibold text-body">Seleccione un agente bancario en la lista superior.</p>
        <small className="text-muted">Haga clic sobre un agente para cargar sus datos y registrar movimientos.</small>
      </div>
    )
  }

  const tieneTurnoAbierto = agenteSeleccionado.estado_turno === 'ABIERTA'

  if (!tieneTurnoAbierto) {
    return (
      <CardGenerico className="border-warning shadow-sm bg-light">
        <CCardBody className="text-center py-4">
          <CIcon icon={cilLockLocked} size="xxl" className="text-warning mb-2" />
          <h6 className="fw-bold text-body">Turno Cerrado / Sin Apertura</h6>
          <p className="small text-muted mb-3">
            El agente <strong>{agenteSeleccionado.nombre_agente}</strong> no tiene un turno abierto activo en esta sucursal.
            Para registrar operaciones (depósitos, retiros o pagos), debe aperturar el turno primero.
          </p>
          <CButton
            color="warning"
            className="text-dark fw-semibold d-inline-flex align-items-center"
            onClick={() => onAperturarTurno && onAperturarTurno(agenteSeleccionado)}
          >
            <CIcon icon={cilPlus} className="me-2" />
            Aperturar Turno de Agente
          </CButton>
        </CCardBody>
      </CardGenerico>
    )
  }

  // Cálculos de saldo actual y proyección de doble impacto
  const saldoCuentaActual = Number(agenteSeleccionado.saldo_cuenta_actual) || 0
  const saldoEfectivoActual = Number(agenteSeleccionado.saldo_efectivo_actual) || 0
  const montoNum = parseFloat(monto) || 0

  // Deducción de doble impacto según el tipo de transacción seleccionado
  let impactoCuenta = 0 // positivo o negativo
  let impactoEfectivo = 0 // positivo o negativo
  let descripcionImpacto = ''

  if (tipoSeleccionado && montoNum > 0) {
    const nombreTipo = (tipoSeleccionado.nombre || '').toUpperCase()
    const naturaleza = (tipoSeleccionado.naturaleza || '').toUpperCase()
    const impSaldo = (tipoSeleccionado.impacto_saldo || '').toUpperCase()

    if (nombreTipo.includes('DEPOSITO') || nombreTipo.includes('PAGO') || nombreTipo.includes('RECARGA')) {
      impactoEfectivo = montoNum
      impactoCuenta = -montoNum
      descripcionImpacto = 'Ingresa Efectivo al Cajón (+) | Se debita Cuenta POS (-)'
    } else if (nombreTipo.includes('RETIRO')) {
      impactoCuenta = montoNum
      impactoEfectivo = -montoNum
      descripcionImpacto = 'Se abona a Cuenta POS (+) | Se entrega Efectivo del Cajón (-)'
    } else if (impSaldo === 'CUENTA') {
      if (naturaleza === 'INGRESO') {
        impactoCuenta = montoNum
        descripcionImpacto = 'Ingreso directo a Cuenta POS (+)'
      } else {
        impactoCuenta = -montoNum
        descripcionImpacto = 'Egreso directo de Cuenta POS (-)'
      }
    } else if (impSaldo === 'EFECTIVO') {
      if (naturaleza === 'INGRESO') {
        impactoEfectivo = montoNum
        descripcionImpacto = 'Ingreso directo a Efectivo Cajón (+)'
      } else {
        impactoEfectivo = -montoNum
        descripcionImpacto = 'Egreso directo de Efectivo Cajón (-)'
      }
    } else {
      // Fallback
      if (naturaleza === 'INGRESO') {
        impactoCuenta = montoNum
        descripcionImpacto = 'Ingreso a Cuenta POS (+)'
      } else {
        impactoCuenta = -montoNum
        descripcionImpacto = 'Egreso de Cuenta POS (-)'
      }
    }
  }

  const saldoCuentaProyectado = saldoCuentaActual + impactoCuenta
  const saldoEfectivoProyectado = saldoEfectivoActual + impactoEfectivo
  const sobregiroCuenta = saldoCuentaProyectado < 0
  const sobregiroEfectivo = saldoEfectivoProyectado < 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!agenteSeleccionado) {
      setErrorMsg('Debe seleccionar un agente bancario.')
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
        id_agente: Number(agenteSeleccionado.id_agente),
        id_tipo_transaccion: idTipoNum,
        monto: montoNum,
        nro_operacion: nroOperacion ? nroOperacion.trim() : null,
        observacion: observacion ? observacion.trim() : null,
      }

      const res = await agenteBancarioService.registrarMovimientoAgente(token, payload)
      setSuccessMsg('Movimiento registrado exitosamente.')

      setTimeout(() => {
        if (onGuardadoExitoso) {
          onGuardadoExitoso(res)
        }
      }, 700)
    } catch (err) {
      console.error('Error al registrar movimiento de agente:', err)
      setErrorMsg(err.message || 'Error inesperado al registrar el movimiento.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="formulario-movimiento-agente">
      {/* Resumen de Agente Activo y Saldos */}
      <CardGenerico className="mb-3 border-primary shadow-sm bg-light">
        <CCardBody className="py-2 px-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <div>
              <span className="badge bg-primary me-2">
                {agenteSeleccionado.banco_abreviatura || agenteSeleccionado.banco_nombre}
              </span>
              <strong className="text-body">{agenteSeleccionado.nombre_agente}</strong>
              <div className="text-muted small font-monospace">
                Cuenta: {agenteSeleccionado.numero_cuenta}
              </div>
            </div>
            <CBadge color="success" className="d-inline-flex align-items-center gap-1">
              <CIcon icon={cilCheckCircle} size="sm" /> Turno Abierto
            </CBadge>
          </div>

          <div className="d-flex justify-content-between gap-2 pt-2 border-top">
            <CardGenerico className="flex-fill p-2 rounded border text-center">
              <span className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                <CIcon icon={cilCreditCard} className="me-1 text-primary" />
                Saldo Cuenta POS
              </span>
              <strong className={`fs-6 ${saldoCuentaActual < 0 ? 'text-danger' : 'text-primary'}`}>
                {formatMoneda(saldoCuentaActual)}
              </strong>
            </CardGenerico>

            <CardGenerico className="flex-fill p-2 rounded border text-center">
              <span className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                <CIcon icon={cilCash} className="me-1 text-success" />
                Saldo Efectivo Cajón
              </span>
              <strong className={`fs-6 ${saldoEfectivoActual < 0 ? 'text-danger' : 'text-success'}`}>
                {formatMoneda(saldoEfectivoActual)}
              </strong>
            </CardGenerico>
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
        {/* Selector de Tipo de Transacción */}
        <div className="mb-3">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <CFormLabel className="mb-0 fw-semibold">Tipo de Transacción (*)</CFormLabel>
            {tipoSeleccionado && (
              <CBadge color="info">
                {tipoSeleccionado.modo_cuenta || 'AGENTE'}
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

        {/* Monto con Formato ATM */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Monto en {moneda === 'USD' ? 'Dólares ($)' : 'Soles (S/.)'} <span className="text-danger">*</span>
          </CFormLabel>
          <CFormInput
            type="text"
            inputMode="numeric"
            value={formatATM(monto, prefixMoneda)}
            onChange={handleMontoChange}
            placeholder={`${prefixMoneda}0.00`}
            disabled={guardando}
            required
            className="fs-5 fw-bold text-body text-end font-monospace"
          />
        </div>

        {/* Previsualización dinámica de doble impacto */}
        {tipoSeleccionado && montoNum > 0 && (
          <CardGenerico className="p-2 mb-3 rounded border border-info border-opacity-50">
            <div className="small fw-bold text-info d-flex align-items-center mb-1">
              <CIcon icon={cilSwapVertical} className="me-1" />
              Impacto Simultáneo en Agente:
            </div>
            <div className="small text-muted mb-2 fst-italic">
              {descripcionImpacto}
            </div>
            <div className="d-flex justify-content-between gap-2">
              <CardGenerico className="flex-fill p-1 bg-light rounded text-center small">
                <span className="text-muted d-block" style={{ fontSize: '0.70rem' }}>
                  Cuenta POS Resultante:
                </span>
                <span className={`fw-bold ${saldoCuentaProyectado < 0 ? 'text-danger' : 'text-primary'}`}>
                  {formatMoneda(saldoCuentaProyectado)}
                </span>
                <span className={`d-block ${impactoCuenta >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontSize: '0.68rem' }}>
                  ({impactoCuenta >= 0 ? `+${formatMoneda(impactoCuenta)}` : formatMoneda(impactoCuenta)})
                </span>
              </CardGenerico>

              <CardGenerico className="flex-fill p-1 bg-light rounded text-center small">
                <span className="text-muted d-block" style={{ fontSize: '0.70rem' }}>
                  Efectivo Resultante:
                </span>
                <span className={`fw-bold ${saldoEfectivoProyectado < 0 ? 'text-danger' : 'text-success'}`}>
                  {formatMoneda(saldoEfectivoProyectado)}
                </span>
                <span className={`d-block ${impactoEfectivo >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontSize: '0.68rem' }}>
                  ({impactoEfectivo >= 0 ? `+${formatMoneda(impactoEfectivo)}` : formatMoneda(impactoEfectivo)})
                </span>
              </CardGenerico>
            </div>
          </CardGenerico>
        )}

        {/* Advertencias de Sobregiro Permisivo */}
        {sobregiroCuenta && (
          <CAlert color="warning" className="py-2 small d-flex align-items-start mb-2">
            <CIcon icon={cilWarning} className="me-2 flex-shrink-0 mt-1" />
            <div>
              <strong>Sobregiro en Saldo de Cuenta:</strong> La cuenta del banco quedará en negativo (
              <span className="text-danger fw-bold">{formatMoneda(saldoCuentaProyectado)}</span>).
            </div>
          </CAlert>
        )}

        {sobregiroEfectivo && (
          <CAlert color="warning" className="py-2 small d-flex align-items-start mb-3">
            <CIcon icon={cilWarning} className="me-2 flex-shrink-0 mt-1" />
            <div>
              <strong>Saldo Insuficiente en Efectivo:</strong> El cajón del agente quedará en negativo (
              <span className="text-danger fw-bold">{formatMoneda(saldoEfectivoProyectado)}</span>).
            </div>
          </CAlert>
        )}

        {/* Número de Operación Bancaria (Voucher Opcional) */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Nro. de Operación Bancaria / Voucher <span className="text-muted fw-normal">(Opcional)</span>
          </CFormLabel>
          <CFormInput
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="Ej: 00481239 (solo números)"
            value={nroOperacion}
            onChange={handleNroOperacionChange}
            disabled={guardando}
            maxLength={50}
          />
          <small className="text-muted" style={{ fontSize: '0.75rem' }}>
            Ingrese únicamente dígitos numéricos del voucher impreso por el POS para control anti-duplicados.
          </small>
        </div>

        {/* Observaciones */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold">
            Observaciones <span className="text-muted fw-normal">(Opcional)</span>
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
            className="d-flex align-items-center justify-content-center py-2 shadow-sm"
          >
            {guardando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Registrando Operación...
              </>
            ) : (
              <>
                <CIcon icon={cilSave} className="me-2" />
                Registrar Operación
              </>
            )}
          </CButton>
        </div>
      </CForm>
    </div>
  )
}

FormularioMovimientoAgente.propTypes = {
  agenteSeleccionado: PropTypes.object,
  tiposTransaccion: PropTypes.array.isRequired,
  token: PropTypes.string.isRequired,
  onGuardadoExitoso: PropTypes.func.isRequired,
  onAperturarTurno: PropTypes.func,
}

export default FormularioMovimientoAgente
