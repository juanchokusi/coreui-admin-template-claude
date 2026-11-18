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
  cilArrowBottom,
  cilMoney,
  cilTransfer,
  cilChartLine,
  cilWarning,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../utils/validaciones'

export const TabIngresosSucursal = ({ datos = [], totales = {}, cargando = false, error = null }) => {
  const columns = useMemo(
    () => [
      {
        name: 'Fecha',
        selector: (row) => row.fecha,
        sortable: true,
        width: '105px',
        cell: (row) => <span className="fw-semibold">{row.fecha}</span>,
      },
      {
        name: 'Sucursal',
        selector: (row) => row.sucursal,
        sortable: true,
        minWidth: '150px',
        cell: (row) => <span className="text-body fw-bold">{row.sucursal}</span>,
      },
      {
        name: 'Saldo Inicial',
        selector: (row) => Number(row.saldo_inicial || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => (
          <span className="text-secondary fw-semibold">
            {formatMoneySoles(row.saldo_inicial)}
          </span>
        ),
      },
      {
        name: 'Importe (Giro)',
        selector: (row) => Number(row.importe || 0),
        sortable: true,
        right: true,
        width: '130px',
        cell: (row) => (
          <span className="text-body fw-bold">
            {formatMoneySoles(row.importe)}
          </span>
        ),
      },
      {
        name: 'Cargo',
        selector: (row) => Number(row.cargo || 0),
        sortable: true,
        right: true,
        width: '100px',
        cell: (row) => formatMoneySoles(row.cargo),
      },
      {
        name: 'Otros',
        selector: (row) => Number(row.otros || 0),
        sortable: true,
        right: true,
        width: '95px',
        cell: (row) => formatMoneySoles(row.otros),
      },
      {
        name: 'Transf. Recibidas',
        selector: (row) => Number(row.transf_recibidas || 0),
        sortable: true,
        right: true,
        width: '140px',
        cell: (row) => formatMoneySoles(row.transf_recibidas),
      },
      {
        name: 'Ajustes',
        selector: (row) => Number(row.ajustes || 0),
        sortable: true,
        right: true,
        width: '100px',
        cell: (row) => formatMoneySoles(row.ajustes),
      },
      {
        name: 'Otros Ing.',
        selector: (row) => Number(row.otros_ing || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.otros_ing),
      },
      {
        name: 'Comisión',
        selector: (row) => Number(row.comision || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => (
          <span className="text-success fw-bold">
            {formatMoneySoles(row.comision)}
          </span>
        ),
      },
      {
        name: 'Recargas',
        selector: (row) => Number(row.recargas || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.recargas),
      },
      {
        name: 'Retiro Agte/Asoc',
        selector: (row) => Number(row.retiro_agte_asoc || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => formatMoneySoles(row.retiro_agte_asoc),
      },
      {
        name: 'Tras. Efe Agte>>Sucu',
        selector: (row) => Number(row.traslado_efe_agte_sucu || 0),
        sortable: true,
        right: true,
        width: '160px',
        cell: (row) => (
          <span className="text-info fw-semibold">
            {formatMoneySoles(row.traslado_efe_agte_sucu)}
          </span>
        ),
      },
      {
        name: 'Tras. Efe Sucu>>Sucu',
        selector: (row) => Number(row.traslado_efe_sucu_sucu || 0),
        sortable: true,
        right: true,
        width: '160px',
        cell: (row) => (
          <span className="text-info fw-semibold">
            {formatMoneySoles(row.traslado_efe_sucu_sucu)}
          </span>
        ),
      },
      {
        name: 'Total Ingreso',
        selector: (row) => Number(row.total_ingreso || 0),
        sortable: true,
        right: true,
        width: '140px',
        cell: (row) => (
          <CBadge color="success" className="px-2 py-1" style={{ fontSize: '0.85rem' }}>
            {formatMoneySoles(row.total_ingreso)}
          </CBadge>
        ),
      },
    ],
    [],
  )

  if (error) {
    return (
      <CAlert color="danger" className="d-flex align-items-center gap-2">
        <CIcon icon={cilWarning} size="xl" />
        <div>
          <strong>Error al cargar ingresos:</strong> {error}
        </div>
      </CAlert>
    )
  }

  const totalTrasladosEntrantes =
    Number(totales.total_traslado_efe_agte_sucu || 0) +
    Number(totales.total_traslado_efe_sucu_sucu || 0)

  return (
    <div>
      {/* Tarjetas KPI de Ingresos */}
      <CRow className="g-3 mb-4">
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-success h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Total Ingresos de Caja</span>
                <CIcon icon={cilArrowBottom} className="text-success" />
              </div>
              <h5 className="fw-bold mb-0 text-success">
                {formatMoneySoles(totales.total_general_ingreso || 0)}
              </h5>
              <div className="text-muted small mt-1">Suma de todas las entradas</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-primary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Importe Remesas</span>
                <CIcon icon={cilMoney} className="text-primary" />
              </div>
              <h5 className="fw-bold mb-0 text-primary">
                {formatMoneySoles(totales.total_importe || 0)}
              </h5>
              <div className="text-muted small mt-1">Capital captado para giros</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-info h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Comisiones Remesas</span>
                <CIcon icon={cilChartLine} className="text-info" />
              </div>
              <h5 className="fw-bold mb-0 text-info">
                {formatMoneySoles(totales.total_comision || 0)}
              </h5>
              <div className="text-muted small mt-1">Tarifas cobradas en ventanilla</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-warning h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Traslados Entrantes</span>
                <CIcon icon={cilTransfer} className="text-warning" />
              </div>
              <h5 className="fw-bold mb-0 text-warning-emphasis">
                {formatMoneySoles(totalTrasladosEntrantes)}
              </h5>
              <div className="text-muted small mt-1">Desde agentes y otras sedes</div>
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Grilla Principal */}
      <CardGenerico className="border-0 shadow-sm">
        <div className="card-header bg-transparent border-0 pt-3 pb-0 d-flex justify-content-between align-items-center">
          <h6 className="fw-bold mb-0 text-body">
            Matriz Diaria de Ingresos por Sucursal
          </h6>
          <span className="badge bg-secondary-subtle text-secondary small">
            {datos.length} registros encontrados
          </span>
        </div>
        <div className="card-body p-2">
          {cargando ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <div className="mt-2 text-muted small">Cargando desglose de ingresos...</div>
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
                  No se registraron ingresos en el período y sucursal seleccionados.
                </div>
              }
            />
          )}
        </div>
      </CardGenerico>
    </div>
  )
}

export default TabIngresosSucursal
