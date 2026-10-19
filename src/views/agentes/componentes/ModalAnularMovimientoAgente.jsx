import React, { useState } from 'react'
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
  CFormTextarea,
  CAlert,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilWarning, cilBan, cilCreditCard, cilCash } from '@coreui/icons'
import { agenteBancarioService } from '../../../services/agenteBancarioService'

const ModalAnularMovimientoAgente = ({
  visible,
  onClose,
  movimiento,
  agente,
  token,
  onAnulacionExitosa,
}) => {
  const [motivo, setMotivo] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleClose = () => {
    setMotivo('')
    setErrorMsg('')
    onClose()
  }

  const handleAnular = async (e) => {
    e.preventDefault()
    if (!motivo.trim() || motivo.trim().length < 10) {
      setErrorMsg('Debe ingresar un motivo explicativo de al menos 10 caracteres.')
      return
    }

    setProcesando(true)
    setErrorMsg('')

    try {
      await agenteBancarioService.anularMovimientoAgente(
        token,
        movimiento.id_transaccion_agente,
        motivo.trim()
      )

      handleClose()
      if (onAnulacionExitosa) {
        onAnulacionExitosa()
      }
    } catch (err) {
      console.error('Error al anular movimiento de agente:', err)
      setErrorMsg(err.message || 'Error al intentar anular el movimiento.')
    } finally {
      setProcesando(false)
    }
  }

  if (!movimiento) return null

  const formatMoneda = (val) => {
    const num = Number(val) || 0
    return `S/. ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const ctaIng = Number(movimiento.monto_cuenta_ing || 0)
  const ctaSal = Number(movimiento.monto_cuenta_sal || 0)
  const efeIng = Number(movimiento.monto_efectivo_ing || 0)
  const efeSal = Number(movimiento.monto_efectivo_sal || 0)

  const turnoCerrado = agente && agente.estado_turno !== 'ABIERTA'

  return (
    <CModal visible={visible} onClose={handleClose} backdrop="static">
      <CModalHeader className="bg-danger text-white">
        <CModalTitle className="h6 mb-0 d-flex align-items-center">
          <CIcon icon={cilWarning} className="me-2" />
          Anulación de Transacción de Agente Bancario
        </CModalTitle>
      </CModalHeader>

      <CForm onSubmit={handleAnular}>
        <CModalBody>
          <div className="bg-light p-3 rounded border mb-3">
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Operación:</span>
              <strong>{movimiento.tipo_transaccion_nombre}</strong>
            </div>
            {movimiento.nro_operacion && (
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Voucher Bancario:</span>
                <span className="font-monospace">{movimiento.nro_operacion}</span>
              </div>
            )}
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Impacto Cuenta POS:</span>
              <strong className={ctaIng > 0 ? 'text-success' : ctaSal > 0 ? 'text-danger' : 'text-muted'}>
                {ctaIng > 0 ? `+${formatMoneda(ctaIng)}` : ctaSal > 0 ? `-${formatMoneda(ctaSal)}` : 'S/. 0.00'}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Impacto Efectivo Cajón:</span>
              <strong className={efeIng > 0 ? 'text-success' : efeSal > 0 ? 'text-danger' : 'text-muted'}>
                {efeIng > 0 ? `+${formatMoneda(efeIng)}` : efeSal > 0 ? `-${formatMoneda(efeSal)}` : 'S/. 0.00'}
              </strong>
            </div>
            <div className="d-flex justify-content-between">
              <span className="text-muted">Registrado por:</span>
              <span>{movimiento.empleado_nombre || 'N/A'}</span>
            </div>
          </div>

          {turnoCerrado ? (
            <CAlert color="danger" className="small py-2">
              <strong>Acción Bloqueada (RN-MCA-06):</strong> El turno de este agente bancario ya ha sido cerrado.
              No está permitido anular transacciones de turnos liquidados.
            </CAlert>
          ) : (
            <CAlert color="warning" className="small py-2">
              <strong>Reversión Doble Automática:</strong> Al anular este movimiento, el sistema revertirá simultáneamente el saldo en la cuenta POS y en el efectivo del cajón. Esta acción queda auditada permanentemente.
            </CAlert>
          )}

          {errorMsg && (
            <CAlert color="danger" className="small py-2">
              {errorMsg}
            </CAlert>
          )}

          <div className="mb-2">
            <CFormLabel className="fw-semibold">
              Motivo de Anulación (*) <small className="text-muted">(Mínimo 10 caracteres)</small>
            </CFormLabel>
            <CFormTextarea
              rows={3}
              placeholder="Explique detalladamente el motivo de la anulación (ej: Error de digitación en voucher, transacción cancelada en ventanilla...)"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              disabled={procesando || turnoCerrado}
              required
            />
            <div className="text-end text-muted small mt-1">
              {motivo.trim().length}/10 caracteres mínimos
            </div>
          </div>
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={handleClose} disabled={procesando}>
            Cancelar
          </CButton>
          <CButton
            type="submit"
            color="danger"
            disabled={procesando || turnoCerrado || motivo.trim().length < 10}
            className="d-flex align-items-center"
          >
            {procesando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Anulando...
              </>
            ) : (
              <>
                <CIcon icon={cilBan} className="me-2" />
                Confirmar Anulación
              </>
            )}
          </CButton>
        </CModalFooter>
      </CForm>
    </CModal>
  )
}

ModalAnularMovimientoAgente.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  movimiento: PropTypes.object,
  agente: PropTypes.object,
  token: PropTypes.string.isRequired,
  onAnulacionExitosa: PropTypes.func.isRequired,
}

export default ModalAnularMovimientoAgente
