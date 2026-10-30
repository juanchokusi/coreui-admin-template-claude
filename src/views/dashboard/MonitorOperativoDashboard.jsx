import React, { useState } from 'react'
import PropTypes from 'prop-types'
import {
  CRow,
  CCol,
  CCardBody,
  CCardHeader,
  CBadge,
  CButton,
  CNav,
  CNavItem,
  CNavLink,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCash,
  cilCreditCard,
  cilSend,
  cilArrowRight,
  cilCheckCircle,
  cilWarning,
  cilUser,
} from '@coreui/icons'
import { useNavigate } from 'react-router-dom'
import CardGenerico from '../../components/common/CardGenerico'
import LogoEntidad from '../../components/common/LogoEntidad'
import { formatMoneyDivisa } from '../../utils/validaciones'

const MonitorOperativoDashboard = ({
  cajasDia = [],
  agentesActivos = [],
  remesasPendientes = [],
  cargando = false,
}) => {
  const navigate = useNavigate()
  const [pestañaIzquierda, setPestañaIzquierda] = useState('cajas') // 'cajas' | 'agentes'

  const formatearHora = (fechaIso) => {
    if (!fechaIso) return '-'
    try {
      const d = new Date(fechaIso)
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } catch {
      return '-'
    }
  }

  return (
    <CRow className="g-4 mb-4">
      {/* -------------------------------------------------------------------- */}
      {/* COLUMNA IZQUIERDA: Monitor en Vivo Cajas y Agentes (RN-DSH-02)       */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} lg={6}>
        <CardGenerico className="border-0 shadow-sm h-100">
          <CCardHeader className="bg-transparent border-bottom-0 pb-0 pt-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <h5 className="fw-bold mb-0 text-body">Monitor Operativo en Vivo</h5>
              <span className="small text-body-secondary">
                Estado de ventanillas y corresponsales activos
              </span>
            </div>

            {/* Pestañas conmutables Cajas / Agentes */}
            <CNav variant="pills" className="card-header-pills small">
              <CNavItem>
                <CNavLink
                  active={pestañaIzquierda === 'cajas'}
                  onClick={() => setPestañaIzquierda('cajas')}
                  style={{ cursor: 'pointer', padding: '4px 10px' }}
                  className="fw-semibold"
                >
                  <CIcon icon={cilCash} className="me-1" size="sm" />
                  Cajas ({cajasDia.length})
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink
                  active={pestañaIzquierda === 'agentes'}
                  onClick={() => setPestañaIzquierda('agentes')}
                  style={{ cursor: 'pointer', padding: '4px 10px' }}
                  className="fw-semibold"
                >
                  <CIcon icon={cilCreditCard} className="me-1" size="sm" />
                  Agentes ({agentesActivos.length})
                </CNavLink>
              </CNavItem>
            </CNav>
          </CCardHeader>

          <CCardBody className="px-3 py-2">
            {/* PESTAÑA 1: Cajas del Día */}
            {pestañaIzquierda === 'cajas' && (
              <div className="table-responsive" style={{ maxHeight: '340px' }}>
                <CTable hover align="middle" small className="mb-0">
                  <CTableHead className="text-body-secondary small text-uppercase">
                    <CTableRow>
                      <CTableHeaderCell>Cajero / Sede</CTableHeaderCell>
                      <CTableHeaderCell className="text-center">Apertura</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Saldo Estimado</CTableHeaderCell>
                      <CTableHeaderCell className="text-center">Estado</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {cajasDia.length === 0 ? (
                      <CTableRow>
                        <CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">
                          No se registran cajas aperturadas hoy.
                        </CTableDataCell>
                      </CTableRow>
                    ) : (
                      cajasDia.map((c) => (
                        <CTableRow key={c.id_caja}>
                          <CTableDataCell>
                            <div className="fw-semibold text-body d-flex align-items-center gap-1">
                              <CIcon icon={cilUser} size="sm" className="text-body-secondary" />
                              {c.cajero_nombre}
                              {c.es_mi_caja && (
                                <CBadge color="primary" className="ms-1 px-1 py-0 fs-8">
                                  Tú
                                </CBadge>
                              )}
                            </div>
                            <div className="small text-body-secondary">{c.sucursal_nombre}</div>
                          </CTableDataCell>
                          <CTableDataCell className="text-center small text-body-secondary">
                            {formatearHora(c.fecha_apertura)}
                          </CTableDataCell>
                          <CTableDataCell className="text-end fw-bold text-success">
                            {formatMoneyDivisa(c.saldo_estimado || 0, 'PEN')}
                          </CTableDataCell>
                          <CTableDataCell className="text-center">
                            {c.estado === 'ABIERTA' ? (
                              <CBadge color="success" className="px-2 py-1">
                                ABIERTA
                              </CBadge>
                            ) : (
                              <CBadge color="secondary" className="px-2 py-1">
                                CERRADA
                              </CBadge>
                            )}
                          </CTableDataCell>
                        </CTableRow>
                      ))
                    )}
                  </CTableBody>
                </CTable>
              </div>
            )}

            {/* PESTAÑA 2: Agentes Corresponsales */}
            {pestañaIzquierda === 'agentes' && (
              <div className="table-responsive" style={{ maxHeight: '340px' }}>
                <CTable hover align="middle" small className="mb-0">
                  <CTableHead className="text-body-secondary small text-uppercase">
                    <CTableRow>
                      <CTableHeaderCell>Entidad / Agente</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">POS (Cuenta)</CTableHeaderCell>
                      <CTableHeaderCell className="text-end">Gaveta (Ef.)</CTableHeaderCell>
                      <CTableHeaderCell className="text-center">Turno</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {agentesActivos.length === 0 ? (
                      <CTableRow>
                        <CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">
                          No hay agentes bancarios activos configurados.
                        </CTableDataCell>
                      </CTableRow>
                    ) : (
                      agentesActivos.map((a) => (
                        <CTableRow key={a.id_agente}>
                          <CTableDataCell>
                            <div className="d-flex align-items-center gap-2">
                              <LogoEntidad
                                src={a.banco_logo_url}
                                nombre={a.banco_nombre}
                                tipo="banco"
                                size={28}
                              />
                              <div>
                                <div className="fw-semibold text-body text-truncate" style={{ maxWidth: '140px' }}>
                                  {a.nombre_agente}
                                </div>
                                <div className="small text-body-secondary">
                                  {a.banco_abreviatura || a.banco_nombre} • {a.numero_cuenta}
                                </div>
                              </div>
                            </div>
                          </CTableDataCell>
                          <CTableDataCell className="text-end small">
                            <span className={Number(a.saldo_cuenta_actual) < 0 ? 'text-danger fw-bold' : 'text-body'}>
                              {formatMoneyDivisa(a.saldo_cuenta_actual, a.moneda)}
                            </span>
                          </CTableDataCell>
                          <CTableDataCell className="text-end small">
                            <span className={Number(a.saldo_efectivo_actual) < 0 ? 'text-danger fw-bold' : 'text-body'}>
                              {formatMoneyDivisa(a.saldo_efectivo_actual, a.moneda)}
                            </span>
                          </CTableDataCell>
                          <CTableDataCell className="text-center">
                            {a.estado_turno === 'ABIERTA' ? (
                              <CBadge color="success" className="px-2 py-1" title={a.cajero_turno ? `Operador: ${a.cajero_turno}` : ''}>
                                ACTIVO
                              </CBadge>
                            ) : (
                              <CBadge color="secondary" className="px-2 py-1">
                                SIN TURNO
                              </CBadge>
                            )}
                          </CTableDataCell>
                        </CTableRow>
                      ))
                    )}
                  </CTableBody>
                </CTable>
              </div>
            )}

            {/* Acceso Rápido Inferior */}
            <div className="d-flex justify-content-between align-items-center pt-3 border-top mt-2">
              <span className="small text-body-secondary">
                {pestañaIzquierda === 'cajas' ? 'Gestión y arqueos de caja' : 'Apertura y operaciones de agente'}
              </span>
              <CButton
                color="primary"
                variant="ghost"
                size="sm"
                className="d-flex align-items-center gap-1 fw-semibold p-0"
                onClick={() =>
                  navigate(pestañaIzquierda === 'cajas' ? '/caja/cajas' : '/cuentas/operaciones-agente')
                }
              >
                {pestañaIzquierda === 'cajas' ? 'Ir al Módulo de Cajas' : 'Consola de Agentes'}{' '}
                <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* -------------------------------------------------------------------- */}
      {/* COLUMNA DERECHA: Top 10 Remesas Pendientes de Cobro (RN-DSH-05)      */}
      {/* -------------------------------------------------------------------- */}
      <CCol xs={12} lg={6}>
        <CardGenerico className="border-0 shadow-sm h-100">
          <CCardHeader className="bg-transparent border-bottom-0 pb-0 pt-3 px-3 d-flex justify-content-between align-items-center">
            <div>
              <h5 className="fw-bold mb-0 text-body">Remesas Pendientes de Entrega</h5>
              <span className="small text-body-secondary">
                Giros en destino listos para ser pagados al beneficiario
              </span>
            </div>
            <CBadge color="danger" className="px-2 py-1">
              {remesasPendientes.length} pendientes
            </CBadge>
          </CCardHeader>

          <CCardBody className="px-3 py-2">
            <div className="table-responsive" style={{ maxHeight: '340px' }}>
              <CTable hover align="middle" small className="mb-0">
                <CTableHead className="text-body-secondary small text-uppercase">
                  <CTableRow>
                    <CTableHeaderCell>Código / Beneficiario</CTableHeaderCell>
                    <CTableHeaderCell>Origen</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Importe</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Acción</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {remesasPendientes.length === 0 ? (
                    <CTableRow>
                      <CTableDataCell colSpan={4} className="text-center py-4 text-body-secondary">
                        <CIcon icon={cilCheckCircle} size="xl" className="text-success mb-2 d-block mx-auto" />
                        ¡Excelente! No hay remesas pendientes de entrega en esta sede.
                      </CTableDataCell>
                    </CTableRow>
                  ) : (
                    remesasPendientes.map((r) => (
                      <CTableRow key={r.id_remesa}>
                        <CTableDataCell>
                          <div className="d-flex align-items-center gap-1">
                            <span className="badge bg-primary bg-opacity-10 text-primary font-monospace fs-8">
                              {r.codigo_remesa}
                            </span>
                            {r.modo_entrega === 'EFECTIVO' ? (
                              <CBadge color="success" className="px-1 py-0 fs-8">
                                Ef.
                              </CBadge>
                            ) : (
                              <CBadge color="info" className="px-1 py-0 fs-8">
                                Banco
                              </CBadge>
                            )}
                          </div>
                          <div className="fw-semibold text-body text-truncate" style={{ maxWidth: '160px' }}>
                            {r.beneficiario_nombre}
                          </div>
                        </CTableDataCell>
                        <CTableDataCell className="small text-body-secondary">
                          {r.sucursal_origen_nombre}
                        </CTableDataCell>
                        <CTableDataCell className="text-end fw-bold text-body">
                          {formatMoneyDivisa(r.monto, r.moneda)}
                        </CTableDataCell>
                        <CTableDataCell className="text-center">
                          <CButton
                            color="success"
                            size="sm"
                            variant="outline"
                            className="py-0 px-2 fw-semibold"
                            onClick={() => navigate(`/remesas/entrega?buscar=${r.codigo_remesa}`)}
                            title="Ir a entregar este giro"
                          >
                            Entregar
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    ))
                  )}
                </CTableBody>
              </CTable>
            </div>

            {/* Acceso Rápido Inferior */}
            <div className="d-flex justify-content-between align-items-center pt-3 border-top mt-2">
              <span className="small text-body-secondary">
                Bandeja de entrega y liquidación de giros
              </span>
              <CButton
                color="success"
                variant="ghost"
                size="sm"
                className="d-flex align-items-center gap-1 fw-semibold p-0"
                onClick={() => navigate('/remesas/entrega')}
              >
                Ver Bandeja Completa <CIcon icon={cilArrowRight} size="sm" />
              </CButton>
            </div>
          </CCardBody>
        </CardGenerico>
      </CCol>
    </CRow>
  )
}

MonitorOperativoDashboard.propTypes = {
  cajasDia: PropTypes.array,
  agentesActivos: PropTypes.array,
  remesasPendientes: PropTypes.array,
  cargando: PropTypes.bool,
}

export default MonitorOperativoDashboard

