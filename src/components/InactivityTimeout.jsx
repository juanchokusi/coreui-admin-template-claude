import React, { useEffect, useRef, useState } from 'react'
import { useSession } from '../hooks/useSession'

const InactivityTimeout = ({ children }) => {
  const { token, logoutSession } = useSession()
  const timerRef = useRef(null)

  // Estado local para el tiempo límite en minutos, cargado desde localStorage (por defecto 10 minutos)
  const [timeoutMinutes, setTimeoutMinutes] = useState(() => {
    const saved = localStorage.getItem('inactivity_timeout')
    return saved ? parseInt(saved, 10) : 10
  })

  // Convertimos los minutos a milisegundos
  const TIMEOUT_IN_MS = timeoutMinutes * 60 * 1000

  const resetTimer = () => {
    // 1. Si hay un timer activo, límpialo usando clearTimeout(timerRef.current)
    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    // 2. Si el usuario está logueado (tiene token), inicia un nuevo setTimeout
    if (token) {
      timerRef.current = setTimeout(() => {
        console.log('Sesión expirada por inactividad')
        logoutSession() // Cierra la sesión
      }, TIMEOUT_IN_MS)
    }
  }

  useEffect(() => {
    // Eventos que consideraremos como "actividad"
    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart']

    // 3. Si hay token, agregamos los listeners de eventos para reiniciar el timer
    if (token) {
      resetTimer()
      events.forEach((event) => window.addEventListener(event, resetTimer))
    }

    // Escuchador de evento personalizado para actualizar el timeout inmediatamente
    const handleTimeoutChange = () => {
      const saved = localStorage.getItem('inactivity_timeout')
      if (saved) {
        setTimeoutMinutes(parseInt(saved, 10))
      }
    }
    window.addEventListener('inactivity-timeout-changed', handleTimeoutChange)

    // Limpieza de listeners y timer al desmontar o al cambiar dependencias
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      events.forEach((event) => window.removeEventListener(event, resetTimer))
      window.removeEventListener('inactivity-timeout-changed', handleTimeoutChange)
    }
  }, [token, TIMEOUT_IN_MS]) // Dependemos del token y de TIMEOUT_IN_MS para reiniciar el timer inmediatamente si cambia el valor

  return children
}

export default InactivityTimeout

