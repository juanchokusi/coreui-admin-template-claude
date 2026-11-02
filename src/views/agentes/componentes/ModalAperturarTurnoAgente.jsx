import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CForm,
  CFormLabel,
  CFormInput,
  CAlert,
  CSpinner,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilCash, cilCreditCard } from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import LogoEntidad from '../../../components/common/LogoEntidad'
import { formatATM } from '../../../utils/validaciones'
import { agenteBancarioService } from '../../../services/agenteBancarioService'

const ModalAperturarTurnoAgente = ({
  visible,
  onClose,
  agente,
  token,
  onAperturaExitosa,
}) => {
  const [saldoCuentaInicial, setSaldoCuentaInicial] = useState('0.00')
  const [saldoEfectivoInicial, setSaldoEfectivoInicial] = useState('0.00')
  const [procesando, setProcesando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const prefixMoneda = agente?.moneda === 'USD' ? '$ ' : 'S/. '

  useEffect(() => {
    if (agente) {
      const sugeridoCuenta =
        agente.sugiere_saldo_cuenta !== undefined && agente.sugiere_saldo_cuenta !== null
          ? Number(agente.sugiere_saldo_cuenta)
          : Number(agente.saldo_cuenta_actual || 0)

      const sugeridoEfectivo =
        agente.sugiere_saldo_efectivo !== undefined && agente.sugiere_saldo_efectivo !== null
          ? Number(agente.sugiere_saldo_efectivo)
          : Number(agente.saldo_efectivo_actual || 0)

      setSaldoCuentaInicial(sugeridoCuenta.toFixed(2))
      setSaldoEfectivoInicial(sugeridoEfectivo.toFixed(2))
      setErrorMsg('')
    }
  }, [agente, visible])

  const handleClose = () => {
    setErrorMsg('')
    onClose()
  }

  const handleCuentaChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setSaldoCuentaInicial('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setSaldoCuentaInicial(numericValue)
    }
    if (errorMsg) setErrorMsg('')
  }

  const handleEfectivoChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setSaldoEfectivoInicial('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setSaldoEfectivoInicial(numericValue)
    }
    if (errorMsg) setErrorMsg('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (!agente) return

    const cuentaNum = parseFloat(saldoCuentaInicial || '0')
    const efectivoNum = parseFloat(saldoEfectivoInicial || '0')

    if (isNaN(cuentaNum) || cuentaNum < 0) {
      setErrorMsg('El saldo de cuenta inicial debe ser un número válido igual o mayor a cero.')
      return
    }

    if (isNaN(efectivoNum) || efectivoNum < 0) {
      setErrorMsg('El saldo de efectivo inicial debe ser un número válido igual o mayor a cero.')
      return
    }

    setProcesando(true)

    try {
      const res = await agenteBancarioService.aperturarTurnoAgente(
        token,
        agente.id_agente,
        cuentaNum,
        efectivoNum
      )

      handleClose()
      if (onAperturaExitosa) {
        onAperturaExitosa(res)
      }
    } catch (err) {
      console.error('Error al aperturar turno de agente:', err)
      setErrorMsg(err.message || 'Error al intentar aperturar el turno.')
    } finally {
      setProcesando(false)
    }
  }

  if (!agente) return null

  return (
    <CModal visible={visible} onClose={handleClose} backdrop="static" alignment="center">
      <CModalHeader className="bg-primary text-white">
        <CModalTitle className="h6 mb-0 d-flex align-items-center">
          <CIcon icon={cilPlus} className="me-2" />
          Apertura de Turno - Agente Bancario
        </CModalTitle>
      </CModalHeader>

      <CForm onSubmit={handleSubmit}>
        <CModalBody>
          {/* Tarjeta de Información del Agente con CardGenerico y LogoEntidad */}
          <CardGenerico className="p-3 mb-3 border-secondary-subtle">
            <div className="d-flex align-items-center gap-3">
              <LogoEntidad
                entidad="banco"
                nombre={agente.banco_abreviatura || agente.banco_nombre}
                src={agente.banco_logo_url}
                size={36}
                shape="circle"
              />
              <div className="flex-grow-1 overflow-hidden">
                <div className="d-flex align-items-center justify-content-between">
                  <h6 className="mb-0 fw-bold text-body text-truncate">{agente.nombre_agente}</h6>
                  <CBadge color="primary" className="ms-2">
                    {agente.banco_abreviatura || agente.banco_nombre}
                  </CBadge>
                </div>
                <div className="text-body-secondary small mt-1">
                  Cuenta / Terminal: <span className="font-monospace text-body fw-semibold">{agente.numero_cuenta}</span>
                  {agente.sucursal_nombre && (
                    <span className="ms-2">| Sede: <span className="text-body">{agente.sucursal_nombre}</span></span>
                  )}
                </div>
              </div>
            </div>
          </CardGenerico>

          <p className="small text-body-secondary mb-3">
            Verifique los saldos con los que inicia el agente en este turno. El sistema arrastra por defecto los últimos saldos registrados o el saldo disponible actual.
          </p>

          {errorMsg && (
            <CAlert color="danger" dismissible onClose={() => setErrorMsg('')} className="py-2 small">
              {errorMsg}
            </CAlert>
          )}

          {/* Saldo de Cuenta Inicial con Formato Moneda */}
          <CardGenerico className="p-3 mb-3 border-secondary-subtle">
            <CFormLabel className="fw-semibold d-flex align-items-center mb-2">
              <CIcon icon={cilCreditCard} className="me-2 text-primary" />
              <span>
                Saldo Inicial de Cuenta POS <span className="text-danger">*</span>
              </span>
            </CFormLabel>
            <CFormInput
              type="text"
              inputMode="numeric"
              value={formatATM(saldoCuentaInicial, prefixMoneda)}
              onChange={handleCuentaChange}
              placeholder={`${prefixMoneda}0.00`}
              disabled={procesando}
              required
              className="fs-5 fw-bold text-body text-end font-monospace"
            />
            <small className="text-body-secondary mt-1 d-block" style={{ fontSize: '0.75rem' }}>
              Saldo disponible en la cuenta bancaria / terminal POS al momento de abrir el turno.
            </small>
          </CardGenerico>

          {/* Saldo de Efectivo Inicial con Formato Moneda */}
          <CardGenerico className="p-3 mb-3 border-secondary-subtle">
            <CFormLabel className="fw-semibold d-flex align-items-center mb-2">
              <CIcon icon={cilCash} className="me-2 text-success" />
              <span>
                Saldo Inicial de Efectivo en Cajón <span className="text-danger">*</span>
              </span>
            </CFormLabel>
            <CFormInput
              type="text"
              inputMode="numeric"
              value={formatATM(saldoEfectivoInicial, prefixMoneda)}
              onChange={handleEfectivoChange}
              placeholder={`${prefixMoneda}0.00`}
              disabled={procesando}
              required
              className="fs-5 fw-bold text-body text-end font-monospace"
            />
            <small className="text-body-secondary mt-1 d-block" style={{ fontSize: '0.75rem' }}>
              Efectivo físico asignado exclusivamente para las operaciones del agente en caja.
            </small>
          </CardGenerico>
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={handleClose} disabled={procesando}>
            Cancelar
          </CButton>
          <CButton
            type="submit"
            color="primary"
            disabled={procesando}
            className="d-flex align-items-center"
          >
            {procesando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Aperturando...
              </>
            ) : (
              <>
                <CIcon icon={cilPlus} className="me-2" />
                Confirmar Apertura
              </>
            )}
          </CButton>
        </CModalFooter>
      </CForm>
    </CModal>
  )
}

ModalAperturarTurnoAgente.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  agente: PropTypes.object,
  token: PropTypes.string.isRequired,
  onAperturaExitosa: PropTypes.func.isRequired,
}

export default ModalAperturarTurnoAgente
