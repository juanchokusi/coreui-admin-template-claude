import React, { useEffect, useState } from 'react'
import { CAlert } from '@coreui/react'

const AutoDismissAlert = ({ children, visible, onClose, dismissOnTimeout = false, timeout = 5000, ...props }) => {
  const [internalVisible, setInternalVisible] = useState(true)

  // Sincronizar el estado interno si el prop visible cambia explícitamente a false
  useEffect(() => {
    if (visible === false) {
      setInternalVisible(false)
    } else {
      setInternalVisible(true)
    }
  }, [visible])

  useEffect(() => {
    if (!internalVisible) return

    const handleInteraction = (e) => {
      // Ignorar interacciones dentro de la misma alerta
      if (e.target.closest('.alert')) return
      
      setInternalVisible(false)
      if (onClose) onClose()
    }

    // Se retrasa ligeramente para que el evento (clic) que dispara la alerta 
    // no la oculte instantáneamente
    const eventTimer = setTimeout(() => {
      document.addEventListener('click', handleInteraction)
      document.addEventListener('input', handleInteraction)
      document.addEventListener('keydown', handleInteraction)
    }, 150)

    let autoCloseTimer
    if (dismissOnTimeout) {
      autoCloseTimer = setTimeout(() => {
        setInternalVisible(false)
        if (onClose) onClose()
      }, timeout)
    }

    return () => {
      clearTimeout(eventTimer)
      if (autoCloseTimer) clearTimeout(autoCloseTimer)
      document.removeEventListener('click', handleInteraction)
      document.removeEventListener('input', handleInteraction)
      document.removeEventListener('keydown', handleInteraction)
    }
  }, [internalVisible, onClose, dismissOnTimeout, timeout])

  // Si no está visible internamente o si el prop visible es false explícitamente
  if (!internalVisible || visible === false) return null

  return (
    <CAlert
      visible={internalVisible}
      onClose={() => {
        setInternalVisible(false)
        if (onClose) onClose()
      }}
      {...props}
    >
      {children}
    </CAlert>
  )
}

export default AutoDismissAlert
