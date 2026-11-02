import React, { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CDropdown,
  CDropdownToggle,
  CDropdownMenu,
  CDropdownHeader,
  CDropdownItem,
  CDropdownDivider,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilBell, cilCalendar, cilUser, cilCheckCircle } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { directorioService } from '../../services/directorioService'

/**
 * BirthdayAlertDropdown Component (RN-RH-12)
 *
 * Muestra alertas en cabecera si hoy o en los próximos 7 días un compañero cumple años.
 * Permite acceder de forma rápida a la lista y navegar al directorio corporativo.
 */
const BirthdayAlertDropdown = () => {
  const navigate = useNavigate()
  const { token } = useSession()
  const [alertas, setAlertas] = useState({
    total_alertas: 0,
    hoy: [],
    proximos_7_dias: [],
    mes: [],
  })

  const cargarAlertas = useCallback(async () => {
    if (!token) return
    try {
      const data = await directorioService.obtenerAlertasCumpleanos(token)
      setAlertas(data)
    } catch (err) {
      console.warn('Error al cargar alertas de cumpleaños:', err)
    }
  }, [token])

  useEffect(() => {
    cargarAlertas()
    // Refrescar cada 15 minutos
    const interval = setInterval(cargarAlertas, 15 * 60 * 1000)
    return () => clearInterval(interval)
  }, [cargarAlertas])

  const tieneCumpleHoy = alertas.hoy && alertas.hoy.length > 0
  const tieneProximos = alertas.proximos_7_dias && alertas.proximos_7_dias.length > 0
  const total = alertas.total_alertas || 0

  return (
    <CDropdown variant="nav-item" placement="bottom-end">
      <CDropdownToggle caret={false} className="py-0 position-relative" title="Cumpleaños y Aniversarios">
        <CIcon icon={cilBell} size="lg" className={tieneCumpleHoy ? 'text-warning' : ''} />
        {total > 0 && (
          <CBadge
            color={tieneCumpleHoy ? 'danger' : 'primary'}
            shape="rounded-pill"
            position="top-end"
            size="sm"
            style={{ fontSize: '0.65rem', padding: '0.25em 0.45em' }}
          >
            {total}
          </CBadge>
        )}
      </CDropdownToggle>

      <CDropdownMenu className="pt-0 shadow-lg border-0" style={{ width: '320px', maxWidth: '90vw' }}>
        <CDropdownHeader className="bg-body-tertiary fw-semibold py-2 d-flex justify-content-between align-items-center">
          <span className="d-flex align-items-center gap-1">
            <span role="img" aria-label="torta">🎂</span> Cumpleaños del Equipo
          </span>
          {tieneCumpleHoy && (
            <CBadge color="danger" shape="rounded-pill">
              ¡HOY!
            </CBadge>
          )}
        </CDropdownHeader>

        {/* Festejados de Hoy */}
        {tieneCumpleHoy && (
          <>
            <div className="px-3 py-2 bg-warning-subtle text-warning-emphasis small fw-bold d-flex align-items-center gap-1">
              🎉 ¡Festejados del Día de Hoy!
            </div>
            {alertas.hoy.map((h) => (
              <CDropdownItem
                key={h.id_empleado}
                className="py-2 d-flex align-items-center gap-2"
                onClick={() => navigate('/rh/directorio')}
                style={{ cursor: 'pointer' }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold bg-danger flex-shrink-0"
                  style={{ width: '36px', height: '36px', fontSize: '0.85rem' }}
                >
                  🎂
                </div>
                <div className="flex-grow-1 overflow-hidden">
                  <div className="fw-bold text-truncate">{h.nombre_completo}</div>
                  <div className="text-secondary small text-truncate">
                    {h.cargo} ({h.sucursal})
                  </div>
                </div>
                {h.edad_que_cumple && (
                  <CBadge color="warning" className="text-dark">
                    {h.edad_que_cumple} años
                  </CBadge>
                )}
              </CDropdownItem>
            ))}
            <CDropdownDivider className="my-1" />
          </>
        )}

        {/* Próximos 7 días */}
        {tieneProximos ? (
          <>
            <div className="px-3 py-1 text-secondary small fw-semibold">Próximos 7 días</div>
            {alertas.proximos_7_dias.map((p) => (
              <CDropdownItem
                key={p.id_empleado}
                className="py-2 d-flex align-items-center gap-2"
                onClick={() => navigate('/rh/directorio')}
                style={{ cursor: 'pointer' }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center bg-primary-subtle text-primary fw-bold flex-shrink-0"
                  style={{ width: '32px', height: '32px', fontSize: '0.8rem' }}
                >
                  <CIcon icon={cilCalendar} />
                </div>
                <div className="flex-grow-1 overflow-hidden">
                  <div className="fw-semibold text-truncate">{p.nombre_completo}</div>
                  <div className="text-secondary small text-truncate">
                    {p.dia}/{String(p.mes).padStart(2, '0')} · en {p.dias_faltantes} {p.dias_faltantes === 1 ? 'día' : 'días'}
                  </div>
                </div>
                <CBadge color="secondary" variant="outline" className="small">
                  {p.dias_faltantes === 1 ? 'Mañana' : `${p.dias_faltantes}d`}
                </CBadge>
              </CDropdownItem>
            ))}
          </>
        ) : !tieneCumpleHoy ? (
          <div className="p-3 text-center text-secondary small">
            <CIcon icon={cilCheckCircle} size="xl" className="text-success mb-1" />
            <p className="mb-0">No hay cumpleaños programados para los próximos 7 días.</p>
          </div>
        ) : null}

        <CDropdownDivider className="my-1" />

        <CDropdownItem
          className="text-center text-primary fw-semibold py-2 small"
          onClick={() => navigate('/rh/directorio')}
          style={{ cursor: 'pointer' }}
        >
          Ver Directorio Completo →
        </CDropdownItem>
      </CDropdownMenu>
    </CDropdown>
  )
}

export default BirthdayAlertDropdown

