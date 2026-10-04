import React from 'react'
import { CButton, CTooltip } from '@coreui/react'
import CIcon from '@coreui/icons-react'

/**
 * Componente genérico para renderizar un grupo de botones de acción en tablas.
 *
 * @param {Array} acciones - Arreglo de objetos con la configuración de cada acción:
 *                           { id, icono, color, title, onClick }
 * @param {Object} rowData - Los datos de la fila actual para pasar al onClick.
 * @param {Number} maxColumnas - (Opcional) Número máximo de columnas para organizar los botones en grid (ej: 2).
 */
const GrupoBotonesAccion = ({ acciones = [], rowData, maxColumnas }) => {
  const containerClass = maxColumnas ? 'd-grid gap-1 justify-content-center' : 'd-flex flex-wrap gap-1'
  const containerStyle = maxColumnas ? { gridTemplateColumns: `repeat(${maxColumnas}, max-content)` } : {}

  return (
    <div className={containerClass} style={containerStyle}>
      {acciones.map((accion) => {
        if (typeof accion.show === 'function' && !accion.show(rowData)) return null;
        
        return (
          <CTooltip key={accion.id} content={accion.title} placement="top">
            <CButton
              color={accion.color || 'primary'}
              variant="ghost"
              size="sm"
              onClick={() => accion.onClick && accion.onClick(rowData)}
              className="p-2 m-0 d-flex align-items-center justify-content-center"
            >
              <CIcon icon={accion.icono} />
            </CButton>
          </CTooltip>
        )
      })}
    </div>
  )
}

export default GrupoBotonesAccion
