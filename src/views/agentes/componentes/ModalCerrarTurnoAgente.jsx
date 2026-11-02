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
  CInputGroup,
  CInputGroupText,
  CFormTextarea,
  CAlert,
  CSpinner,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilCheckCircle, cilWarning, cilBank, cilCash, cilCreditCard } from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import LogoEntidad from '../../../components/common/LogoEntidad'
import { formatATM, formatMoneyDivisa } from '../../../utils/validaciones'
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

  const prefixMoneda = agente?.moneda === 'USD' ? '$ ' : 'S/. '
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

  const handleCuentaChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setSaldoCuentaFinal('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setSaldoCuentaFinal(numericValue)
    }
    if (errorMsg) setErrorMsg('')
  }

  const handleEfectivoChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setSaldoEfectivoFinal('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setSaldoEfectivoFinal(numericValue)
    }
    if (errorMsg) setErrorMsg('')
  }

  const formatMoneda = (val) => {
    return formatMoneyDivisa(val, agente?.moneda || 'PEN')
  }

  const cuentaFinalNum = parseFloat(saldoCuentaFinal || '0')
  const efectivoFinalNum = parseFloat(saldoEfectivoFinal || '0')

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

  const simboloMoneda = agente.moneda === 'USD' ? '$' : 'S/.'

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
          {/* Card Info Agente con CardGenerico y LogoEntidad */}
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
                  <CBadge color="secondary" className="ms-2">
                    {agente.banco_abreviatura || agente.banco_nombre}
                  </CBadge>
                </div>
                <div className="text-body-secondary small mt-1">
                  Cuenta: <span className="font-monospace text-body fw-semibold">{agente.numero_cuenta}</span>
                  {agente.sucursal_nombre && (
                    <span className="ms-2">| Sede: <span className="text-body">{agente.sucursal_nombre}</span></span>
                  )}
                </div>
                <div className="text-body-secondary small mt-1">
                  Turno #{agente.id_turno_agente} abierto el {agente.fecha_apertura ? new Date(agente.fecha_apertura).toLocaleString('es-PE') : '---'}
                </div>
              </div>
            </div>
          </CardGenerico>

          <CAlert color="info" className="py-2 small">
            Ingrese el saldo final arrojado por el reporte de cierre del POS y el efectivo contado físicamente en el cajón para el arqueo.
          </CAlert>

          {errorMsg && (
            <CAlert color="danger" dismissible onClose={() => setErrorMsg('')} className="py-2 small">
              {errorMsg}
            </CAlert>
          )}

          {/* Arqueo de Saldo en Cuenta POS */}
          <CardGenerico className="mb-3 p-3 border-secondary-subtle">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <CFormLabel className="fw-semibold mb-0 d-flex align-items-center">
                <CIcon icon={cilCreditCard} className="me-2 text-primary" />
                <span>Saldo en Cuenta POS (Reporte Cierre POS)</span>
              </CFormLabel>
              <span className="small text-body-secondary">
                Esperado: <strong className="text-body">{formatMoneda(saldoCuentaEsperado)}</strong>
              </span>
            </div>
            <CFormInput
              type="text"
              inputMode="numeric"
              value={formatATM(saldoCuentaFinal, prefixMoneda)}
              onChange={handleCuentaChange}
              placeholder={`${prefixMoneda}0.00`}
              disabled={procesando}
              required
              className="fs-5 fw-bold text-body text-end font-monospace mb-2"
            />
            <div className="d-flex justify-content-between align-items-center">
              <span className="small text-body-secondary">Diferencia Cuenta:</span>
              {Math.abs(difCuenta) < 0.01 ? (
                <CBadge color="success">Cuadrado ({formatMoneda(0)})</CBadge>
              ) : difCuenta > 0 ? (
                <CBadge color="primary">Sobrante: +{formatMoneda(difCuenta)}</CBadge>
              ) : (
                <CBadge color="danger">Faltante: {formatMoneda(difCuenta)}</CBadge>
              )}
            </div>
          </CardGenerico>

          {/* Arqueo de Saldo en Efectivo */}
          <CardGenerico className="mb-3 p-3 border-secondary-subtle">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <CFormLabel className="fw-semibold mb-0 d-flex align-items-center">
                <CIcon icon={cilCash} className="me-2 text-success" />
                <span>Saldo Efectivo Físico en Cajón (Arqueo)</span>
              </CFormLabel>
              <span className="small text-body-secondary">
                Esperado: <strong className="text-body">{formatMoneda(saldoEfectivoEsperado)}</strong>
              </span>
            </div>
            <CFormInput
              type="text"
              inputMode="numeric"
              value={formatATM(saldoEfectivoFinal, prefixMoneda)}
              onChange={handleEfectivoChange}
              placeholder={`${prefixMoneda}0.00`}
              disabled={procesando}
              required
              className="fs-5 fw-bold text-body text-end font-monospace mb-2"
            />
            <div className="d-flex justify-content-between align-items-center">
              <span className="small text-body-secondary">Diferencia Efectivo:</span>
              {Math.abs(difEfectivo) < 0.01 ? (
                <CBadge color="success">Cuadrado ({formatMoneda(0)})</CBadge>
              ) : difEfectivo > 0 ? (
                <CBadge color="primary">Sobrante: +{formatMoneda(difEfectivo)}</CBadge>
              ) : (
                <CBadge color="danger">Faltante: {formatMoneda(difEfectivo)}</CBadge>
              )}
            </div>
          </CardGenerico>

          {/* Observaciones de Cierre */}
          <div className="mb-2">
            <CFormLabel className="fw-semibold small">
              Observaciones del Cierre <span className="text-body-secondary fw-normal">(Opcional)</span>
            </CFormLabel>
            <CFormTextarea
              rows={2}
              placeholder="Detalle sobre diferencias o incidencias durante el turno..."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              disabled={procesando}
              maxLength={200}
              className="text-body"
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
