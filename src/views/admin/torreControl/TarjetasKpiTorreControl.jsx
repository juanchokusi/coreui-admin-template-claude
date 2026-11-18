import React from 'react'
import PropTypes from 'prop-types'
import { CRow, CCol, CBadge, CSpinner } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCash, cilCheckCircle, cilWarning, cilLockLocked } from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const TarjetasKpiTorreControl = ({ kpis = {}, cargando = false }) => {
  const totalEfectivo = kpis.total_efectivo_red || 0
  const abiertas = kpis.cajas_abiertas || 0
  const cerradas = kpis.cajas_cerradas || 0
  const sucursales = kpis.total_sucursales || 0
  const huerfanas = kpis.cajas_huerfanas || 0
  const alertaTecho = kpis.cajas_alerta_techo || 0

  return (
    <CRow className="g-3 mb-4">
      {/* 1. Total Efectivo Global en Red */}
      <CCol xs={12} sm={6} lg={3}>
        <CardGenerico className="border-0 shadow-sm border-start border-start-4 border-start-primary h-100 p-3">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <span className="text-body-secondary text-uppercase fw-semibold small">
                Efectivo en Red
              </span>
              <h4 className="fw-bold mb-0 text-primary mt-1">
                {cargando ? <CSpinner size="sm" /> : formatMoneySoles(totalEfectivo)}
              </h4>
              <span className="small text-body-secondary">
                {abiertas} caja(s) aportando liquidez
              </span>
            </div>
            <div
              className="p-3 rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
              style={{ width: '48px', height: '48px' }}
            >
              <CIcon icon={cilCash} size="xl" />
            </div>
          </div>
        </CardGenerico>
      </CCol>

      {/* 2. Cajas Operativas Hoy */}
      <CCol xs={12} sm={6} lg={3}>
        <CardGenerico className="border-0 shadow-sm border-start border-start-4 border-start-success h-100 p-3">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <span className="text-body-secondary text-uppercase fw-semibold small">
                Cajas en Servicio
              </span>
              <h4 className="fw-bold mb-0 text-success mt-1">
                {cargando ? <CSpinner size="sm" /> : `${abiertas} / ${sucursales}`}
              </h4>
              <span className="small text-body-secondary">
                {cerradas} cerrada(s) el día de hoy
              </span>
            </div>
            <div
              className="p-3 rounded-circle bg-success bg-opacity-10 text-success d-flex align-items-center justify-content-center"
              style={{ width: '48px', height: '48px' }}
            >
              <CIcon icon={cilCheckCircle} size="xl" />
            </div>
          </div>
        </CardGenerico>
      </CCol>

      {/* 3. Alertas de Techo Máximo */}
      <CCol xs={12} sm={6} lg={3}>
        <CardGenerico
          className={`border-0 shadow-sm border-start border-start-4 ${
            alertaTecho > 0 ? 'border-start-warning' : 'border-start-secondary'
          } h-100 p-3`}
        >
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <div className="d-flex align-items-center gap-1">
                <span className="text-body-secondary text-uppercase fw-semibold small">
                  Exceso de Gaveta
                </span>
                {alertaTecho > 0 && (
                  <CBadge color="warning" className="text-dark px-1 py-0 fs-8">
                    Riesgo
                  </CBadge>
                )}
              </div>
              <h4
                className={`fw-bold mb-0 mt-1 ${
                  alertaTecho > 0 ? 'text-warning' : 'text-body-secondary'
                }`}
              >
                {cargando ? <CSpinner size="sm" /> : alertaTecho}
              </h4>
              <span className="small text-body-secondary">
                {alertaTecho > 0 ? 'Evacuar a banco o traslado' : 'Gavetas dentro del límite'}
              </span>
            </div>
            <div
              className={`p-3 rounded-circle ${
                alertaTecho > 0
                  ? 'bg-warning bg-opacity-10 text-warning'
                  : 'bg-body-secondary text-body-secondary'
              } d-flex align-items-center justify-content-center`}
              style={{ width: '48px', height: '48px' }}
            >
              <CIcon icon={cilWarning} size="xl" />
            </div>
          </div>
        </CardGenerico>
      </CCol>

      {/* 4. Cajas Huérfanas de Ayer */}
      <CCol xs={12} sm={6} lg={3}>
        <CardGenerico
          className={`border-0 shadow-sm border-start border-start-4 ${
            huerfanas > 0 ? 'border-start-danger' : 'border-start-secondary'
          } h-100 p-3`}
        >
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <div className="d-flex align-items-center gap-1">
                <span className="text-body-secondary text-uppercase fw-semibold small">
                  Cajas Huérfanas
                </span>
                {huerfanas > 0 && (
                  <CBadge color="danger" className="px-1 py-0 fs-8 animate__animated animate__pulse animate__infinite">
                    Bloqueo
                  </CBadge>
                )}
              </div>
              <h4
                className={`fw-bold mb-0 mt-1 ${
                  huerfanas > 0 ? 'text-danger' : 'text-body-secondary'
                }`}
              >
                {cargando ? <CSpinner size="sm" /> : huerfanas}
              </h4>
              <span className="small text-body-secondary">
                {huerfanas > 0 ? 'Requieren cierre forzoso' : 'Sin sedes bloqueadas'}
              </span>
            </div>
            <div
              className={`p-3 rounded-circle ${
                huerfanas > 0
                  ? 'bg-danger bg-opacity-10 text-danger'
                  : 'bg-body-secondary text-body-secondary'
              } d-flex align-items-center justify-content-center`}
              style={{ width: '48px', height: '48px' }}
            >
              <CIcon icon={cilLockLocked} size="xl" />
            </div>
          </div>
        </CardGenerico>
      </CCol>
    </CRow>
  )
}

TarjetasKpiTorreControl.propTypes = {
  kpis: PropTypes.shape({
    total_efectivo_red: PropTypes.number,
    total_sucursales: PropTypes.number,
    cajas_abiertas: PropTypes.number,
    cajas_cerradas: PropTypes.number,
    cajas_huerfanas: PropTypes.number,
    cajas_alerta_techo: PropTypes.number,
  }),
  cargando: PropTypes.bool,
}

export default TarjetasKpiTorreControl

