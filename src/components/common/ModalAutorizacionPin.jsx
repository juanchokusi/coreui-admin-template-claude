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
  CFormInput,
  CFormLabel,
  CSpinner,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilWarning, cilCheckCircle } from '@coreui/icons'

import { useSession } from '../../hooks/useSession'
import { mensajeriaService } from '../../services/mensajeriaService'

/**
 * Modal reusable para validación y consumo de Códigos PIN de Autorización (MOD-19)
 */
export const ModalAutorizacionPin = ({
  visible,
  onClose,
  onAuthorized,
  accionEsperada = 'GENERICO',
  titulo = 'Autorización de Supervisor Requerida',
  descripcion = 'Esta acción requiere un código PIN de 6 caracteres emitido por tu supervisor.',
  referencia = null,
  idCaja = null,
}) => {
  const { token } = useSession()

  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  const handlePinChange = (e) => {
    // Solo permitir letras y números, forzar mayúsculas y truncar a 6 caracteres
    const val = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6)
    setPin(val)
    if (errorMsg) setErrorMsg(null)
  }

  const handleValidar = async (e) => {
    e.preventDefault()
    if (!pin || pin.length !== 6) {
      setErrorMsg('El código de autorización debe contener exactamente 6 caracteres.')
      return
    }

    setLoading(true)
    setErrorMsg(null)

    try {
      const res = await mensajeriaService.validarYConsumirPin(token, {
        codigo: pin,
        accion_esperada: accionEsperada,
        id_caja: idCaja,
        referencia: referencia,
      })

      // Limpiar y notificar éxito al componente padre
      setPin('')
      if (onAuthorized) {
        onAuthorized(pin, res)
      }
      onClose()
    } catch (err) {
      setErrorMsg(err.message || 'Código de autorización inválido o expirado.')
    } finally {
      setLoading(false)
    }
  }

  const handleModalClose = () => {
    setPin('')
    setErrorMsg(null)
    onClose()
  }

  return (
    <CModal visible={visible} onClose={handleModalClose} alignment="center" backdrop="static">
      <CModalHeader className="bg-warning-subtle text-warning-emphasis border-warning-subtle">
        <CModalTitle className="fs-5 d-flex align-items-center">
          <CIcon icon={cilLockLocked} className="me-2 text-warning" />
          {titulo}
        </CModalTitle>
      </CModalHeader>

      <CForm onSubmit={handleValidar}>
        <CModalBody className="p-4">
          <p className="text-body-secondary small mb-3">{descripcion}</p>

          {referencia && (
            <div className="alert alert-secondary py-2 px-3 small mb-3">
              <strong>Referencia:</strong> {referencia}
            </div>
          )}

          {errorMsg && (
            <CAlert color="danger" className="py-2 px-3 small d-flex align-items-center">
              <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
              <div>{errorMsg}</div>
            </CAlert>
          )}

          <div className="mb-3 text-center">
            <CFormLabel className="fw-semibold small mb-2 d-block">
              Ingresa el Código PIN (6 caracteres):
            </CFormLabel>
            <div className="d-flex justify-content-center">
              <CFormInput
                type="text"
                autoFocus
                placeholder="EJ: 7K8B9X"
                value={pin}
                onChange={handlePinChange}
                maxLength={6}
                className="text-center font-monospace fw-bold fs-3 text-primary shadow-sm"
                style={{
                  maxWidth: '220px',
                  letterSpacing: '6px',
                  textTransform: 'uppercase',
                }}
                disabled={loading}
                required
              />
            </div>
            <div className="form-text small mt-2">
              Revisa tu bandeja de mensajes en el menú superior para ver tus códigos activos.
            </div>
          </div>
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" onClick={handleModalClose} disabled={loading}>
            Cancelar
          </CButton>
          <CButton
            type="submit"
            color="primary"
            disabled={loading || pin.length !== 6}
            className="px-4 fw-semibold"
          >
            {loading ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Validando...
              </>
            ) : (
              <>
                <CIcon icon={cilCheckCircle} className="me-2" />
                Autorizar
              </>
            )}
          </CButton>
        </CModalFooter>
      </CForm>
    </CModal>
  )
}

ModalAutorizacionPin.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onAuthorized: PropTypes.func.isRequired,
  accionEsperada: PropTypes.string,
  titulo: PropTypes.string,
  descripcion: PropTypes.string,
  referencia: PropTypes.string,
  idCaja: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
}

export default ModalAutorizacionPin
