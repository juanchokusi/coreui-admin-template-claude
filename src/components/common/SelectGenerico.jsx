import React, { useState, useEffect } from 'react'
import Select from 'react-select'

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
 * Componente SelectGenerico
 * 
 * Envoltura estandarizada para react-select que soporta modo oscuro y replica
 * los estilos nativos de los inputs de CoreUI.
 */
const SelectGenerico = ({ ...props }) => {
  const isDark = useIsDarkTheme()

  const customStyles = {
    control: (base, state) => ({
      ...base,
      backgroundColor: isDark ? '#212631' : '#fff', // Fondo CoreUI dark mode
      borderColor: state.isFocused 
        ? 'var(--cui-input-focus-border-color, #86b7fe)'
        : (isDark ? '#374253' : '#ced4da'), // Border de CoreUI
      boxShadow: state.isFocused 
        ? '0 0 0 0.25rem rgba(var(--cui-primary-rgb, 50, 31, 219), 0.25)' 
        : 'none',
      color: isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73',
      minHeight: '38px', // Altura estándar de CoreUI
      '&:hover': {
        borderColor: state.isFocused 
          ? 'var(--cui-input-focus-border-color, #86b7fe)' 
          : (isDark ? '#4f5d73' : '#b3b3b3')
      }
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: isDark ? '#2a303d' : '#fff', // Ligeramente más claro que el control en dark mode
      border: isDark ? '1px solid #374253' : '1px solid rgba(0, 0, 0, 0.15)',
      boxShadow: '0 0.5rem 1rem rgba(0, 0, 0, 0.15)',
      zIndex: 9999 // Asegurar que esté por encima de todo
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 9999
    }),
    option: (base, state) => ({
      ...base,
      backgroundColor: state.isSelected 
        ? 'var(--cui-primary, #321fdb)' 
        : state.isFocused 
          ? (isDark ? 'rgba(var(--cui-primary-rgb, 50, 31, 219), 0.2)' : 'rgba(var(--cui-primary-rgb, 50, 31, 219), 0.1)') 
          : 'transparent',
      color: state.isSelected 
        ? '#fff' 
        : (isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73'),
      cursor: 'pointer',
      '&:active': {
        backgroundColor: 'var(--cui-primary, #321fdb)',
        color: '#fff'
      }
    }),
    singleValue: (base) => ({
      ...base,
      color: isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73',
    }),
    input: (base) => ({
      ...base,
      color: isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73',
    }),
    placeholder: (base) => ({
      ...base,
      color: isDark ? 'rgba(255, 255, 255, 0.38)' : '#8a93a2',
    }),
    indicatorSeparator: (base) => ({
      ...base,
      backgroundColor: isDark ? '#374253' : '#ced4da',
    }),
    clearIndicator: (base) => ({
      ...base,
      color: isDark ? 'rgba(255, 255, 255, 0.38)' : '#8a93a2',
      '&:hover': {
        color: isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73',
      }
    }),
    dropdownIndicator: (base) => ({
      ...base,
      color: isDark ? 'rgba(255, 255, 255, 0.38)' : '#8a93a2',
      '&:hover': {
        color: isDark ? 'rgba(255, 255, 255, 0.87)' : '#4f5d73',
      }
    })
  }

  // Fusionar inteligentemente los estilos base del componente con los estilos pasados por prop
  const mergedStyles = { ...customStyles }
  if (props.styles) {
    Object.keys(props.styles).forEach(key => {
      const defaultFn = mergedStyles[key] || ((base) => base)
      const propFn = props.styles[key]
      mergedStyles[key] = (base, state) => {
        const defaultStyle = defaultFn(base, state)
        return propFn(defaultStyle, state)
      }
    })
  }

  return (
    <Select 
      {...props} 
      styles={mergedStyles} 
      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
      menuPosition="fixed"
    />
  )
}

export default SelectGenerico
