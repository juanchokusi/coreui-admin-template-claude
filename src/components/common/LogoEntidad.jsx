import React, { useState, useEffect, useMemo } from 'react'
import PropTypes from 'prop-types'
import CIcon from '@coreui/icons-react'
import { cilWallet, cilBank, cilGlobeAlt } from '@coreui/icons'

// ==============================================================================
// 1. PRESETS SVG EN DATA URI (0ms de latencia, vectoriales, sin fallos de red)
// ==============================================================================

export const BILLETERA_PRESETS = {
  YAPE: {
    nombre: 'YAPE',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23742284"/><path d="M32 30 L46 54 L46 72 L54 72 L54 54 L68 30 L58 30 L50 46 L42 30 Z" fill="white"/><circle cx="50" cy="30" r="4" fill="%2300D4B2"/></svg>',
    color: '#742284',
    textColor: '#ffffff',
  },
  PLIN: {
    nombre: 'PLIN',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2300A8F3"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="white" text-anchor="middle">plin</text></svg>',
    color: '#00A8F3',
    textColor: '#ffffff',
  },
  BIM: {
    nombre: 'BIM',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23F7B500"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="32" fill="%23222222" text-anchor="middle">bim</text></svg>',
    color: '#F7B500',
    textColor: '#222222',
  },
  AGORA: {
    nombre: 'AGORA',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%230055A5"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="28" fill="%23FFD100" text-anchor="middle">agora</text></svg>',
    color: '#0055A5',
    textColor: '#FFD100',
  },
  TUNKI: {
    nombre: 'TUNKI',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23FF6600"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="26" fill="white" text-anchor="middle">tunki</text></svg>',
    color: '#FF6600',
    textColor: '#ffffff',
  },
  SIP: {
    nombre: 'SIP',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%230D47A1"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="32" fill="white" text-anchor="middle">sip</text></svg>',
    color: '#0D47A1',
    textColor: '#ffffff',
  },
}

export const BANCO_PRESETS = {
  BCP: {
    nombre: 'BCP',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23002A8F"/><path d="M22 66 L38 34 L78 34 L62 66 Z" fill="%23FF7800" opacity="0.45"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="30" fill="white" text-anchor="middle">BCP</text></svg>',
    color: '#002A8F',
    textColor: '#ffffff',
  },
  BBVA: {
    nombre: 'BBVA',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23004481"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="24" fill="white" text-anchor="middle" letter-spacing="1">BBVA</text></svg>',
    color: '#004481',
    textColor: '#ffffff',
  },
  INTERBANK: {
    nombre: 'INTERBANK',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23009B3A"/><circle cx="50" cy="50" r="38" fill="%2300802E"/><text x="50" y="63" font-family="Arial,sans-serif" font-weight="900" font-size="30" fill="white" text-anchor="middle">IB</text></svg>',
    color: '#009B3A',
    textColor: '#ffffff',
  },
  SCOTIABANK: {
    nombre: 'SCOTIABANK',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23EC111A"/><text x="50" y="68" font-family="Arial,sans-serif" font-weight="900" font-size="52" fill="white" text-anchor="middle">S</text></svg>',
    color: '#EC111A',
    textColor: '#ffffff',
  },
  NACION: {
    nombre: 'BANCO DE LA NACIÓN',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23B3072A"/><text x="50" y="63" font-family="Arial,sans-serif" font-weight="900" font-size="32" fill="white" text-anchor="middle">BN</text></svg>',
    color: '#B3072A',
    textColor: '#ffffff',
  },
  BANBIF: {
    nombre: 'BANBIF',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2300A3E0"/><text x="50" y="61" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="white" text-anchor="middle">BanBif</text></svg>',
    color: '#00A3E0',
    textColor: '#ffffff',
  },
  PICHINCHA: {
    nombre: 'BANCO PICHINCHA',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23FFCC00"/><path d="M50 24 L72 68 L28 68 Z" fill="%23002F6C"/><text x="50" y="62" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="%23002F6C" text-anchor="middle">BP</text></svg>',
    color: '#FFCC00',
    textColor: '#002F6C',
  },
  MIBANCO: {
    nombre: 'MIBANCO',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2300843D"/><circle cx="50" cy="36" r="14" fill="%23FF7800"/><text x="50" y="70" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="white" text-anchor="middle">MB</text></svg>',
    color: '#00843D',
    textColor: '#ffffff',
  },
}

// ==============================================================================
// 2. HELPERS: DETECCIÓN Y GENERACIÓN DE COLORES DETERMINISTAS
// ==============================================================================

export const getPresetLogoByNombre = (nombre = '', tipo = 'auto') => {
  if (!nombre) return null
  const clean = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()

  // Buscar en billeteras
  if (tipo === 'billetera' || tipo === 'auto') {
    for (const [key, preset] of Object.entries(BILLETERA_PRESETS)) {
      if (clean.includes(key)) {
        return preset.url
      }
    }
  }

  // Buscar en bancos
  if (tipo === 'banco' || tipo === 'auto') {
    // Casos especiales de bancos peruanos
    if (clean.includes('BCP') || clean.includes('CREDITO')) return BANCO_PRESETS.BCP.url
    if (clean.includes('BBVA') || clean.includes('CONTINENTAL')) return BANCO_PRESETS.BBVA.url
    if (clean.includes('INTERBANK')) return BANCO_PRESETS.INTERBANK.url
    if (clean.includes('SCOTIABANK') || clean.includes('SCOTIA')) return BANCO_PRESETS.SCOTIABANK.url
    if (clean.includes('NACION') || clean.includes('BN')) return BANCO_PRESETS.NACION.url
    if (clean.includes('BANBIF') || clean.includes('BIF')) return BANCO_PRESETS.BANBIF.url
    if (clean.includes('PICHINCHA') || clean.includes('FINANCIERO')) return BANCO_PRESETS.PICHINCHA.url
    if (clean.includes('MIBANCO') || clean.includes('MI BANCO')) return BANCO_PRESETS.MIBANCO.url

    for (const [key, preset] of Object.entries(BANCO_PRESETS)) {
      if (clean.includes(key)) {
        return preset.url
      }
    }
  }

  return null
}

