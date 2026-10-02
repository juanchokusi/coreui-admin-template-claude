import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CAvatar,
  CBadge,
  CDropdown,
  CDropdownDivider,
  CDropdownHeader,
  CDropdownItem,
  CDropdownMenu,
  CDropdownToggle,
} from '@coreui/react'
import {
  cilBell,
  cilCreditCard,
  cilCommentSquare,
  cilEnvelopeOpen,
  cilFile,
  cilLockLocked,
  cilSettings,
  cilTask,
  cilUser,
} from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import { authService } from './../../services/authService'
import avatar8 from './../../assets/images/avatars/8.jpg'
import { useSession } from '../../hooks/useSession'
import { ChangePasswordModal } from '../index'

const AppHeaderDropdown = () => {
  const navigate = useNavigate()
  const session = useSession()

  // Control de visibilidad del modal de contraseña
  const [modalPasswordVisible, setModalPasswordVisible] = useState(false)

  const handleLogout = async (e) => {
    e.preventDefault()
    // 1. Obtenemos el token directamente desde el Custom Hook
    const token = session.token
    if (token) {
      try {
        await authService.logout(token)
      } catch (err) {
        console.error('Error during logout:', err)
      }
    }
    // 2. Limpiamos sessionStorage y el estado interno mediante el Hook
    session.logoutSession()
    // Redirigir a login
    navigate('/login')
  }

  return (
    <CDropdown variant="nav-item">
      <CDropdownToggle placement="bottom-end" className="py-0 pe-0" caret={false}>
        <CAvatar src={session.foto_url || avatar8} size="md" />
      </CDropdownToggle>
      <CDropdownMenu className="pt-0" placement="bottom-end">
        <CDropdownHeader className="bg-body-secondary fw-semibold mb-2">
          {session.nombres} {session.apellidos}
        </CDropdownHeader>
        <CDropdownItem href="#">
          <CIcon icon={cilUser} className="me-2" />
          {session.rol}
          {/*           <CBadge color="info" className="ms-2">
            42
          </CBadge> */}
        </CDropdownItem>
        <CDropdownItem href="#">
          <CIcon icon={cilEnvelopeOpen} className="me-2" />
          Mensages
          <CBadge color="success" className="ms-2">
            42
          </CBadge>
        </CDropdownItem>
        {/*         <CDropdownItem href="#">
          <CIcon icon={cilTask} className="me-2" />
          Tasks
          <CBadge color="danger" className="ms-2">
            42
          </CBadge>
        </CDropdownItem>
        <CDropdownItem href="#">
          <CIcon icon={cilCommentSquare} className="me-2" />
          Comments
          <CBadge color="warning" className="ms-2">
            42
          </CBadge>
        </CDropdownItem> */}
        <CDropdownHeader className="bg-body-secondary fw-semibold my-2">Settings</CDropdownHeader>
        <CDropdownItem onClick={() => navigate('/profile')} style={{ cursor: 'pointer' }}>
          <CIcon icon={cilUser} className="me-2" />
          Perfil
        </CDropdownItem>
        <CDropdownItem onClick={() => setModalPasswordVisible(true)} style={{ cursor: 'pointer' }}>
          <CIcon icon={cilLockLocked} className="me-2" />
          Cambiar Contraseña
        </CDropdownItem>
        <CDropdownItem href="#">
          <CIcon icon={cilSettings} className="me-2" />
          Configuración
        </CDropdownItem>
        <CDropdownDivider />
        <CDropdownItem onClick={handleLogout} style={{ cursor: 'pointer' }}>
          <CIcon icon={cilLockLocked} className="me-2 text-danger" />
          <span className="text-danger fw-semibold">Cerrar Sesión</span>
        </CDropdownItem>
      </CDropdownMenu>

      <ChangePasswordModal
        visible={modalPasswordVisible}
        onClose={() => setModalPasswordVisible(false)}
        idEmpleado={session.id_empleado}
      />
    </CDropdown>
  )
}

export default AppHeaderDropdown
