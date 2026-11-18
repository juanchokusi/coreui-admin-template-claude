import React, { useMemo } from 'react'
import {
  CRow,
  CCol,
  CBadge,
  CSpinner,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilWallet,
  cilArrowTop,
  cilArrowBottom,
  cilClock,
  cilCheckCircle,
  cilMoney,
  cilChartPie,
  cilWarning,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../utils/validaciones'

export const TabFlujoCajaReal = ({ datos = [], totales = {}, cargando = false, error = null }) => {
  // Configuración de columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Fecha',
        selector: (row) => row.fecha,
        sortable: true,
        width: '110px',
        cell: (row) => <span className="fw-semibold">{row.fecha}</span>,
      },
      {
        name: 'Sucursal',
        selector: (row) => row.sucu,
        sortable: true,
        minWidth: '160px',
        cell: (row) => <span className="text-body fw-bold">{row.sucu}</span>,
      },
      {
        name: 'Ingresos',
        selector: (row) => Number(row.ingresos || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="text-success fw-semibold">
            {formatMoneySoles(row.ingresos)}
          </span>
        ),
      },
      {
        name: 'Egresos',
        selector: (row) => Number(row.egresos || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="text-danger fw-semibold">
            {formatMoneySoles(row.egresos)}
          </span>
        ),
      },
      {
        name: 'Saldo Total',
        selector: (row) => Number(row.saldo_total || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="fw-bold text-primary">
            {formatMoneySoles(row.saldo_total)}
          </span>
        ),
      },
      {
        name: 'Pendientes',
        selector: (row) => Number(row.pendientes || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="text-warning-emphasis fw-semibold">
            {formatMoneySoles(row.pendientes)}
          </span>
        ),
      },
      {
        name: 'Efectivo Neto',
        selector: (row) => Number(row.efectivo_neto || 0),
        sortable: true,
        right: true,
        cell: (row) => {
          const val = Number(row.efectivo_neto || 0)
          return (
            <CBadge
              color={val >= 0 ? 'info' : 'danger'}
              className="px-2 py-1 text-wrap"
              style={{ fontSize: '0.85rem' }}
            >
              {formatMoneySoles(val)}
            </CBadge>
          )
        },
      },
      {
        name: 'Utilidad x Sede',
        selector: (row) => Number(row.utilidad_sucursal || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="text-info-emphasis fw-semibold">
            {formatMoneySoles(row.utilidad_sucursal)}
          </span>
        ),
      },
      {
        name: 'Gastos Netos',
        selector: (row) => Number(row.gastos_netos || 0),
        sortable: true,
        right: true,
        cell: (row) => (
          <span className="text-secondary fw-semibold">
            {formatMoneySoles(row.gastos_netos)}
          </span>
        ),
      },
      {
        name: 'Ingreso Pasivo',
        selector: (row) => Number(row.ingreso_pasivo || 0),
        sortable: true,
        right: true,
        cell: (row) => {
          const val = Number(row.ingreso_pasivo || 0)
          return (
            <CBadge
              color={val >= 0 ? 'success' : 'danger'}
              className="px-2 py-1"
              style={{ fontSize: '0.85rem' }}
            >
              {formatMoneySoles(val)}
            </CBadge>
          )
        },
      },
    ],
    [],
  )

  if (error) {
    return (
      <CAlert color="danger" className="d-flex align-items-center gap-2">
        <CIcon icon={cilWarning} size="xl" />
        <div>
          <strong>Error al cargar reporte:</strong> {error}
        </div>
      </CAlert>
    )
  }

  return (
    <div>
      {/* Tarjetas KPI de Resumen Ejecutivo */}
      <CRow className="g-3 mb-4">
        {/* Ingresos */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-success h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Ingresos Totales</span>
                <CIcon icon={cilArrowBottom} className="text-success" />
              </div>
              <h5 className="fw-bold mb-0 text-success">
                {formatMoneySoles(totales.total_ingresos || 0)}
              </h5>
              <div className="text-muted small mt-1">Caja + Remesas</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Egresos */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-danger h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Egresos Totales</span>
                <CIcon icon={cilArrowTop} className="text-danger" />
              </div>
              <h5 className="fw-bold mb-0 text-danger">
                {formatMoneySoles(totales.total_egresos || 0)}
              </h5>
              <div className="text-muted small mt-1">Pagos + Gastos</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Saldo Total */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-primary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Saldo Total en Sistema</span>
                <CIcon icon={cilWallet} className="text-primary" />
              </div>
              <h5 className="fw-bold mb-0 text-primary">
                {formatMoneySoles(totales.total_saldo_total || 0)}
              </h5>
              <div className="text-muted small mt-1">Inicial + Ingresos - Egresos</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Remesas Pendientes */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-warning h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Pasivo Pendiente</span>
                <CIcon icon={cilClock} className="text-warning" />
              </div>
              <h5 className="fw-bold mb-0 text-warning-emphasis">
                {formatMoneySoles(totales.total_pendientes || 0)}
              </h5>
              <div className="text-muted small mt-1">Remesas por cobrar en sede</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Efectivo Neto */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-info h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Efectivo Neto Libre</span>
                <CIcon icon={cilMoney} className="text-info" />
              </div>
              <h5 className="fw-bold mb-0 text-info">
                {formatMoneySoles(totales.total_efectivo_neto || 0)}
              </h5>
              <div className="text-muted small mt-1">Saldo Total - Pendientes</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Utilidad x Sucursal */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-secondary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Utilidad x Sucursal</span>
                <CIcon icon={cilChartPie} className="text-secondary" />
              </div>
              <h5 className="fw-bold mb-0 text-body">
                {formatMoneySoles(totales.total_utilidad_sucursal || 0)}
              </h5>
              <div className="text-muted small mt-1">Comisiones Remesas + Agentes</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Gastos Netos */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-dark h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Gastos Netos Operativos</span>
                <CIcon icon={cilWarning} className="text-dark" />
              </div>
              <h5 className="fw-bold mb-0 text-body">
                {formatMoneySoles(totales.total_gastos_netos || 0)}
              </h5>
              <div className="text-muted small mt-1">Excluye remesas y traslados</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Ingreso Pasivo */}
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className={`border-0 shadow-sm border-start border-4 border-${Number(totales.total_ingreso_pasivo || 0) >= 0 ? 'success' : 'danger'} h-100`}>
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Ingreso Pasivo (Margen)</span>
                <CIcon icon={cilCheckCircle} className={Number(totales.total_ingreso_pasivo || 0) >= 0 ? 'text-success' : 'text-danger'} />
              </div>
              <h5 className={`fw-bold mb-0 text-${Number(totales.total_ingreso_pasivo || 0) >= 0 ? 'success' : 'danger'}`}>
                {formatMoneySoles(totales.total_ingreso_pasivo || 0)}
              </h5>
              <div className="text-muted small mt-1">Utilidad - Gastos Netos</div>
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Grilla Principal */}
      <CardGenerico className="border-0 shadow-sm">
        <div className="card-header bg-transparent border-0 pt-3 pb-0 d-flex justify-content-between align-items-center">
          <h6 className="fw-bold mb-0 text-body">
            Detalle Diario por Sucursal — Flujo de Caja Efectivo Real
          </h6>
          <span className="badge bg-secondary-subtle text-secondary small">
            {datos.length} registros encontrados
          </span>
        </div>
        <div className="card-body p-2">
          {cargando ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <div className="mt-2 text-muted small">Consolidando flujos de efectivo...</div>
            </div>
          ) : (
            <DataTableGenerico
              columns={columns}
              data={datos}
              pagination={true}
              paginationPerPage={15}
              paginationRowsPerPageOptions={[10, 15, 25, 50]}
              noDataComponent={
                <div className="text-center py-5 text-muted">
                  No se encontraron movimientos de caja en el período y sucursal seleccionados.
                </div>
              }
            />
          )}
        </div>
      </CardGenerico>
    </div>
  )
}

export default TabFlujoCajaReal