// Genera un color pastel balanceado determinista a partir de cualquier cadena
const getDeterministicColor = (text = '') => {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = Math.abs(hash % 360)
  return `hsl(${hue}, 65%, 42%)`
}

// Extrae hasta 2 letras significativas para el fallback de avatar
const getInitials = (text = '') => {
  if (!text) return ''
  const words = text.trim().split(/\s+/)
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase()
  }
  return text.substring(0, 2).toUpperCase()
}

// ==============================================================================
// 3. COMPONENTE REUTILIZABLE LogoEntidad
// ==============================================================================

const LogoEntidad = ({
  src = null,
  nombre = '',
  alt = '',
  tipo = 'auto', // 'billetera' | 'banco' | 'entidad' | 'auto'
  variant = 'auto', // 'auto' | 'clean' | 'badge'
  shape = 'circle', // 'circle' | 'rounded' | 'square'
  size = 32,
  className = '',
  style = {},
  showBorder = false,
  title = null,
}) => {
  const [hasError, setHasError] = useState(false)
  const displayName = (nombre || alt || '').trim()

  useEffect(() => {
    setHasError(false)
  }, [src, displayName])

  // Obtener la URL prioritaria (src o preset vectorial por nombre)
  const presetUrl = useMemo(() => getPresetLogoByNombre(displayName, tipo), [displayName, tipo])
  const imageSource = (!hasError && src) ? src : presetUrl
  const isPreset = !hasError && !src && !!presetUrl

  // Determinar variante efectiva:
  // - Si es preset conocido, es 'clean' (el SVG ya es un círculo perfecto con su propio fondo)
  // - Si variant === 'auto', usa 'clean' para presets y para imágenes transparentes en tablas
  const effectiveVariant = variant === 'auto'
    ? (isPreset ? 'clean' : (showBorder ? 'badge' : 'clean'))
    : variant

  // Forma CSS
  const shapeClass = shape === 'circle'
    ? 'rounded-circle'
    : shape === 'rounded'
      ? 'rounded-3'
      : 'rounded-0'

  // Icono fallback según tipo de entidad
  const FallbackIcon = tipo === 'banco' ? cilBank : tipo === 'billetera' ? cilWallet : cilGlobeAlt

  // Render fallback si no hay imagen o hubo error de red
  if (!imageSource) {
    const fallbackColor = getDeterministicColor(displayName || 'Entidad')
    const initials = getInitials(displayName)

    return (
      <div
        className={`d-inline-flex align-items-center justify-content-center ${shapeClass} text-white fw-bold shadow-sm ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: fallbackColor,
          fontSize: `${Math.max(10, Math.floor(size * 0.38))}px`,
          flexShrink: 0,
          userSelect: 'none',
          ...style,
        }}
        title={title || displayName || 'Entidad Financiera'}
      >
        {initials || <CIcon icon={FallbackIcon} size="sm" />}
      </div>
    )
  }

  // Estilos y clases del contenedor según variante
  const isBadge = effectiveVariant === 'badge'
  const containerClasses = [
    'd-inline-flex',
    'align-items-center',
    'justify-content-center',
    shapeClass,
    isBadge ? 'logo-entidad-badge border' : 'bg-transparent p-0',
    className,
  ].filter(Boolean).join(' ')

  return (
    <div
      className={containerClasses}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        flexShrink: 0,
        overflow: 'hidden',
        // Si es badge adaptativo, el fondo se maneja con la clase o variable CSS de tema
        backgroundColor: isBadge ? 'var(--cui-tertiary-bg, rgba(255,255,255,0.06))' : 'transparent',
        borderColor: isBadge ? 'var(--cui-border-color, rgba(255,255,255,0.15))' : 'transparent',
        padding: isBadge ? '2px' : '0px',
        ...style,
      }}
      title={title || displayName || 'Entidad Financiera'}
    >
      <img
        src={imageSource}
        alt={displayName || 'Logo'}
        style={{
          width: '100%',
          height: '100%',
          objectFit: isBadge ? 'contain' : 'cover',
          display: 'block',
        }}
        onError={() => setHasError(true)}
      />
    </div>
  )
}

LogoEntidad.propTypes = {
  src: PropTypes.string,
  nombre: PropTypes.string,
  alt: PropTypes.string,
  tipo: PropTypes.oneOf(['billetera', 'banco', 'entidad', 'auto']),
  variant: PropTypes.oneOf(['auto', 'clean', 'badge']),
  shape: PropTypes.oneOf(['circle', 'rounded', 'square']),
  size: PropTypes.number,
  className: PropTypes.string,
  style: PropTypes.object,
  showBorder: PropTypes.bool,
  title: PropTypes.string,
}

export default LogoEntidad
