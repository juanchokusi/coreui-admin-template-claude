import React from 'react'
import PropTypes from 'prop-types'
import {
  CRow,
  CCol,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilReload,
  cilWarning,
  cilCheckCircle,
  cilBuilding,
  cilLockLocked,
  cilArrowRight,
} from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import SelectGenerico from '../../components/common/SelectGenerico'

const BarraContextoDashboard = ({
  sucursales = [],
  sucursalSeleccionada = 0,
  onCambiarSucursal,
  esAdminOSupervisor = false,
  nombreEmpresa = '',
  nombreSucursalActual = '',
  alertaCaja = 'ABIERTA_HOY',
  alertas = {},
  onRefrescar,
  cargando = false,
  ultimaActualizacion = null,
}) => {
  const navigate = useNavigate()

  // Opciones de sucursal para Admin / Supervisor
  const opcionesSucursal = [
    { value: 0, label: '🏢 Todas las Sucursales (Consolidado Empresa)' },
    ...sucursales.map((s) => ({
      value: Number(s.id_sucursal),
      label: `📍 ${s.nombre}`,
    })),
  ]

  const renderBadgeCaja = () => {
    switch (alertaCaja) {
      case 'ABIERTA_HOY':
        return (
          <CBadge color="success" className="p-2 fs-7 d-inline-flex align-items-center gap-1">
            <CIcon icon={cilCheckCircle} size="sm" />
            Caja Abierta Hoy
          </CBadge>
        )
      case 'PENDIENTE_CIERRE':
        return (
          <CBadge color="danger" className="p-2 fs-7 d-inline-flex align-items-center gap-1">
            <CIcon icon={cilLockLocked} size="sm" />
            Caja Previa Sin Cerrar
          </CBadge>
        )
      case 'CERRADA_HOY':
        return (
          <CBadge color="secondary" className="p-2 fs-7 d-inline-flex align-items-center gap-1">
            <CIcon icon={cilCheckCircle} size="sm" />
            Caja de Hoy Cerrada
          </CBadge>
        )
      case 'SIN_CAJA_HOY':
      default:
        return (
          <CBadge color="warning" className="p-2 fs-7 text-dark d-inline-flex align-items-center gap-1">
            <CIcon icon={cilWarning} size="sm" />
            Sin Caja Abierta Hoy
          </CBadge>
        )
    }
  }

  return (
    <div className="mb-4">
      {/* Tarjeta de Encabezado y Filtro de Sucursal */}
      <CardGenerico className="border-0 shadow-sm p-3 mb-3">
        <CRow className="align-items-center g-3">
          <CCol xs={12} md={esAdminOSupervisor ? 4 : 7}>
            <div className="d-flex align-items-center gap-2">
              <div className="p-2 rounded bg-primary bg-opacity-10 text-primary">
                <CIcon icon={cilBuilding} size="xl" />
              </div>
              <div>
                <h4 className="fw-bold mb-0 text-body">
                  {nombreEmpresa || 'Panel Operativo'}
                </h4>
                <div className="small text-body-secondary d-flex align-items-center gap-2 flex-wrap">
                  <span>Sucursal activa de sesión: <strong>{nombreSucursalActual || 'Principal'}</strong></span>
                  {ultimaActualizacion && (
                    <span className="badge bg-secondary bg-opacity-25 text-body-secondary">
                      Act. {ultimaActualizacion}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </CCol>

          {/* Selector de Sucursal exclusivo para Admin / Supervisor (RN-DSH-01) */}
          {esAdminOSupervisor && (
            <CCol xs={12} sm={8} md={5}>
              <div className="d-flex align-items-center gap-2">
                <label className="fw-semibold small text-body-secondary text-nowrap mb-0">
                  Alcance Métricas:
                </label>
                <div className="flex-grow-1">
                  <SelectGenerico
                    name="filtro_sucursal_dashboard"
                    options={opcionesSucursal}
                    value={Number(sucursalSeleccionada || 0)}
                    onChange={(val) => onCambiarSucursal && onCambiarSucursal(Number(val))}
                    placeholder="Seleccionar sucursal..."
                    searchable={true}
                  />
                </div>
              </div>
            </CCol>
          )}

          {/* Estado de Caja y Botón de Refresco */}
          <CCol xs={12} sm={esAdminOSupervisor ? 4 : 5} md={3} className="text-sm-end d-flex align-items-center justify-content-sm-end gap-2">
            <div>{renderBadgeCaja()}</div>
            <CButton
              color="primary"
              variant="outline"
              size="sm"
              onClick={onRefrescar}
              disabled={cargando}
              title="Actualizar métricas en vivo"
              className="d-flex align-items-center gap-1 shadow-sm"
            >
              {cargando ? (
                <CSpinner size="sm" />
              ) : (
                <CIcon icon={cilReload} size="sm" />
              )}
              <span className="d-none d-md-inline">Refrescar</span>
            </CButton>
          </CCol>
        </CRow>
      </CardGenerico>

      {/* Banner de Alertas Inteligentes (RN-DSH-05) */}
      {alertaCaja === 'PENDIENTE_CIERRE' && (
        <CAlert color="danger" className="d-flex align-items-center justify-content-between p-3 mb-3 shadow-sm border-0">
          <div className="d-flex align-items-center gap-2">
            <CIcon icon={cilLockLocked} size="xl" className="flex-shrink-0" />
            <div>
              <strong className="d-block">¡Atención: Caja del día anterior pendiente de cierre!</strong>
              <span className="small">
                Existe un turno de caja que no fue cerrado. Debe realizar el arqueo y cierre antes de continuar operando (RN-CAJ-05).
              </span>
            </div>
          </div>
          <CButton
            color="danger"
            size="sm"
            className="flex-shrink-0 text-white"
            onClick={() => navigate('/caja/cajas')}
          >
            Ir a Cajas <CIcon icon={cilArrowRight} size="sm" />
          </CButton>
        </CAlert>
      )}

      {alertaCaja === 'SIN_CAJA_HOY' && Number(sucursalSeleccionada) !== 0 && (
        <CAlert color="warning" className="d-flex align-items-center justify-content-between p-3 mb-3 shadow-sm border-0 text-dark">
          <div className="d-flex align-items-center gap-2">
            <CIcon icon={cilWarning} size="xl" className="flex-shrink-0 text-warning" />
            <div>
              <strong className="d-block">Sucursal sin caja abierta para hoy</strong>
              <span className="small">
                Para recibir o entregar remesas en ventanilla y registrar ingresos/egresos en efectivo, primero debe abrir caja (RN-CAJ-09).
              </span>
            </div>
          </div>
          <CButton
            color="warning"
            size="sm"
            className="flex-shrink-0 text-dark fw-semibold"
            onClick={() => navigate('/caja/apertura')}
          >
            Aperturar Turno <CIcon icon={cilArrowRight} size="sm" />
          </CButton>
        </CAlert>
      )}

      {/* Alerta de Sobregiro en Cuentas o Agentes */}
      {(alertas.agentes_sobregirados_count > 0 || alertas.cuentas_sobregiradas_count > 0) && (
        <CAlert color="info" className="d-flex align-items-center justify-content-between p-2 mb-3 shadow-sm border-0">
          <div className="d-flex align-items-center gap-2">
            <CIcon icon={cilWarning} size="lg" className="flex-shrink-0 text-info" />
            <span className="small">
              Aviso de liquidez: Existen{' '}
              {alertas.agentes_sobregirados_count > 0 && (
                <strong>{alertas.agentes_sobregirados_count} agente(s) corresponsal(es) </strong>
              )}
              {alertas.agentes_sobregirados_count > 0 && alertas.cuentas_sobregiradas_count > 0 && 'y '}
              {alertas.cuentas_sobregiradas_count > 0 && (
                <strong>{alertas.cuentas_sobregiradas_count} cuenta(s) corporativa(s) </strong>
              )}
              con saldo negativo o en sobregiro comercial.
            </span>
          </div>
          <CButton
            color="info"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/cuentas/operaciones')}
          >
            Ver Saldos <CIcon icon={cilArrowRight} size="sm" />
          </CButton>
        </CAlert>
      )}
    </div>
  )
}

BarraContextoDashboard.propTypes = {
  sucursales: PropTypes.array,
  sucursalSeleccionada: PropTypes.number,
  onCambiarSucursal: PropTypes.func,
  esAdminOSupervisor: PropTypes.bool,
  nombreEmpresa: PropTypes.string,
  nombreSucursalActual: PropTypes.string,
  alertaCaja: PropTypes.string,
  alertas: PropTypes.object,
  onRefrescar: PropTypes.func,
  cargando: PropTypes.bool,
  ultimaActualizacion: PropTypes.string,
}

export default BarraContextoDashboard

