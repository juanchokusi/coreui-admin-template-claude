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
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilBank, cilCash, cilCreditCard } from '@coreui/icons'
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (!agente) return

    const cuentaNum = parseFloat(saldoCuentaInicial)
    const efectivoNum = parseFloat(saldoEfectivoInicial)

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
          <div className="bg-light p-3 rounded border mb-3">
            <div className="d-flex align-items-center mb-2">
              <CIcon icon={cilBank} className="me-2 text-primary" />
              <strong>{agente.nombre_agente}</strong>
            </div>
            <div className="text-muted small">
              Banco: <strong>{agente.banco_abreviatura || agente.banco_nombre}</strong> | Cuenta:{' '}
              <span className="font-monospace">{agente.numero_cuenta}</span>
            </div>
          </div>

          <p className="small text-muted mb-3">
            Verifique los saldos con los que inicia el agente en este turno. El sistema arrastra por defecto los últimos saldos registrados o el saldo disponible actual.
          </p>

          {errorMsg && (
            <CAlert color="danger" className="py-2 small">
              {errorMsg}
            </CAlert>
          )}

          {/* Saldo de Cuenta Inicial */}
          <div className="mb-3">
            <CFormLabel className="fw-semibold">
              <CIcon icon={cilCreditCard} className="me-1 text-primary" />
              Saldo Inicial de Cuenta POS (S/.) (*)
            </CFormLabel>
            <div className="input-group">
              <span className="input-group-text bg-light fw-bold">S/.</span>
              <CFormInput
                type="number"
                step="0.01"
                min="0.00"
                value={saldoCuentaInicial}
                onChange={(e) => setSaldoCuentaInicial(e.target.value)}
                disabled={procesando}
                required
                className="fw-bold"
              />
            </div>
            <small className="text-muted" style={{ fontSize: '0.75rem' }}>
              Saldo disponible en la cuenta bancaria / terminal POS al momento de abrir el turno.
            </small>
          </div>

          {/* Saldo de Efectivo Inicial */}
          <div className="mb-3">
            <CFormLabel className="fw-semibold">
              <CIcon icon={cilCash} className="me-1 text-success" />
              Saldo Inicial de Efectivo en Cajón (S/.) (*)
            </CFormLabel>
            <div className="input-group">
              <span className="input-group-text bg-light fw-bold">S/.</span>
              <CFormInput
                type="number"
                step="0.01"
                min="0.00"
                value={saldoEfectivoInicial}
                onChange={(e) => setSaldoEfectivoInicial(e.target.value)}
                disabled={procesando}
                required
                className="fw-bold"
              />
            </div>
            <small className="text-muted" style={{ fontSize: '0.75rem' }}>
              Efectivo físico asignado exclusivamente para las operaciones del agente en caja.
            </small>
          </div>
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
