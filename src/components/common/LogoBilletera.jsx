import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import CIcon from '@coreui/icons-react'
import { cilWallet } from '@coreui/icons'

// Presets SVG en Data URI de billeteras líderes peruanas (0ms, vectoriales, sin dependencias externas)
export const BILLETERA_PRESETS = {
  YAPE: {
    nombre: 'YAPE',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23742284"/><path d="M32 30 L46 54 L46 72 L54 72 L54 54 L68 30 L58 30 L50 46 L42 30 Z" fill="white"/><circle cx="50" cy="30" r="4" fill="%2300D4B2"/></svg>',
    color: '#742284',
  },
  PLIN: {
    nombre: 'PLIN',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2300A8F3"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="white" text-anchor="middle">plin</text></svg>',
    color: '#00A8F3',
  },
  BIM: {
    nombre: 'BIM',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23F7B500"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="32" fill="%23222222" text-anchor="middle">bim</text></svg>',
    color: '#F7B500',
  },
  AGORA: {
    nombre: 'AGORA',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%230055A5"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="28" fill="%23FFD100" text-anchor="middle">agora</text></svg>',
    color: '#0055A5',
  },
  TUNKI: {
    nombre: 'TUNKI',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23FF6600"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="26" fill="white" text-anchor="middle">tunki</text></svg>',
    color: '#FF6600',
  },
}

export const getPresetLogoByNombre = (nombre = '') => {
  if (!nombre) return null
  const clean = nombre.trim().toUpperCase()
  for (const [key, preset] of Object.entries(BILLETERA_PRESETS)) {
    if (clean.includes(key)) {
      return preset.url
    }
  }
  return null
}

const LogoBilletera = ({
  src = null,
  nombre = '',
  size = 32,
  className = '',
  style = {},
  showBorder = true,
}) => {
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    setHasError(false)
  }, [src, nombre])

  // Determinar la mejor fuente de imagen:
  // 1. Si hay `src` y no ha fallado, usar `src`.
  // 2. Si `src` está ausente o falló la carga remota, buscar preset automático por `nombre`.
  const presetUrl = getPresetLogoByNombre(nombre)
  const imageSource = (!hasError && src) ? src : presetUrl

  if (!imageSource) {
    const iniciales = (nombre || 'B').trim().substring(0, 2).toUpperCase()
    return (
      <div
        className={`d-inline-flex align-items-center justify-content-center rounded-circle bg-secondary bg-opacity-25 text-primary fw-bold ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          fontSize: `${Math.max(10, Math.floor(size * 0.38))}px`,
          flexShrink: 0,
          ...style,
        }}
        title={nombre || 'Billetera Digital'}
      >
        {iniciales || <CIcon icon={cilWallet} size="sm" />}
      </div>
    )
  }

  return (
    <div
      className={`d-inline-flex align-items-center justify-content-center rounded-circle bg-white ${
        showBorder ? 'border shadow-sm' : ''
      } p-1 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        flexShrink: 0,
        overflow: 'hidden',
        ...style,
      }}
      title={nombre || 'Billetera Digital'}
    >
      <img
        src={imageSource}
        alt={nombre || 'Billetera'}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
        }}
        onError={() => setHasError(true)}
      />
    </div>
  )
}

LogoBilletera.propTypes = {
  src: PropTypes.string,
  nombre: PropTypes.string,
  size: PropTypes.number,
  className: PropTypes.string,
  style: PropTypes.object,
  showBorder: PropTypes.bool,
}

export default LogoBilletera
