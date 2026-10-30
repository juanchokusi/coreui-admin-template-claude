import React from 'react'
import PropTypes from 'prop-types'
import {
  CRow,
  CCol,
  CCardBody,
  CButton,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCash,
  cilSend,
  cilCreditCard,
  cilBank,
  cilDescription,
  cilArrowRight,
} from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import { formatMoneyDivisa } from '../../utils/validaciones'

const TarjetasKpiDashboard = ({ kpis = {}, rol = 'EMPLEADO' }) => {
  const navigate = useNavigate()

  const t1 = kpis?.tarjeta1_efectivo_cajas || {}
  const t2 = kpis?.tarjeta2_flujo_remesas_hoy || {}
  const t3 = kpis?.tarjeta3_liquidez_agentes || {}
  const t4 = kpis?.tarjeta4_rol_indicador || {}

  const esAdminOSupervisor = t4?.tipo_vista === 'ADMIN_SUPERVISOR' || ['ADMIN', 'SUPERVISOR'].includes(rol)

  return (
    <CRow className="g-3 mb-4">
      {/* -------------------------------------------------------------------- */}
      {/* TARJETA 1: Saldo Físico en Ventanilla (PEN)                          */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} sm={6} xl={3}>
        <CardGenerico className="border-0 shadow-sm h-100 position-relative overflow-hidden">
          <div className="position-absolute top-0 start-0 w-100 h-1 bg-success" style={{ height: '4px' }} />
          <CCardBody className="p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="text-body-secondary small fw-semibold text-uppercase tracking-wider">
                  Efectivo en Caja(s)
                </span>
                <div className="p-2 rounded bg-success bg-opacity-10 text-success">
                  <CIcon icon={cilCash} size="lg" />
                </div>
              </div>
              <h3 className="fw-bold text-success mb-1">
                {formatMoneyDivisa(t1?.saldo_estimado_pen || 0, 'PEN')}
              </h3>
              <div className="small text-body-secondary">
                {esAdminOSupervisor ? (
                  <span>
                    <strong className="text-body">{t1?.cajas_abiertas_count || 0}</strong> de {t1?.cajas_total_count || 0} cajas abiertas hoy
                  </span>
                ) : (
                  <span>
                    {t1?.cajas_abiertas_count > 0 ? (
                      <span className="text-success fw-medium">● Caja de turno activa</span>
                    ) : (
                      <span className="text-body-secondary">Sin caja abierta hoy</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            <div className="pt-3 mt-2 border-top border-light-subtle d-flex justify-content-between align-items-center">
              <span className="badge bg-success bg-opacity-10 text-success border border-success-subtle">
                Ventanilla PEN
              </span>
              <CButton
                color="link"
                className="p-0 text-decoration-none small fw-semibold text-success d-flex align-items-center gap-1"
                onClick={() => navigate('/caja/cajas')}
              >
                Auditar <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* -------------------------------------------------------------------- */}
      {/* TARJETA 2: Flujo de Remesas del Día (Enviadas vs. Entregadas)         */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} sm={6} xl={3}>
        <CardGenerico className="border-0 shadow-sm h-100 position-relative overflow-hidden">
          <div className="position-absolute top-0 start-0 w-100 h-1 bg-info" style={{ height: '4px' }} />
          <CCardBody className="p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="text-body-secondary small fw-semibold text-uppercase tracking-wider">
                  Remesas de Hoy
                </span>
                <div className="p-2 rounded bg-info bg-opacity-10 text-info">
                  <CIcon icon={cilSend} size="lg" />
                </div>
              </div>

              {/* Comparativa Enviadas vs Entregadas */}
              <div className="d-flex justify-content-between gap-2 mb-1">
                <div>
                  <div className="small text-body-secondary mb-0">Enviadas ({t2?.enviadas?.cantidad || 0})</div>
                  <div className="fw-bold text-info fs-5">
                    {formatMoneyDivisa(t2?.enviadas?.monto_pen || 0, 'PEN')}
                  </div>
                  {Number(t2?.enviadas?.monto_usd || 0) > 0 && (
                    <div className="small text-body-secondary">
                      + {formatMoneyDivisa(t2?.enviadas?.monto_usd, 'USD')}
                    </div>
                  )}
                </div>
                <div className="text-end">
                  <div className="small text-body-secondary mb-0">Pagadas ({t2?.entregadas?.cantidad || 0})</div>
                  <div className="fw-bold text-success fs-5">
                    {formatMoneyDivisa(t2?.entregadas?.monto_pen || 0, 'PEN')}
                  </div>
                  {Number(t2?.entregadas?.monto_usd || 0) > 0 && (
                    <div className="small text-body-secondary">
                      + {formatMoneyDivisa(t2?.entregadas?.monto_usd, 'USD')}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 mt-2 border-top border-light-subtle d-flex justify-content-between align-items-center">
              <span className="badge bg-info bg-opacity-10 text-info border border-info-subtle">
                {t2?.enviadas?.cantidad + t2?.entregadas?.cantidad || 0} ops. hoy
              </span>
              <CButton
                color="link"
                className="p-0 text-decoration-none small fw-semibold text-info d-flex align-items-center gap-1"
                onClick={() => navigate('/remesas/recepcion')}
              >
                Registrar <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* -------------------------------------------------------------------- */}
      {/* TARJETA 3: Liquidez en Agentes Bancarios (Doble Saldo: POS + Gaveta)  */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} sm={6} xl={3}>
        <CardGenerico className="border-0 shadow-sm h-100 position-relative overflow-hidden">
          <div className="position-absolute top-0 start-0 w-100 h-1 bg-primary" style={{ height: '4px' }} />
          <CCardBody className="p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="text-body-secondary small fw-semibold text-uppercase tracking-wider">
                  Agentes Corresponsales
                </span>
                <div className="p-2 rounded bg-primary bg-opacity-10 text-primary">
                  <CIcon icon={cilCreditCard} size="lg" />
                </div>
              </div>

              <h3 className="fw-bold text-primary mb-1">
                {formatMoneyDivisa(t3?.pen?.saldo_total || 0, 'PEN')}
              </h3>

              <div className="small text-body-secondary">
                <span>POS: {formatMoneyDivisa(t3?.pen?.saldo_cuenta || 0, 'PEN')}</span>
                <span className="mx-1">|</span>
                <span>Gaveta: {formatMoneyDivisa(t3?.pen?.saldo_efectivo || 0, 'PEN')}</span>
              </div>

              {Number(t3?.usd?.saldo_total || 0) > 0 && (
                <div className="small text-body-secondary mt-1">
                  En Dólares: <strong>{formatMoneyDivisa(t3?.usd?.saldo_total, 'USD')}</strong>
                </div>
              )}
            </div>

            <div className="pt-3 mt-2 border-top border-light-subtle d-flex justify-content-between align-items-center">
              <span className="badge bg-primary bg-opacity-10 text-primary border border-primary-subtle">
                {t3?.agentes_activos_count || 0} agentes activos
              </span>
              <CButton
                color="link"
                className="p-0 text-decoration-none small fw-semibold text-primary d-flex align-items-center gap-1"
                onClick={() => navigate('/cuentas/operaciones-agente')}
              >
                Operar <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* -------------------------------------------------------------------- */}
      {/* TARJETA 4: Diferenciada por Rol (RN-AIS-03)                          */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} sm={6} xl={3}>
        <CardGenerico className="border-0 shadow-sm h-100 position-relative overflow-hidden">
          <div className="position-absolute top-0 start-0 w-100 h-1 bg-warning" style={{ height: '4px' }} />
          <CCardBody className="p-3 d-flex flex-column justify-content-between">
            {esAdminOSupervisor ? (
              // Vista ADMIN / SUPERVISOR: Cuentas Corporativas y Comisiones del Día
              <div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-body-secondary small fw-semibold text-uppercase tracking-wider">
                    Cuentas & Comisiones
                  </span>
                  <div className="p-2 rounded bg-warning bg-opacity-10 text-warning">
                    <CIcon icon={cilBank} size="lg" />
                  </div>
                </div>

                <h3 className="fw-bold text-body mb-1">
                  {formatMoneyDivisa(t4?.cuentas_empresa?.saldo_pen || 0, 'PEN')}
                </h3>

                <div className="small text-body-secondary">
                  <span>Comisiones hoy: </span>
                  <strong className="text-success">
                    {formatMoneyDivisa(t4?.comisiones_hoy?.monto_pen || 0, 'PEN')}
                  </strong>
                  {Number(t4?.comisiones_hoy?.monto_usd || 0) > 0 && (
                    <span> + {formatMoneyDivisa(t4?.comisiones_hoy?.monto_usd, 'USD')}</span>
                  )}
                </div>

                {Number(t4?.cuentas_empresa?.saldo_usd || 0) > 0 && (
                  <div className="small text-body-secondary mt-1">
                    Cuentas USD: <strong>{formatMoneyDivisa(t4?.cuentas_empresa?.saldo_usd, 'USD')}</strong>
                  </div>
                )}
              </div>
            ) : (
              // Vista EMPLEADO: Cuentas asignadas y Remesas pendientes por entregar en sede
              <div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-body-secondary small fw-semibold text-uppercase tracking-wider">
                    Mis Cuentas & Pendientes
                  </span>
                  <div className="p-2 rounded bg-warning bg-opacity-10 text-warning">
                    <CIcon icon={cilDescription} size="lg" />
                  </div>
                </div>

                <h3 className="fw-bold text-body mb-1">
                  {formatMoneyDivisa(t4?.cuentas_empresa?.saldo_pen || 0, 'PEN')}
                </h3>

                <div className="small text-body-secondary">
                  <span>Por entregar: </span>
                  <strong className="text-danger">
                    {t4?.remesas_pendientes_entrega?.cantidad || 0} giros
                  </strong>
                  <span> ({formatMoneyDivisa(t4?.remesas_pendientes_entrega?.monto_pen || 0, 'PEN')})</span>
                </div>
              </div>
            )}

            <div className="pt-3 mt-2 border-top border-light-subtle d-flex justify-content-between align-items-center">
              <span className="badge bg-warning bg-opacity-10 text-dark border border-warning-subtle">
                {esAdminOSupervisor
                  ? `${t4?.cuentas_empresa?.cuentas_count || 0} ctas. corporativas`
                  : `${t4?.cuentas_empresa?.cuentas_count || 0} ctas. asignadas`}
              </span>
              <CButton
                color="link"
                className="p-0 text-decoration-none small fw-semibold text-warning d-flex align-items-center gap-1"
                onClick={() =>
                  navigate(esAdminOSupervisor ? '/cuentas/operaciones' : '/remesas/entrega')
                }
              >
                {esAdminOSupervisor ? 'Operaciones' : 'Entregar'} <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>
    </CRow>
  )
}

TarjetasKpiDashboard.propTypes = {
  kpis: PropTypes.object,
  rol: PropTypes.string,
}

export default TarjetasKpiDashboard

