import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CCardBody,
  CCardHeader,
  CRow,
  CCol,
  CBadge,
  CButton,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPeople, cilArrowRight, cilCalendar } from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import { directorioService } from '../../services/directorioService'
import { useSession } from '../../hooks/useSession'

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/**
 * Tarjeta de Cumpleaños del Mes en el Dashboard (RN-RH-12).
 */
const CumpleanosMesCard = () => {
  const navigate = useNavigate()
  const { token } = useSession()
  const [cumpleanosMes, setCumpleanosMes] = useState([])
  const [festejadosHoy, setFestejadosHoy] = useState([])
  const mesActual = MESES[new Date().getMonth()]

  useEffect(() => {
    const cargarCumpleanos = async () => {
      if (!token) return
      try {
        const data = await directorioService.obtenerAlertasCumpleanos(token)
        setCumpleanosMes(data.mes || [])
        setFestejadosHoy(data.hoy || [])
      } catch (err) {
        console.warn('Error al cargar cumpleaños en dashboard:', err)
      }
    }
    cargarCumpleanos()
  }, [token])

  if (cumpleanosMes.length === 0 && festejadosHoy.length === 0) {
    return null
  }

  return (
    <CardGenerico className="border-0 shadow-sm mb-4">
      <CCardHeader className="d-flex justify-content-between align-items-center py-3 bg-transparent">
        <div className="d-flex align-items-center gap-2">
          <span className="fs-5" role="img" aria-label="torta">
            🎂
          </span>
          <span className="fw-bold fs-6">Cumpleañeros del Mes de {mesActual}</span>
          <CBadge color="primary" shape="rounded-pill">
            {cumpleanosMes.length}
          </CBadge>
        </div>

        <CButton
          color="primary"
          variant="ghost"
          size="sm"
          className="d-flex align-items-center gap-1 fw-semibold p-0"
          onClick={() => navigate('/rh/directorio')}
        >
          Directorio del Personal <CIcon icon={cilArrowRight} size="sm" />
        </CButton>
      </CCardHeader>

      <CCardBody className="pt-1 pb-3">
        {/* Si hoy hay cumpleañeros */}
        {festejadosHoy.length > 0 && (
          <div className="p-2 mb-3 bg-warning-subtle text-warning-emphasis rounded border border-warning small d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-2">
              <span className="fs-4">🎉</span>
              <div>
                <strong>¡Hoy felicitamos a: </strong>
                {festejadosHoy.map((h) => h.nombre_completo).join(', ')}!
              </div>
            </div>
            <CBadge color="danger">HOY</CBadge>
          </div>
        )}

        <CRow className="g-2">
          {cumpleanosMes.slice(0, 6).map((c) => (
            <CCol key={c.id_empleado} xs={12} sm={6} md={4}>
              <div
                className={`p-2 rounded border d-flex align-items-center gap-2 ${
                  c.es_hoy ? 'border-warning bg-warning-subtle' : 'bg-body-tertiary'
                }`}
                style={{ cursor: 'pointer' }}
                onClick={() => navigate('/rh/directorio')}
                title="Ver en Directorio"
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                  style={{
                    width: '32px',
                    height: '32px',
                    backgroundColor: c.es_hoy ? '#e55353' : '#321fdb',
                    fontSize: '0.8rem',
                  }}
                >
                  {c.es_hoy ? '🎂' : c.nombre_completo?.charAt(0)}
                </div>
                <div className="overflow-hidden flex-grow-1">
                  <div className="fw-semibold small text-truncate">{c.nombre_completo}</div>
                  <div className="text-secondary small text-truncate" style={{ fontSize: '0.72rem' }}>
                    {c.dia} de {mesActual} · {c.sucursal}
                  </div>
                </div>
                {c.es_hoy && (
                  <CBadge color="danger" size="sm">
                    ¡Hoy!
                  </CBadge>
                )}
              </div>
            </CCol>
          ))}
        </CRow>
      </CCardBody>
    </CardGenerico>
  )
}

export default CumpleanosMesCard

