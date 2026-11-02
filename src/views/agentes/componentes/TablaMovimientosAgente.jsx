import React, { useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  CBadge,
  CButton,
  CTooltip,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPrint, cilBan, cilReload, cilBank } from '@coreui/icons'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import { formatMoneySoles, formatMoneyDivisa } from '../../../utils/validaciones'

const TablaMovimientosAgente = ({
  agente,
  movimientos,
  loading,
  puedeAnular,
  onAnularClick,
  onImprimirClick,
  onRefresh,
}) => {
  const moneda = agente?.moneda || 'PEN'
  const simboloMoneda = moneda === 'USD' ? '$' : 'S/.'

  const formatMoneda = (val) => {
    if (val === null || val === undefined || val === '') return '-'
    if (moneda === 'USD') return formatMoneyDivisa(val, 'USD')
    return formatMoneySoles(val)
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

  const tieneTurnoAbierto = agente?.estado_turno === 'ABIERTA'

  // Definición de Columnas para DataTableGenerico
  const columns = useMemo(() => {
    return [
      {
        name: '# ID',
        selector: (row) => row.id_transaccion_agente,
        width: '80px',
        sortable: true,
        cell: (row) => (
          <span className="text-muted font-monospace small">
            #{row.id_transaccion_agente}
          </span>
        ),
      },
      {
        name: 'Hora',
        selector: (row) => row.fecha_tran,
        width: '95px',
        sortable: true,
        cell: (row) => (
          <span className="font-monospace small">
            {formatHora(row.fecha_tran)}
          </span>
        ),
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
        name: 'Voucher',
        selector: (row) => row.nro_operacion || '',
        width: '120px',
        sortable: true,
        cell: (row) => (
          row.nro_operacion ? (
            <span className="badge bg-body-secondary text-body border font-monospace">
              {row.nro_operacion}
            </span>
          ) : (
            <span className="text-muted small">---</span>
          )
        ),
      },
      {
        name: 'Cuenta POS',
        selector: (row) => Number(row.monto_cuenta_ing || 0) - Number(row.monto_cuenta_sal || 0),
        right: true,
        width: '135px',
        sortable: true,
        cell: (row) => {
          const ctaIng = Number(row.monto_cuenta_ing || 0)
          const ctaSal = Number(row.monto_cuenta_sal || 0)
          if (ctaIng > 0) {
            return <strong className="text-success font-monospace">+{formatMoneda(ctaIng)}</strong>
          }
          if (ctaSal > 0) {
            return <strong className="text-danger font-monospace">-{formatMoneda(ctaSal)}</strong>
          }
          return <span className="text-muted font-monospace">{simboloMoneda} 0.00</span>
        },
      },
      {
        name: 'Efectivo Cajón',
        selector: (row) => Number(row.monto_efectivo_ing || 0) - Number(row.monto_efectivo_sal || 0),
        right: true,
        width: '135px',
        sortable: true,
        cell: (row) => {
          const efeIng = Number(row.monto_efectivo_ing || 0)
          const efeSal = Number(row.monto_efectivo_sal || 0)
          if (efeIng > 0) {
            return <strong className="text-success font-monospace">+{formatMoneda(efeIng)}</strong>
          }
          if (efeSal > 0) {
            return <strong className="text-danger font-monospace">-{formatMoneda(efeSal)}</strong>
          }
          return <span className="text-muted font-monospace">{simboloMoneda} 0.00</span>
        },
      },
      {
        name: 'Observación',
        selector: (row) => row.observacion || '',
        cell: (row) => (
          <span className="text-truncate d-inline-block" style={{ maxWidth: '200px' }} title={row.observacion}>
            {row.observacion || <span className="text-muted small">---</span>}
          </span>
        ),
      },
      {
        name: 'Registrado por',
        selector: (row) => row.empleado_nombre || '',
        width: '130px',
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
        cell: (row) => (
          <CBadge color={row.estado === 'ACTIVO' ? 'success' : 'secondary'}>
            {row.estado}
          </CBadge>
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

              {puedeAnular && esActivo && tieneTurnoAbierto && (
                <CTooltip content="Anular operación (Revierte saldos)">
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
  }, [agente, puedeAnular, tieneTurnoAbierto, simboloMoneda, onImprimirClick, onAnularClick])

  if (!agente) {
    return (
      <CardGenerico className="text-center py-5 border-dashed">
        <CIcon icon={cilBank} size="3xl" className="mb-3 text-secondary opacity-50" />
        <h5 className="text-body fw-bold">Ningún agente bancario seleccionado</h5>
        <p className="mb-0 text-muted">
          Seleccione un agente bancario en la barra superior o haga clic en <strong>"Cambiar / Operar Agente"</strong> para comenzar.
        </p>
      </CardGenerico>
    )
  }

  return (
    <div className="tabla-movimientos-agente">
      {/* Barra de Herramientas de la Tabla */}
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="small text-muted">
          Mostrando <strong>{movimientos.length}</strong> movimiento(s) de <strong>{agente.nombre_agente}</strong>
        </div>
        <div>
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            title="Refrescar lista de movimientos"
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
        nombreExportacion={`movimientos_${agente.nombre_agente?.replace(/\s+/g, '_') || 'agente'}`}
        paginationPerPage={15}
        noDataText="No se registraron movimientos en este agente para la fecha seleccionada."
      />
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
