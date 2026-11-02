import React, { useMemo } from 'react'
import PropTypes from 'prop-types'
import { CBadge, CButton, CTooltip, CRow, CCol } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPrint, cilBan, cilReload, cilBank } from '@coreui/icons'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'

const TablaMovimientosCuenta = ({
  cuenta,
  movimientos,
  loading,
  puedeVerHistorial,
  onAnularClick,
  onImprimirClick,
  onRefresh,
}) => {
  const simboloMoneda = cuenta?.moneda === 'USD' ? '$' : 'S/.'

  const formatMonto = (monto) => {
    if (monto === null || monto === undefined || monto === '') return '-'
    const num = Number(monto)
    return `${simboloMoneda} ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const formatHora = (fechaIso) => {
    if (!fechaIso) return '-'
    try {
      const d = new Date(fechaIso)
      return d.toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    } catch {
      return fechaIso
    }
  }

  // Componente de fila expandible para ver detalles técnicos y de auditoría
  const ExpandedComponent = ({ data }) => {
    const esIngreso = data.naturaleza === 'INGRESO'
    const esActivo = data.estado === 'ACTIVO'

    return (
      <FilaExpandibleGenerica>
        <CRow className="g-3">
          <CCol md={4} sm={12}>
            <div className="small text-muted mb-1 fw-bold">DATOS DE LA TRANSACCIÓN</div>
            <div className="small mb-1">
              <strong>ID Transacción:</strong>{' '}
              <span className="font-monospace">#{data.id_transaccion_cuenta}</span>
            </div>
            <div className="small mb-1">
              <strong>Fecha y Hora:</strong>{' '}
              {data.fecha_tran ? new Date(data.fecha_tran).toLocaleString('es-PE') : '-'}
            </div>
            <div className="small mb-1">
              <strong>Operación:</strong> {data.tipo_transaccion_nombre}
            </div>
            <div className="small">
              <strong>Naturaleza:</strong>{' '}
              <CBadge color={esIngreso ? 'success' : 'danger'}>
                {data.naturaleza} ({esIngreso ? '+' : '-'})
              </CBadge>
            </div>
          </CCol>

          <CCol md={4} sm={12}>
            <div className="small text-muted mb-1 fw-bold">DETALLE DE MONTOS Y CUENTAS</div>
            <div className="small mb-1">
              <strong>Cuenta Origen:</strong>{' '}
              <span className="font-monospace">
                {data.nro_cuenta || cuenta?.numero_cuenta || '-'}
              </span>
            </div>
            {data.nro_cuenta_dest && (
              <div className="small mb-1">
                <strong>Cuenta Destino:</strong>{' '}
                <span className="font-monospace">{data.nro_cuenta_dest}</span>
              </div>
            )}
            <div className="small mb-1">
              <strong>Nro. Voucher / Op:</strong>{' '}
              {data.nro_operacion ? (
                <span className="badge bg-body-secondary text-body border font-monospace">
                  {data.nro_operacion}
                </span>
              ) : (
                <span className="text-muted">No especificado</span>
              )}
            </div>
            <div className="small">
              <strong>Importe:</strong>{' '}
              <span
                className={`fw-bold font-monospace ${esIngreso ? 'text-success' : 'text-danger'}`}
              >
                {simboloMoneda}{' '}
                {Number((esIngreso ? data.monto_ing : data.monto_sal) || 0).toFixed(2)}
              </span>
            </div>
          </CCol>

          <CCol md={4} sm={12}>
            <div className="small text-muted mb-1 fw-bold">AUDITORÍA Y OBSERVACIONES</div>
            <div className="small mb-1">
              <strong>Registrado por:</strong> {data.empleado_nombre || 'No registrado'}
            </div>
            <div className="small mb-1">
              <strong>Estado actual:</strong>{' '}
              <CBadge color={esActivo ? 'success' : 'secondary'}>{data.estado}</CBadge>
            </div>
            <div className="small mt-2">
              <strong>Observación:</strong>
              <div className="p-2 mt-1 rounded bg-body-secondary border text-break">
                {data.observacion || <em className="text-muted">Sin observaciones adicionales.</em>}
              </div>
            </div>
          </CCol>
        </CRow>
      </FilaExpandibleGenerica>
    )
  }

  // Definición de columnas para DataTableGenerico
  const columns = useMemo(() => {
    return [
      {
        name: '# ID',
        selector: (row) => row.id_transaccion_cuenta,
        width: '80px',
        sortable: true,
        cell: (row) => (
          <span className="text-muted font-monospace small">#{row.id_transaccion_cuenta}</span>
        ),
      },
      {
        name: 'Hora',
        selector: (row) => row.fecha_tran,
        width: '95px',
        sortable: true,
        cell: (row) => <span className="font-monospace small">{formatHora(row.fecha_tran)}</span>,
      },
      {
        name: 'Tipo Operación',
        selector: (row) => row.tipo_transaccion_nombre,
        sortable: true,
        cell: (row) => {
          const esActivo = row.estado === 'ACTIVO'
          return (
            <strong className={!esActivo ? 'text-decoration-line-through text-muted' : 'text-body'}>
              {row.tipo_transaccion_nombre}
            </strong>
          )
        },
      },
      {
        name: 'Naturaleza',
        selector: (row) => row.naturaleza,
        width: '105px',
        center: true,
        sortable: true,
        cell: (row) => (
          <CBadge color={row.naturaleza === 'INGRESO' ? 'success' : 'danger'}>
            {row.naturaleza}
          </CBadge>
        ),
      },
      {
        name: 'Voucher',
        selector: (row) => row.nro_operacion || '',
        width: '120px',
        sortable: true,
        cell: (row) =>
          row.nro_operacion ? (
            <span className="badge bg-body-secondary text-body border font-monospace">
              {row.nro_operacion}
            </span>
          ) : (
            <span className="text-muted small">---</span>
          ),
      },
      {
        name: 'Ingreso (+)',
        selector: (row) => Number(row.monto_ing || 0),
        right: true,
        width: '125px',
        sortable: true,
        cell: (row) => {
          const ing = Number(row.monto_ing || 0)
          return ing > 0 ? (
            <strong className="text-success font-monospace">+{formatMonto(ing)}</strong>
          ) : (
            <span className="text-muted font-monospace">-</span>
          )
        },
      },
      {
        name: 'Egreso (-)',
        selector: (row) => Number(row.monto_sal || 0),
        right: true,
        width: '125px',
        sortable: true,
        cell: (row) => {
          const sal = Number(row.monto_sal || 0)
          return sal > 0 ? (
            <strong className="text-danger font-monospace">-{formatMonto(sal)}</strong>
          ) : (
            <span className="text-muted font-monospace">-</span>
          )
        },
      },
      {
        name: 'Observación',
        selector: (row) => row.observacion || '',
        cell: (row) => (
          <span
            className="text-truncate d-inline-block"
            style={{ maxWidth: '200px' }}
            title={row.observacion}
          >
            {row.observacion || <span className="text-muted small">---</span>}
          </span>
        ),
      },
      {
        name: 'Registrado por',
        selector: (row) => row.empleado_nombre || '',
        width: '140px',
        cell: (row) => (
          <span className="small text-truncate" title={row.empleado_nombre}>
            {row.empleado_nombre || 'N/A'}
          </span>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        center: true,
        width: '95px',
        sortable: true,
        cell: (row) => (
          <CBadge color={row.estado === 'ACTIVO' ? 'success' : 'secondary'}>{row.estado}</CBadge>
        ),
      },
      {
        name: 'Acciones',
        center: true,
        width: '100px',
        ignoreRowClick: true,
        cell: (row) => {
          const esActivo = row.estado === 'ACTIVO'
          return (
            <div className="btn-group btn-group-sm">
              <CTooltip content="Imprimir constancia térmica">
                <CButton
                  color="light"
                  size="sm"
                  className="border text-primary"
                  onClick={() => onImprimirClick(row)}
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
                    onClick={() => onAnularClick(row)}
                  >
                    <CIcon icon={cilBan} size="sm" />
                  </CButton>
                </CTooltip>
              )}
            </div>
          )
        },
      },
    ]
  }, [simboloMoneda, puedeVerHistorial, onImprimirClick, onAnularClick])

  if (!cuenta) {
    return (
      <CardGenerico className="text-center py-5 border-dashed">
        <CIcon icon={cilBank} size="3xl" className="mb-3 text-secondary opacity-50" />
        <h5 className="text-body fw-bold">Ninguna cuenta seleccionada</h5>
        <p className="mb-0 text-muted">
          Haga clic en <strong>"Seleccionar Cuenta"</strong> en la parte superior para elegir una
          cuenta de Asociado.
        </p>
      </CardGenerico>
    )
  }

  return (
    <div className="tabla-movimientos-cuenta">
      {/* Barra de Herramientas de la Tabla */}
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="small text-muted">
          Mostrando <strong>{movimientos.length}</strong> movimiento(s) de la cuenta{' '}
          <strong>{cuenta.numero_cuenta}</strong>
        </div>
        <div>
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            title="Refrescar movimientos"
            className="d-inline-flex align-items-center"
          >
            <CIcon icon={cilReload} spin={loading} className="me-1" />
            Actualizar
          </CButton>
        </div>
      </div>

      <DataTableGenerico
        columns={columns}
        data={movimientos}
        cargando={loading}
        buscador={true}
        exportar={true}
        nombreExportacion={`movimientos_cuenta_${cuenta.numero_cuenta || 'empresa'}`}
        paginationPerPage={15}
        expandableRows
        expandableRowsComponent={ExpandedComponent}
        noDataText="No se registraron movimientos en esta cuenta para la fecha seleccionada."
      />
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
