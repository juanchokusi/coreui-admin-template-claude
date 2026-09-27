import React, { useState } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormLabel,
  CFormInput,
  CButton,
  } from '@coreui/react'
import { employeeService } from '../services/employeeService'
import AutoDismissAlert from './common/AutoDismissAlert'

const ChangePasswordModal = ({ visible, onClose, idEmpleado }) => {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  const handleClose = () => {
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setSuccess('')
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setSaving(true)
    try {
      await employeeService.cambiarPassword(idEmpleado, newPassword)
      setSuccess('Contraseña actualizada con éxito.')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => {
        handleClose()
      }, 1500)
    } catch (err) {
      setError(err.message || 'Error al cambiar la contraseña.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <CModal visible={visible} onClose={handleClose} alignment="center">
      <CModalHeader>
        <CModalTitle>Cambiar mi Contraseña</CModalTitle>
      </CModalHeader>
      <CForm onSubmit={handleSubmit}>
        <CModalBody>
          {error && (
            <AutoDismissAlert color="danger" dismissible onClose={() => setError('')}>
              {error}
            </AutoDismissAlert>
          )}
          {success && <AutoDismissAlert color="success">{success}</AutoDismissAlert>}
          <div className="mb-3">
            <CFormLabel htmlFor="modalNewPassword">Nueva Contraseña</CFormLabel>
            <CFormInput
              type="password"
              id="modalNewPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              required
            />
          </div>
          <div className="mb-3">
            <CFormLabel htmlFor="modalConfirmPassword">Confirmar Nueva Contraseña</CFormLabel>
            <CFormInput
              type="password"
              id="modalConfirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita la nueva contraseña"
              required
            />
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" type="button" onClick={handleClose}>
            Cancelar
          </CButton>
          <CButton color="primary" type="submit" disabled={saving}>
            {saving ? 'Guardando...' : 'Cambiar Contraseña'}
          </CButton>
        </CModalFooter>
      </CForm>
    </CModal>
  )
}

ChangePasswordModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  idEmpleado: PropTypes.string,
}

export default ChangePasswordModal
