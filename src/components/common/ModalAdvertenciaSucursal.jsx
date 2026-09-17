import React from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilWarning } from '@coreui/icons'

const ModalAdvertenciaSucursal = ({ 
  visible, 
  setVisible,
  titulo = 'Atención: Sucursal requerida',
  subtitulo = 'Debe seleccionar una sucursal de origen',
  mensaje = 'Por favor diríjase a la barra superior de la pantalla y seleccione la sucursal de trabajo actual dando clic en el indicador de <strong>Sucursal</strong>.'
}) => {
  return (
    <CModal visible={visible} onClose={() => setVisible(false)} alignment="center">
      <CModalHeader className="bg-warning text-dark border-0">
        <CModalTitle className="d-flex align-items-center fw-bold">
          <CIcon icon={cilWarning} size="xl" className="me-2" />
          {titulo}
        </CModalTitle>
      </CModalHeader>
      <CModalBody className="text-center py-4">
        <h5 className="mb-3 fw-bold">{subtitulo}</h5>
        <p className="text-medium-emphasis mb-0" dangerouslySetInnerHTML={{ __html: mensaje }} />
      </CModalBody>
      <CModalFooter className="border-0 justify-content-center">
        <CButton color="dark" onClick={() => setVisible(false)}>
          Entendido
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ModalAdvertenciaSucursal
