import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormInput,
  CFormLabel,
  CAlert,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPencil, cilCheckCircle, cilWarning, cilCash } from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import { cajaService } from '../../../services/cajaService'
import { formatATM, formatMoneySoles } from '../../../utils/validaciones'

const ModalEditarLimiteGaveta = ({
  visible,
  setVisible,
  sucursal = null,
  onLimiteActualizado = null,
  token,
}) => {
  const [monto, setMonto] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    if (visible && sucursal) {
      const valorInicial = sucursal.limite_efectivo_gaveta || 5000.00
      setMonto(Number(valorInicial).toFixed(2))
      setErrorMsg(null)
    }
  }, [visible, sucursal])

  const handleInputChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    if (rawVal === '') {
      setMonto('')
    } else {
      const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
      setMonto(numericValue)
    }
  }

  const handleGuardar = async () => {
    setErrorMsg(null)
    const valorNumerico = parseFloat(monto || '0')

    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      setErrorMsg('El techo máximo de efectivo debe ser un monto positivo mayor a S/ 0.00.')
      return
    }

    setGuardando(true)
    try {
      const res = await cajaService.actualizarLimiteGavetaSucursal(
        token,
        sucursal.id_sucursal,
        valorNumerico
      )

      if (res && res.exito) {
        if (onLimiteActualizado) {
          onLimiteActualizado(sucursal.id_sucursal, valorNumerico)
        }
        setVisible(false)
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo actualizar el techo de gaveta.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error de comunicación al actualizar el límite.')
    } finally {
      setGuardando(false)
    }
  }

  if (!sucursal) return null

  return (
    <CModal visible={visible} onClose={() => !guardando && setVisible(false)} backdrop="static" alignment="center">
      <CModalHeader closeButton={!guardando}>
        <CModalTitle className="d-flex align-items-center gap-2 fs-6 fw-bold">
          <CIcon icon={cilPencil} className="text-primary" />
          Configurar Techo Máximo de Gaveta
        </CModalTitle>
      </CModalHeader>

      <CModalBody>
        <CardGenerico className="border-0 bg-body-tertiary mb-3 p-3">
          <div className="d-flex align-items-center gap-2 mb-1">
            <CIcon icon={cilCash} className="text-primary" />
            <span className="fw-semibold text-body">{sucursal.nombre_sucursal}</span>
          </div>
          <div className="small text-body-secondary">
            Límite actual: <strong>{formatMoneySoles(sucursal.limite_efectivo_gaveta || 5000)}</strong>
          </div>
        </CardGenerico>

        {errorMsg && (
          <CAlert color="danger" className="d-flex align-items-center gap-2 py-2 small mb-3">
            <CIcon icon={cilWarning} className="flex-shrink-0" />
            <div>{errorMsg}</div>
          </CAlert>
        )}

        <div className="mb-3">
          <CFormLabel className="fw-semibold small text-body-secondary">
            Nuevo Límite Máximo en Gaveta (Soles) *
          </CFormLabel>
          <div className="input-group">
            <span className="input-group-text bg-body-secondary text-body fw-bold">S/</span>
            <CFormInput
              type="text"
              inputMode="numeric"
              value={formatATM(monto, '')}
              onChange={handleInputChange}
              disabled={guardando}
              className="fw-bold fs-5 text-end text-primary"
              autoFocus
            />
          </div>
          <div className="form-text small text-body-secondary mt-1">
            Cuando el saldo de efectivo en gaveta alcance el 70% se emitirá advertencia amarilla 🟡, y al superar el 100% se activará alerta crítica roja 🔴 (RN-TOR-01).
          </div>
        </div>
      </CModalBody>

      <CModalFooter>
        <CButton color="secondary" variant="ghost" onClick={() => setVisible(false)} disabled={guardando}>
          Cancelar
        </CButton>
        <CButton color="primary" onClick={handleGuardar} disabled={guardando}>
          {guardando ? (
            <>
              <CSpinner size="sm" className="me-2" />
              Guardando...
            </>
          ) : (
            <>
              <CIcon icon={cilCheckCircle} className="me-1" />
              Guardar Techo
            </>
          )}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

ModalEditarLimiteGaveta.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  sucursal: PropTypes.shape({
    id_sucursal: PropTypes.number,
    nombre_sucursal: PropTypes.string,
    limite_efectivo_gaveta: PropTypes.number,
  }),
  onLimiteActualizado: PropTypes.func,
  token: PropTypes.string.isRequired,
}

export default ModalEditarLimiteGaveta
