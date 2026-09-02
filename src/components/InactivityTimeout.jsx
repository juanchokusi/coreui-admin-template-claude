import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useSession } from '../hooks/useSession'
import { useNavigate } from 'react-router-dom'

const InactivityTimeout = ({ children }) => {
  const { logoutSession } = useSession()
  const timerRef = useRef(null)
  const navigate = useNavigate()

  // Estado local para el tiempo límite en minutos, cargado desde localStorage (por defecto 10 minutos)
  const [timeoutMinutes, setTimeoutMinutes] = useState(() => {
    const saved = localStorage.getItem('inactivity_timeout')
    return saved ? parseInt(saved, 10) : 10
  })

  // Convertimos los minutos a milisegundos
  const TIMEOUT_IN_MS = timeoutMinutes * 60 * 1000

  const resetTimer = useCallback(() => {
    // 1. Si hay un timer activo, límpialo usando clearTimeout(timerRef.current)
    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    // 2. Si el usuario está logueado (tiene token en sessionStorage), inicia un nuevo setTimeout
    const currentToken = sessionStorage.getItem('session_token')
    if (currentToken) {
      timerRef.current = setTimeout(() => {
        console.log('Sesión expirada por inactividad')
        logoutSession() // Cierra la sesión
        navigate('/login', { replace: true }) // Redirige a la pantalla de login
      }, TIMEOUT_IN_MS)
    }
  }, [logoutSession, navigate, TIMEOUT_IN_MS])

  useEffect(() => {
    // Eventos que consideraremos como "actividad"
    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart']

    // 3. Agregamos los listeners de eventos para reiniciar el timer (incondicionalmente)
    resetTimer()
    events.forEach((event) => window.addEventListener(event, resetTimer))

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
  }, [resetTimer]) 

  return children
}

export default InactivityTimeout
