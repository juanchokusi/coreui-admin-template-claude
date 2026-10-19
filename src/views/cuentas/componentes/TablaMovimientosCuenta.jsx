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

const TablaMovimientosCuenta = ({
  cuenta,
  movimientos,
  loading,
  puedeVerHistorial,
  onAnularClick,
  onImprimirClick,
  onRefresh,
}) => {
  if (!cuenta) {
    return (
      <div className="text-center py-5 text-muted">
        <CIcon icon={cilBank} size="3xl" className="mb-3 text-secondary opacity-50" />
        <h5>Ninguna cuenta seleccionada</h5>
        <p className="mb-0">
          Haga clic en <strong>"Seleccionar Cuenta"</strong> en la parte superior para elegir una cuenta corporativa.
        </p>
      </div>
    )
  }

  const simboloMoneda = cuenta.moneda === 'USD' ? '$' : 'S/.'

  const formatMonto = (monto) => {
    if (monto === null || monto === undefined || monto === '') return '-'
    const num = Number(monto)
    return `${simboloMoneda} ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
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

  return (
    <div className="tabla-movimientos-cuenta">
      {/* Barra de Herramientas de la Tabla */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="small text-muted">
          Mostrando <strong>{movimientos.length}</strong> movimiento(s)
        </div>
        <div>
          <CButton
            color="light"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            title="Refrescar movimientos"
            className="border"
          >
            <CIcon icon={cilReload} spin={loading} className="me-1" />
            Actualizar
          </CButton>
        </div>
      </div>

      <div className="table-responsive border rounded bg-white shadow-sm">
        <CTable hover align="middle" className="mb-0" style={{ fontSize: '0.86rem' }}>
          <CTableHead color="light">
            <CTableRow>
              <CTableHeaderCell style={{ width: '60px' }}>#</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '90px' }}>Hora</CTableHeaderCell>
              <CTableHeaderCell>Tipo Operación</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '100px' }}>Naturaleza</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '130px' }}>Voucher</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '120px' }}>Ingreso (+)</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '120px' }}>Egreso (-)</CTableHeaderCell>
              <CTableHeaderCell>Observación</CTableHeaderCell>
              <CTableHeaderCell>Registrado por</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '90px' }} className="text-center">Estado</CTableHeaderCell>
              <CTableHeaderCell style={{ width: '100px' }} className="text-center">Acciones</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody>
            {loading ? (
              <CTableRow>
                <CTableDataCell colSpan={11} className="text-center py-5">
                  <CSpinner size="sm" color="primary" className="me-2" />
                  Cargando movimientos de la cuenta...
                </CTableDataCell>
              </CTableRow>
            ) : movimientos.length === 0 ? (
              <CTableRow>
                <CTableDataCell colSpan={11} className="text-center py-5 text-muted">
                  <div className="fst-italic">
                    No se registraron movimientos en esta cuenta para la fecha seleccionada.
                  </div>
                </CTableDataCell>
              </CTableRow>
            ) : (
              movimientos.map((mov, index) => {
                const esIngreso = mov.naturaleza === 'INGRESO'
                const esActivo = mov.estado === 'ACTIVO'

                return (
                  <CTableRow
                    key={mov.id_transaccion_cuenta || index}
                    className={!esActivo ? 'table-light text-muted' : ''}
                  >
                    <CTableDataCell className="text-muted font-monospace">
                      {mov.id_transaccion_cuenta}
                    </CTableDataCell>
                    <CTableDataCell className="font-monospace">
                      {formatHora(mov.fecha_tran)}
                    </CTableDataCell>
                    <CTableDataCell>
                      <strong className={!esActivo ? 'text-decoration-line-through text-muted' : ''}>
                        {mov.tipo_transaccion_nombre}
                      </strong>
                    </CTableDataCell>
                    <CTableDataCell>
                      <CBadge color={esIngreso ? 'success' : 'danger'}>
                        {mov.naturaleza}
                      </CBadge>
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
                    <CTableDataCell className="text-end">
                      {esIngreso ? (
                        <strong className="text-success">
                          {formatMonto(mov.monto_ing)}
                        </strong>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      {!esIngreso ? (
                        <strong className="text-danger">
                          {formatMonto(mov.monto_sal)}
                        </strong>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-truncate" style={{ maxWidth: '200px' }} title={mov.observacion}>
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

                        {puedeVerHistorial && esActivo && (
                          <CTooltip content="Anular movimiento (Revierte saldo)">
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

TablaMovimientosCuenta.propTypes = {
  cuenta: PropTypes.object,
  movimientos: PropTypes.array.isRequired,
  loading: PropTypes.bool,
  puedeVerHistorial: PropTypes.bool,
  onAnularClick: PropTypes.func.isRequired,
  onImprimirClick: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
}

export default TablaMovimientosCuenta
