import React from 'react'
import UserProfile from './UserProfile'

import { CCard, CCardBody, CCardHeader, CCol, CRow } from '@coreui/react'

const Blank = () => {
  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader>
            <strong>Perfil de Usuario</strong>
          </CCardHeader>
          <CCardBody>
            <UserProfile />
            <p className="text-body-secondary">
              Esta es una página limpia y lista para que construyas tus propios componentes de
              React.
            </p>
          </CCardBody>
        </CCard>
      </CCol>
    </CRow>
  )
}

export default Blank
