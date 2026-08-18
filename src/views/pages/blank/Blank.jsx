import React from 'react'
import UserProfile from './UserProfile'

import { CCard, CCardBody, CCardHeader, CCol, CRow } from '@coreui/react'

const Blank = () => {
  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader>
            <strong>Página en Blanco</strong>
          </CCardHeader>
          <CCardBody>
            <UserProfile name="Juancho Kusi" role="Desarrollador React duque"/>
            <UserProfile name="Juancho Kusi" role="Desarrollador React duque2"/>
            <p className="text-body-secondary">
              Esta es una página limpia y lista para que construyas tus propios componentes de React.
            </p>
          </CCardBody>
        </CCard>
      </CCol>
    </CRow>
  )
}

export default Blank
