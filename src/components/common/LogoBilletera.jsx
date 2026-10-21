import React from 'react'
import PropTypes from 'prop-types'
import LogoEntidad, {
  BILLETERA_PRESETS,
  BANCO_PRESETS,
  getPresetLogoByNombre as getPresetLogoByNombreBase,
} from './LogoEntidad'

// Re-exportar presets para retrocompatibilidad total
export { BILLETERA_PRESETS, BANCO_PRESETS }

export const getPresetLogoByNombre = (nombre = '') => {
  return getPresetLogoByNombreBase(nombre, 'billetera')
}

/**
 * Componente envoltorio especializado para Billeteras Digitales.
 * Consume internamente LogoEntidad manteniendo 100% de retrocompatibilidad.
 */
const LogoBilletera = ({
  src = null,
  nombre = '',
  alt = '',
  size = 32,
  className = '',
  style = {},
  showBorder = false,
  variant = 'auto',
  shape = 'circle',
}) => {
  return (
    <LogoEntidad
      src={src}
      nombre={nombre}
      alt={alt}
      tipo="billetera"
      variant={variant}
      shape={shape}
      size={size}
      className={className}
      style={style}
      showBorder={showBorder}
    />
  )
}

LogoBilletera.propTypes = {
  src: PropTypes.string,
  nombre: PropTypes.string,
  alt: PropTypes.string,
  size: PropTypes.number,
  className: PropTypes.string,
  style: PropTypes.object,
  showBorder: PropTypes.bool,
  variant: PropTypes.oneOf(['auto', 'clean', 'badge']),
  shape: PropTypes.oneOf(['circle', 'rounded', 'square']),
}

export default LogoBilletera
