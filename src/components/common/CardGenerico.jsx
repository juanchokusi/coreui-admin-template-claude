import React, { useState, useEffect } from 'react'
import { CCard } from '@coreui/react'

/**
 * Hook para detectar si el tema oscuro está activo.
 */
const useIsDarkTheme = () => {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.getAttribute('data-coreui-theme') === 'dark')
    }

    checkTheme()

    const observer = new MutationObserver(() => checkTheme())
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-coreui-theme'] })

    return () => observer.disconnect()
  }, [])

  return isDark
}

/**
 * Componente CardGenerico
 * 
 * Envoltura estandarizada para CCard que previene que clases hardcodeadas como 'bg-light'
 * o 'bg-white' rompan el diseño en modo oscuro.
 */
const CardGenerico = ({ className = '', style, children, ...props }) => {
  const isDark = useIsDarkTheme()

  // Analizamos las clases para adaptarlas al modo oscuro
  let finalClassName = className

  if (isDark) {
    // Si tiene bg-light o bg-white explícitamente, en modo oscuro lo reemplazamos
    // por un fondo adecuado para tarjetas (ligeramente más claro que el fondo principal)
    finalClassName = finalClassName
      .replace(/\bbg-light\b/g, 'bg-dark bg-opacity-25')
      .replace(/\bbg-white\b/g, 'bg-dark bg-opacity-10')
      .replace(/\btext-dark\b/g, 'text-light')
  }

  // Si hay estilos en línea conflictivos, los sobrescribimos
  const finalStyle = { ...style }
  if (isDark) {
    if (finalStyle.backgroundColor === '#fff' || finalStyle.backgroundColor === 'white') {
      finalStyle.backgroundColor = 'transparent'
    }
  }

  return (
    <CCard className={finalClassName} style={finalStyle} {...props}>
      {children}
    </CCard>
  )
}

export default CardGenerico
