import React from 'react'
import BuscadorCliente from './componentes/BuscadorCliente'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  CCloseButton,
  COffcanvasBody,
} from '@coreui/react'
import FormularioNuevaRemesa from './componentes/FormularioNuevaRemesa'

const PanelNuevaRemesa = ({ visible, setVisible, onGuardadoExitoso, idSucursalOrigen }) => {
  return (
    //offcanvas que hace: 1.aparece a la derecha 2.cambia el estado visible a false cuando se cierra 3.tiene un ancho del 50%
    <COffcanvas
      placement="end" // Esto hace que el panel aparezca a la derecha
      visible={visible}
      onHide={() => setVisible(false)} // Cuando se intenta ocultar (clic fuera o en la X), cambiamos el estado a false
      className="w-50" // Usamos una clase de utilidad para darle más ancho (50% de la pantalla)
    >
      <COffcanvasHeader>
        <COffcanvasTitle>Registrar Nuevo Giro</COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
      </COffcanvasHeader>

      <COffcanvasBody>
        <FormularioNuevaRemesa onGuardadoExitoso={onGuardadoExitoso} idSucursalOrigen={idSucursalOrigen} />
      </COffcanvasBody>
    </COffcanvas>
  )
}

export default PanelNuevaRemesa
