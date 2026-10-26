import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CDropdown,
  CDropdownToggle,
  CDropdownMenu,
  CDropdownHeader,
  CDropdownItem,
  CDropdownDivider,
  CBadge,
  CButton,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilEnvelopeOpen, cilCheckCircle, cilLockLocked, cilWarning, cilVolumeHigh } from '@coreui/icons'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

import { useSession } from '../../hooks/useSession'
import { mensajeriaService } from '../../services/mensajeriaService'
import { supabase } from '../../services/supabase'

export const MessagesDropdown = () => {
  const { token, id_empleado, rol } = useSession()
  const navigate = useNavigate()

  const [mensajes, setMensajes] = useState([])
  const [totalNoLeidos, setTotalNoLeidos] = useState(0)
  const [loading, setLoading] = useState(false)
  const [copiedPin, setCopiedPin] = useState(null)
  const audioRef = useRef(null)

  // Cargar mensajes desde la base de datos con límite de día calendario actual
  const cargarMensajes = useCallback(async () => {
    if (!token) return
    try {
      const res = await mensajeriaService.listarMensajesUsuario(token, false)
      const hoyStr = new Date().toDateString()

      // Filtro defensivo en cliente: solo día calendario actual (no mostrar mensajes de días anteriores)
      const lista = (res.mensajes || []).filter((m) => {
        if (!m.created_at) return false
        return new Date(m.created_at).toDateString() === hoyStr
      })

      // Conteo de no leídos del día calendario actual (excluyendo PINs ya consumidos)
      const noLeidos = lista.filter((m) => !m.leido && m.pin_estado !== 'CONSUMIDO').length

      setMensajes(lista)
      setTotalNoLeidos(noLeidos)
    } catch (err) {
      console.warn('Error al cargar mensajes del usuario:', err.message)
    }
  }, [token])

  useEffect(() => {
    cargarMensajes()

    // Intervalo de respaldo periódico cada 30 segundos
    const interval = setInterval(cargarMensajes, 30000)

    // Suscripción en Tiempo Real con Supabase (mensajes y códigos)
    let canal = null
    if (id_empleado) {
      canal = supabase
        .channel(`mensajes-empleado-${id_empleado}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'mensajes',
            filter: `id_empleado_receptor=eq.${id_empleado}`,
          },
          (payload) => {
            if (payload.eventType === 'INSERT') {
              try {
                if (audioRef.current) {
                  audioRef.current.play().catch(() => {})
                }
              } catch (e) {
                // Ignore audio errors
              }
            }
            cargarMensajes()
          },
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'codigos_autorizacion',
            filter: `id_empleado_destino=eq.${id_empleado}`,
          },
          () => {
            cargarMensajes()
          },
        )
        .subscribe()
    }

    return () => {
      clearInterval(interval)
      if (canal) supabase.removeChannel(canal)
    }
  }, [cargarMensajes, id_empleado])

  // Copiar PIN al portapapeles
  const handleCopiarPin = async (e, pin) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(pin)
      setCopiedPin(pin)
      setTimeout(() => setCopiedPin(null), 2500)
    } catch (err) {
      console.error('Error al copiar PIN:', err)
    }
  }

  // Marcar mensaje individual como leído
  const handleMarcarLeido = async (idMensaje) => {
    if (!token) return
    try {
      await mensajeriaService.marcarMensajeLeido(token, idMensaje)
      setMensajes((prev) =>
        prev.map((m) => (m.id_mensaje === idMensaje ? { ...m, leido: true } : m)),
      )
      setTotalNoLeidos((prev) => Math.max(0, prev - 1))
    } catch (err) {
      console.error('Error al marcar mensaje como leído:', err)
    }
  }

  // Obtener color y etiqueta para el estado del PIN
  const getBadgeEstado = (estado) => {
    switch (estado) {
      case 'ACTIVO':
        return <CBadge color="success">ACTIVO</CBadge>
      case 'CONSUMIDO':
        return <CBadge color="info">CONSUMIDO</CBadge>
      case 'REVOCADO':
        return <CBadge color="danger">REVOCADO</CBadge>
      case 'EXPIRADO':
        return <CBadge color="secondary">EXPIRADO</CBadge>
      default:
        return <CBadge color="secondary">{estado}</CBadge>
    }
  }

  const getBadgeAccion = (accion) => {
    switch (accion) {
      case 'APERTURA_CAJA':
        return <CBadge color="warning" className="text-dark">Apertura de Caja</CBadge>
      case 'ANULACION_REMESA':
        return <CBadge color="danger">Anulación Remesa</CBadge>
      case 'ANULACION_MOVIMIENTO_CAJA':
        return <CBadge color="danger">Anulación Mov. Caja</CBadge>
      case 'ANULACION_AGENTE':
        return <CBadge color="danger">Anulación Agente</CBadge>
      case 'GENERICO':
        return <CBadge color="primary">PIN Genérico</CBadge>
      default:
        return <CBadge color="info">{accion}</CBadge>
    }
  }

  return (
    <>
      <audio ref={audioRef} preload="auto">
        <source
          src="data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU..."
          type="audio/wav"
        />
      </audio>

      <CDropdown variant="nav-item" placement="bottom-end">
        <CDropdownToggle caret={false} className="position-relative py-0">
          <CIcon icon={cilEnvelopeOpen} size="lg" />
          {totalNoLeidos > 0 && (
            <span
              className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
              style={{ fontSize: '0.65rem' }}
            >
              {totalNoLeidos > 99 ? '99+' : totalNoLeidos}
              <span className="visually-hidden">mensajes no leídos</span>
            </span>
          )}
        </CDropdownToggle>

        <CDropdownMenu
          className="pt-0 shadow-lg border-0"
          style={{ width: '360px', maxWidth: '90vw' }}
        >
          {/* Header del Dropdown */}
          <CDropdownHeader className="bg-body-secondary fw-semibold d-flex justify-content-between align-items-center py-2">
            <span>Mensajes y Autorizaciones</span>
            {totalNoLeidos > 0 && (
              <CBadge color="danger" shape="rounded-pill">
                {totalNoLeidos} nuevos
              </CBadge>
            )}
          </CDropdownHeader>

          {/* Listado con scroll */}
          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {mensajes.length === 0 ? (
              <div className="p-4 text-center text-body-secondary">
                <CIcon icon={cilEnvelopeOpen} size="xl" className="mb-2 opacity-50" />
                <p className="mb-0 small">No tienes mensajes ni códigos de autorización pendientes.</p>
              </div>
            ) : (
              mensajes.map((m) => {
                const esPin = m.tipo === 'AUTORIZACION' && m.pin_codigo
                const fechaRelativa = m.created_at
                  ? formatDistanceToNow(new Date(m.created_at), {
                      addSuffix: true,
                      locale: es,
                    })
                  : ''

                const estaPendienteLeer = !m.leido && m.pin_estado !== 'CONSUMIDO'

                return (
                  <div
                    key={m.id_mensaje}
                    className={`p-3 border-bottom position-relative ${
                      estaPendienteLeer ? 'bg-body-tertiary' : ''
                    }`}
                    style={{ cursor: 'pointer', transition: 'background-color 0.15s' }}
                    onClick={() => estaPendienteLeer && handleMarcarLeido(m.id_mensaje)}
                  >
                    {/* Indicador de no leído */}
                    {estaPendienteLeer && (
                      <span
                        className="position-absolute top-0 end-0 mt-2 me-2 p-1 bg-primary rounded-circle"
                        title="Mensaje no leído"
                        style={{ width: '8px', height: '8px' }}
                      />
                    )}

                    {esPin ? (
                      <div>
                        {/* Cabecera del PIN: Acción y Estado */}
                        <div className="d-flex align-items-center justify-content-between mb-1 gap-1">
                          {getBadgeAccion(m.pin_accion)}
                          {getBadgeEstado(m.pin_estado)}
                        </div>

                        {/* Caja Destacada del PIN con botón de copia */}
                        <div
                          className="d-flex align-items-center justify-content-between p-2 my-2 rounded border bg-light-subtle shadow-sm"
                          style={{ borderColor: 'var(--cui-primary)' }}
                        >
                          <div className="d-flex flex-column">
                            <span className="text-secondary small fw-medium" style={{ fontSize: '0.7rem' }}>
                              CÓDIGO PIN (UN SOLO USO)
                            </span>
                            <span
                              className="font-monospace fw-bold fs-4 text-primary"
                              style={{ letterSpacing: '3px' }}
                            >
                              {m.pin_codigo}
                            </span>
                          </div>
                          {m.pin_estado === 'ACTIVO' && (
                            <CButton
                              color="primary"
                              size="sm"
                              className="px-3 fw-semibold"
                              onClick={(e) => handleCopiarPin(e, m.pin_codigo)}
                            >
                              {copiedPin === m.pin_codigo ? '✓ Copiado' : 'Copiar'}
                            </CButton>
                          )}
                        </div>

                        {/* Motivo y Emisor */}
                        <p className="mb-1 small text-body-secondary text-truncate-2">
                          <strong>Motivo:</strong> {m.pin_motivo || m.contenido}
                        </p>
                        <div className="d-flex justify-content-between align-items-center mt-1">
                          <span className="small text-muted" style={{ fontSize: '0.75rem' }}>
                            Por: {m.emisor_nombre} ({m.emisor_rol})
                          </span>
                          <span className="small text-muted" style={{ fontSize: '0.7rem' }}>
                            {fechaRelativa}
                          </span>
                        </div>
                      </div>
                    ) : (
                      /* Mensaje Informativo */
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <strong className="small text-primary">{m.titulo}</strong>
                          <span className="small text-muted" style={{ fontSize: '0.7rem' }}>
                            {fechaRelativa}
                          </span>
                        </div>
                        <p className="mb-1 small text-body-secondary text-truncate-2">
                          {m.contenido}
                        </p>
                        <span className="small text-muted" style={{ fontSize: '0.75rem' }}>
                          De: {m.emisor_nombre}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Footer del Dropdown */}
          {(rol === 'ADMIN' || rol === 'SUPERVISOR') && (
            <>
              <CDropdownDivider className="m-0" />
              <CDropdownItem
                as="button"
                className="text-center py-2 fw-semibold text-primary"
                onClick={() => navigate('/autorizaciones')}
              >
                Panel de Emisión y Auditoría de PINs →
              </CDropdownItem>
            </>
          )}
        </CDropdownMenu>
      </CDropdown>
    </>
  )
}

export default MessagesDropdown
