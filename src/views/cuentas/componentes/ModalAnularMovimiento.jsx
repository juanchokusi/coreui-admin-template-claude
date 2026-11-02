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
import { cilWarning, cilBan } from '@coreui/icons'
import { cuentasEmpresaService } from '../../../services/cuentasEmpresaService'

const ModalAnularMovimiento = ({
  visible,
  onClose,
  movimiento,
  simboloMoneda,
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
      await cuentasEmpresaService.anularMovimientoCuenta(
        token,
        movimiento.id_transaccion_cuenta,
        motivo.trim()
      )

      handleClose()
      if (onAnulacionExitosa) {
        onAnulacionExitosa()
      }
    } catch (err) {
      console.error('Error al anular movimiento:', err)
      setErrorMsg(err.message || 'Error al intentar anular el movimiento.')
    } finally {
      setProcesando(false)
    }
  }

  if (!movimiento) return null

  const montoDisplay =
    movimiento.naturaleza === 'INGRESO' ? movimiento.monto_ing : movimiento.monto_sal

  return (
    <CModal visible={visible} onClose={handleClose} backdrop="static">
      <CModalHeader className="bg-danger text-white">
        <CModalTitle className="h6 mb-0 d-flex align-items-center">
          <CIcon icon={cilWarning} className="me-2" />
          Anulación de Transacción Bancaria
        </CModalTitle>
      </CModalHeader>

      <CForm onSubmit={handleAnular}>
        <CModalBody>
          <div className="bg-body-secondary p-3 rounded border mb-3">
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Operación:</span>
              <strong className="text-body">{movimiento.tipo_transaccion_nombre}</strong>
            </div>
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Naturaleza:</span>
              <span className={movimiento.naturaleza === 'INGRESO' ? 'text-success fw-bold' : 'text-danger fw-bold'}>
                {movimiento.naturaleza}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-1">
              <span className="text-muted">Monto:</span>
              <strong className="text-body">
                {simboloMoneda} {Number(montoDisplay || 0).toFixed(2)}
              </strong>
            </div>
            {movimiento.nro_operacion && (
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Voucher:</span>
                <span className="font-monospace text-body">{movimiento.nro_operacion}</span>
              </div>
            )}
            <div className="d-flex justify-content-between">
              <span className="text-muted">Registrado por:</span>
              <span className="text-body">{movimiento.empleado_nombre || 'N/A'}</span>
            </div>
          </div>

          <CAlert color="warning" className="small py-2">
            <strong>Atención:</strong> Al anular este movimiento, el sistema revertirá automáticamente el saldo en la cuenta empresa. Esta acción no se puede deshacer.
          </CAlert>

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
              placeholder="Explique el motivo de la anulación (ej: Error de digitación en el voucher, monto incorrecto...)"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              disabled={procesando}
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
            disabled={procesando || motivo.trim().length < 10}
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

ModalAnularMovimiento.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  movimiento: PropTypes.object,
  simboloMoneda: PropTypes.string,
  token: PropTypes.string.isRequired,
  onAnulacionExitosa: PropTypes.func.isRequired,
}

export default ModalAnularMovimiento
