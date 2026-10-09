import React from 'react'
import CardGenerico from './CardGenerico'

/**
 * Componente FilaExpandibleGenerica
 * 
 * Envoltura estandarizada para el contenido de las filas expandibles (expandableRowsComponent)
 * de react-data-table-component. Asegura que el fondo sea compatible con el tema oscuro
 * y mantiene un padding y borde inferior consistente en todas las tablas del sistema.
 */
const FilaExpandibleGenerica = ({ children, className = '', ...props }) => {
  return (
    <CardGenerico 
      className={`p-3 border-0 border-bottom rounded-0 ${className}`} 
      {...props}
    >
      {children}
    </CardGenerico>
  )
}

export default FilaExpandibleGenerica
