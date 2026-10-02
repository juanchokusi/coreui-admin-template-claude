import React, { useState } from 'react'
import {
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CFormSelect,
  CRow,
} from '@coreui/react'
import { useSelector, useDispatch } from 'react-redux'
import { themeService } from '../../../services/themeService'
import { useSession } from '../../../hooks/useSession'

const Profile = () => {
  const dispatch = useDispatch()
  const { themeSlug } = useSelector((state) => state)
  const session = useSession()
  const [selectedTheme, setSelectedTheme] = useState(themeSlug || 'default')

  const bootswatchThemes = [
    { value: 'default', label: 'Tema de la Sucursal (Default)' },
    { value: 'cosmo', label: 'Cosmo' },
    { value: 'flatly', label: 'Flatly' },
    { value: 'journal', label: 'Journal' },
    { value: 'litera', label: 'Litera' },
    { value: 'lumen', label: 'Lumen' },
    { value: 'lux', label: 'Lux' },
    { value: 'minty', label: 'Minty' },
    { value: 'pulse', label: 'Pulse' },
    { value: 'quartz', label: 'Quartz' },
    { value: 'simplex', label: 'Simplex' },
    { value: 'sketchy', label: 'Sketchy' },
    { value: 'solar', label: 'Solar' },
    { value: 'yeti', label: 'Yeti' },
    { value: 'zephyr', label: 'Zephyr' },
  ]

  const handleThemeChange = (e) => {
    const newTheme = e.target.value
    setSelectedTheme(newTheme)
    
    // Si elige default, guardamos null (significa que usaremos el de la sucursal)
    dispatch({ type: 'set', themeSlug: newTheme === 'default' ? null : newTheme })
    
    // Guardar en localStorage
    if (session?.id_empleado) {
      if (newTheme === 'default') {
        localStorage.removeItem(`theme_override_${session.id_empleado}`)
      } else {
        localStorage.setItem(`theme_override_${session.id_empleado}`, newTheme)
      }
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader>
            <strong>Perfil del Usuario</strong>
          </CCardHeader>
          <CCardBody>
            <p><strong>Nombres:</strong> {session?.nombres} {session?.apellidos}</p>
            <p><strong>Rol:</strong> {session?.rol}</p>
            <p><strong>Sucursal Activa:</strong> {session?.sucursal || 'Ninguna'}</p>

            <hr />
            <h5>Preferencias de Interfaz</h5>
            <div className="mb-3">
              <label>Seleccionar Tema Visual</label>
              <CFormSelect value={selectedTheme} onChange={handleThemeChange}>
                {bootswatchThemes.map((theme) => (
                  <option key={theme.value} value={theme.value}>
                    {theme.label}
                  </option>
                ))}
              </CFormSelect>
              <small className="text-muted">
                Este tema sobrescribirá el tema predeterminado de tu sucursal.
              </small>
            </div>
          </CCardBody>
        </CCard>
      </CCol>
    </CRow>
  )
}

export default Profile
