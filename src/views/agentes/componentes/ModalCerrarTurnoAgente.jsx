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
  CFormTextarea,
  CAlert,
  CSpinner,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilCheckCircle, cilWarning, cilBank, cilCash, cilCreditCard } from '@coreui/icons'
import { agenteBancarioService } from '../../../services/agenteBancarioService'

const ModalCerrarTurnoAgente = ({
  visible,
  onClose,
  agente,
  token,
  onCierreExitoso,
}) => {
  const [saldoCuentaFinal, setSaldoCuentaFinal] = useState('0.00')
  const [saldoEfectivoFinal, setSaldoEfectivoFinal] = useState('0.00')
  const [observaciones, setObservaciones] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const saldoCuentaEsperado = Number(agente?.saldo_cuenta_actual || 0)
  const saldoEfectivoEsperado = Number(agente?.saldo_efectivo_actual || 0)

  useEffect(() => {
    if (agente) {
      setSaldoCuentaFinal(saldoCuentaEsperado.toFixed(2))
      setSaldoEfectivoFinal(saldoEfectivoEsperado.toFixed(2))
      setObservaciones('')
      setErrorMsg('')
    }
  }, [agente, visible, saldoCuentaEsperado, saldoEfectivoEsperado])

  const handleClose = () => {
    setErrorMsg('')
    onClose()
  }

  const formatMoneda = (val) => {
    const num = Number(val) || 0
    return `S/. ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const cuentaFinalNum = parseFloat(saldoCuentaFinal) || 0
  const efectivoFinalNum = parseFloat(saldoEfectivoFinal) || 0

  const difCuenta = cuentaFinalNum - saldoCuentaEsperado
  const difEfectivo = efectivoFinalNum - saldoEfectivoEsperado

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (!agente || !agente.id_turno_agente) {
      setErrorMsg('No se detectó un turno activo para cerrar.')
      return
    }

    if (isNaN(cuentaFinalNum)) {
      setErrorMsg('El saldo de cuenta contado debe ser un número válido.')
      return
    }

    if (isNaN(efectivoFinalNum)) {
      setErrorMsg('El saldo de efectivo contado debe ser un número válido.')
      return
    }

    setProcesando(true)

    try {
      const res = await agenteBancarioService.cerrarTurnoAgente(
        token,
        agente.id_turno_agente,
        cuentaFinalNum,
        efectivoFinalNum,
        observaciones.trim()
      )

      handleClose()
      if (onCierreExitoso) {
        onCierreExitoso(res)
      }
    } catch (err) {
      console.error('Error al cerrar turno de agente:', err)
      setErrorMsg(err.message || 'Error al intentar cerrar el turno.')
    } finally {
      setProcesando(false)
    }
  }

  if (!agente) return null

  return (
    <CModal visible={visible} onClose={handleClose} backdrop="static" alignment="center">
      <CModalHeader className="bg-dark text-white">
        <CModalTitle className="h6 mb-0 d-flex align-items-center">
          <CIcon icon={cilLockLocked} className="me-2" />
          Cierre de Turno y Arqueo - Agente Bancario
        </CModalTitle>
      </CModalHeader>

      <CForm onSubmit={handleSubmit}>
        <CModalBody>
          <div className="bg-light p-3 rounded border mb-3">
            <div className="d-flex align-items-center mb-1">
              <CIcon icon={cilBank} className="me-2 text-primary" />
              <strong>{agente.nombre_agente}</strong>
            </div>
            <div className="text-muted small">
              Banco: <strong>{agente.banco_abreviatura || agente.banco_nombre}</strong> | Cuenta:{' '}
              <span className="font-monospace">{agente.numero_cuenta}</span>
            </div>
            <div className="text-muted small mt-1">
              Turno #{agente.id_turno_agente} abierto el {agente.fecha_apertura ? new Date(agente.fecha_apertura).toLocaleString('es-PE') : '---'}
            </div>
          </div>

          <CAlert color="info" className="py-2 small">
            Ingrese el saldo final arrojado por el reporte de cierre del POS y el efectivo contado físicamente en el cajón para el arqueo.
          </CAlert>

          {errorMsg && (
            <CAlert color="danger" className="py-2 small">
              {errorMsg}
            </CAlert>
          )}

          {/* Arqueo de Saldo en Cuenta POS */}
          <div className="card mb-3 p-2 bg-light border">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <CFormLabel className="fw-semibold mb-0">
                <CIcon icon={cilCreditCard} className="me-1 text-primary" />
                Saldo en Cuenta POS (Reporte Cierre POS)
              </CFormLabel>
              <span className="small text-muted">
                Esperado: <strong>{formatMoneda(saldoCuentaEsperado)}</strong>
              </span>
            </div>
            <div className="input-group input-group-sm mb-1">
              <span className="input-group-text bg-white fw-bold">S/.</span>
              <CFormInput
                type="number"
                step="0.01"
                value={saldoCuentaFinal}
                onChange={(e) => setSaldoCuentaFinal(e.target.value)}
                disabled={procesando}
                required
                className="fw-bold"
              />
            </div>
            <div className="d-flex justify-content-between align-items-center">
              <span className="small text-muted">Diferencia Cuenta:</span>
              {Math.abs(difCuenta) < 0.01 ? (
                <CBadge color="success">Cuadrado (S/. 0.00)</CBadge>
              ) : difCuenta > 0 ? (
                <CBadge color="primary">Sobrante: +{formatMoneda(difCuenta)}</CBadge>
              ) : (
                <CBadge color="danger">Faltante: {formatMoneda(difCuenta)}</CBadge>
              )}
            </div>
          </div>

          {/* Arqueo de Saldo en Efectivo */}
          <div className="card mb-3 p-2 bg-light border">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <CFormLabel className="fw-semibold mb-0">
                <CIcon icon={cilCash} className="me-1 text-success" />
                Saldo Efectivo Físico en Cajón (Arqueo)
              </CFormLabel>
              <span className="small text-muted">
                Esperado: <strong>{formatMoneda(saldoEfectivoEsperado)}</strong>
              </span>
            </div>
            <div className="input-group input-group-sm mb-1">
              <span className="input-group-text bg-white fw-bold">S/.</span>
              <CFormInput
                type="number"
                step="0.01"
                value={saldoEfectivoFinal}
                onChange={(e) => setSaldoEfectivoFinal(e.target.value)}
                disabled={procesando}
                required
                className="fw-bold"
              />
            </div>
            <div className="d-flex justify-content-between align-items-center">
              <span className="small text-muted">Diferencia Efectivo:</span>
              {Math.abs(difEfectivo) < 0.01 ? (
                <CBadge color="success">Cuadrado (S/. 0.00)</CBadge>
              ) : difEfectivo > 0 ? (
                <CBadge color="primary">Sobrante: +{formatMoneda(difEfectivo)}</CBadge>
              ) : (
                <CBadge color="danger">Faltante: {formatMoneda(difEfectivo)}</CBadge>
              )}
            </div>
          </div>

          {/* Observaciones de Cierre */}
          <div className="mb-2">
            <CFormLabel className="fw-semibold small">
              Observaciones del Cierre <span className="text-muted fw-normal">(Opcional)</span>
            </CFormLabel>
            <CFormTextarea
              rows={2}
              placeholder="Detalle sobre diferencias o incidencias durante el turno..."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              disabled={procesando}
              maxLength={200}
            />
          </div>
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={handleClose} disabled={procesando}>
            Cancelar
          </CButton>
          <CButton
            type="submit"
            color="dark"
            disabled={procesando}
            className="d-flex align-items-center"
          >
            {procesando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Cerrando Turno...
              </>
            ) : (
              <>
                <CIcon icon={cilLockLocked} className="me-2" />
                Confirmar Cierre de Turno
              </>
            )}
          </CButton>
        </CModalFooter>
      </CForm>
    </CModal>
  )
}

ModalCerrarTurnoAgente.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  agente: PropTypes.object,
  token: PropTypes.string.isRequired,
  onCierreExitoso: PropTypes.func.isRequired,
}

export default ModalCerrarTurnoAgente
