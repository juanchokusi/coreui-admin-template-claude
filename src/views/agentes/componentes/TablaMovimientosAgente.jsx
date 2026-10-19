import React from 'react'
import PropTypes from 'prop-types'
import {
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CButton,
  CSpinner,
  CTooltip,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPrint, cilBan, cilReload, cilBank } from '@coreui/icons'

const TablaMovimientosAgente = ({
  agente,
  movimientos,
  loading,
  puedeAnular,
  onAnularClick,
  onImprimirClick,
  onRefresh,
}) => {
  if (!agente) {
    return (
      <div className="text-center py-5 text-muted">
        <CIcon icon={cilBank} size="3xl" className="mb-3 text-secondary opacity-50" />
        <h5>Ningún agente bancario seleccionado</h5>
        <p className="mb-0">
          Haga clic en <strong>"Seleccionar Agente"</strong> en la parte superior para elegir un agente asignado a su sucursal.
        </p>
      </div>
    )
  }

  const formatMoneda = (val) => {
    if (val === null || val === undefined || val === '') return '-'
    const num = Number(val)
    return `S/. ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const formatHora = (fechaIso) => {
    if (!fechaIso) return '-'
    try {
      const d = new Date(fechaIso)
      return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    } catch {
      return fechaIso
    }
  }

  const tieneTurnoAbierto = agente.estado_turno === 'ABIERTA'

  return (
    <div className="tabla-movimientos-agente">
      {/* Barra de Herramientas de la Tabla */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="small text-muted">
          Mostrando <strong>{movimientos.length}</strong> movimiento(s) de <strong>{agente.nombre_agente}</strong>
        </div>
        <div>
          <CButton
            color="light"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            title="Refrescar lista de movimientos"
            className="border"
          >
            <CIcon icon={cilReload} spin={loading} className="me-1" />
            Actualizar
          </CButton>
        </div>
      </div>

      <div className="table-responsive border rounded bg-white shadow-sm">
        <CTable hover align="middle" className="mb-0" style={{ fontSize: '0.84rem' }}>
          <CTableHead color="light">
            <CTableRow>
              <CTableHeaderCell style={{ width: '55px' }}>#</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '85px' }}>Hora</CTableHeaderCell>
              <CTableHeaderCell>Tipo Operación</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '120px' }}>Voucher</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '130px' }}>Cuenta POS</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '130px' }}>Efectivo Cajón</CTableHeaderCell>
              <CTableHeaderCell>Observación</CTableHeaderCell>
              <CTableHeaderCell>Registrado por</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '85px' }} className="text-center">Estado</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '95px' }} className="text-center">Acciones</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody>
            {loading ? (
              <CTableRow>
                <CTableDataCell colSpan={10} className="text-center py-5">
                  <CSpinner size="sm" color="primary" className="me-2" />
                  Cargando movimientos del agente...
                </CTableDataCell>
              </CTableRow>
            ) : movimientos.length === 0 ? (
              <CTableRow>
                <CTableDataCell colSpan={10} className="text-center py-5 text-muted">
                  <div className="fst-italic">
                    No se registraron movimientos en este agente para la fecha seleccionada.
                  </div>
                </CTableDataCell>
              </CTableRow>
            ) : (
              movimientos.map((mov, index) => {
                const esActivo = mov.estado === 'ACTIVO'
                const ctaIng = Number(mov.monto_cuenta_ing || 0)
                const ctaSal = Number(mov.monto_cuenta_sal || 0)
                const efeIng = Number(mov.monto_efectivo_ing || 0)
                const efeSal = Number(mov.monto_efectivo_sal || 0)

                return (
                  <CTableRow
                    key={mov.id_transaccion_agente || index}
                    className={!esActivo ? 'table-light text-muted' : ''}
                  >
                    <CTableDataCell className="text-muted font-monospace">
                      {mov.id_transaccion_agente}
                    </CTableDataCell>
                    <CTableDataCell className="font-monospace">
                      {formatHora(mov.fecha_tran)}
                    </CTableDataCell>
                    <CTableDataCell>
                      <strong className={!esActivo ? 'text-decoration-line-through text-muted' : 'text-dark'}>
                        {mov.tipo_transaccion_nombre}
                      </strong>
                    </CTableDataCell>
                    <CTableDataCell>
                      {mov.nro_operacion ? (
                        <span className="badge bg-light text-dark border font-monospace">
                          {mov.nro_operacion}
                        </span>
                      ) : (
                        <span className="text-muted small">---</span>
                      )}
                    </CTableDataCell>

                    {/* Impacto en Cuenta POS */}
                    <CTableDataCell className="text-end font-monospace">
                      {ctaIng > 0 ? (
                        <strong className="text-success">+{formatMoneda(ctaIng)}</strong>
                      ) : ctaSal > 0 ? (
                        <strong className="text-danger">-{formatMoneda(ctaSal)}</strong>
                      ) : (
                        <span className="text-muted">S/. 0.00</span>
                      )}
                    </CTableDataCell>

                    {/* Impacto en Efectivo Cajón */}
                    <CTableDataCell className="text-end font-monospace">
                      {efeIng > 0 ? (
                        <strong className="text-success">+{formatMoneda(efeIng)}</strong>
                      ) : efeSal > 0 ? (
                        <strong className="text-danger">-{formatMoneda(efeSal)}</strong>
                      ) : (
                        <span className="text-muted">S/. 0.00</span>
                      )}
                    </CTableDataCell>

                    <CTableDataCell className="text-truncate" style={{ maxWidth: '180px' }} title={mov.observacion}>
                      {mov.observacion || <span className="text-muted small">---</span>}
                    </CTableDataCell>
                    <CTableDataCell className="small">
                      {mov.empleado_nombre || 'N/A'}
                    </CTableDataCell>
                    <CTableDataCell className="text-center">
                      <CBadge color={esActivo ? 'success' : 'secondary'}>
                        {mov.estado}
                      </CBadge>
                    </CTableDataCell>
                    <CTableDataCell className="text-center">
                      <div className="btn-group btn-group-sm">
                        <CTooltip content="Imprimir constancia térmica">
                          <CButton
                            color="light"
                            size="sm"
                            className="border text-primary"
                            onClick={() => onImprimirClick(mov)}
                          >
                            <CIcon icon={cilPrint} size="sm" />
                          </CButton>
                        </CTooltip>

                        {puedeAnular && esActivo && tieneTurnoAbierto && (
                          <CTooltip content="Anular operación (Revierte saldos)">
                            <CButton
                              color="light"
                              size="sm"
                              className="border text-danger"
                              onClick={() => onAnularClick(mov)}
                            >
                              <CIcon icon={cilBan} size="sm" />
                            </CButton>
                          </CTooltip>
                        )}
                      </div>
                    </CTableDataCell>
                  </CTableRow>
                )
              })
            )}
          </CTableBody>
        </CTable>
      </div>
    </div>
  )
}

TablaMovimientosAgente.propTypes = {
  agente: PropTypes.object,
  movimientos: PropTypes.array.isRequired,
  loading: PropTypes.bool,
  puedeAnular: PropTypes.bool,
  onAnularClick: PropTypes.func.isRequired,
  onImprimirClick: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
}

export default TablaMovimientosAgente
