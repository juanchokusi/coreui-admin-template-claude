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
  cilArrowTop,
  cilWarning,
  cilTransfer,
  cilIndustry,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../utils/validaciones'

export const TabGastosSucursal = ({ datos = [], totales = {}, cargando = false, error = null }) => {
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
        selector: (row) => row.sucu,
        sortable: true,
        minWidth: '150px',
        cell: (row) => <span className="text-body fw-bold">{row.sucu}</span>,
      },
      {
        name: 'Pendientes',
        selector: (row) => Number(row.pendientes || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => (
          <span className="text-warning-emphasis fw-semibold">
            {formatMoneySoles(row.pendientes)}
          </span>
        ),
      },
      {
        name: 'Giro Bancos',
        selector: (row) => Number(row.giro_bancos || 0),
        sortable: true,
        right: true,
        width: '115px',
        cell: (row) => formatMoneySoles(row.giro_bancos),
      },
      {
        name: 'Comisión Giros',
        selector: (row) => Number(row.comision_giros || 0),
        sortable: true,
        right: true,
        width: '125px',
        cell: (row) => formatMoneySoles(row.comision_giros),
      },
      {
        name: 'Comisión Retiro',
        selector: (row) => Number(row.comision_retiro || 0),
        sortable: true,
        right: true,
        width: '125px',
        cell: (row) => formatMoneySoles(row.comision_retiro),
      },
      {
        name: 'Transporte',
        selector: (row) => Number(row.transporte || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.transporte),
      },
      {
        name: 'Letras Bancos',
        selector: (row) => Number(row.letras_bancos || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => formatMoneySoles(row.letras_bancos),
      },
      {
        name: 'Útiles/Mante.',
        selector: (row) => Number(row.utiles_mante || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => formatMoneySoles(row.utiles_mante),
      },
      {
        name: 'Servicios',
        selector: (row) => Number(row.servicios || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.servicios),
      },
      {
        name: 'Alimentación',
        selector: (row) => Number(row.alimentacion || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => formatMoneySoles(row.alimentacion),
      },
      {
        name: 'Viáticos',
        selector: (row) => Number(row.viaticos || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.viaticos),
      },
      {
        name: 'Honorarios',
        selector: (row) => Number(row.honors || 0),
        sortable: true,
        right: true,
        width: '115px',
        cell: (row) => formatMoneySoles(row.honors),
      },
      {
        name: 'Imprevistos',
        selector: (row) => Number(row.imprevistos || 0),
        sortable: true,
        right: true,
        width: '115px',
        cell: (row) => formatMoneySoles(row.imprevistos),
      },
      {
        name: 'Impuestos',
        selector: (row) => Number(row.impuestos || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.impuestos),
      },
      {
        name: 'Alquiler',
        selector: (row) => Number(row.alquiler || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => formatMoneySoles(row.alquiler),
      },
      {
        name: 'Entregas (Giros)',
        selector: (row) => Number(row.entregas || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => (
          <span className="text-danger fw-bold">
            {formatMoneySoles(row.entregas)}
          </span>
        ),
      },
      {
        name: 'Tras. Cta. Agte',
        selector: (row) => Number(row.tras_cta_agte || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => formatMoneySoles(row.tras_cta_agte),
      },
      {
        name: 'Tras. Efec. Sucu',
        selector: (row) => Number(row.tras_efec_sucu || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => formatMoneySoles(row.tras_efec_sucu),
      },
      {
        name: 'Tras. Efec. Agte',
        selector: (row) => Number(row.tras_efec_agte || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => formatMoneySoles(row.tras_efec_agte),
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
        name: 'Total Gastos',
        selector: (row) => Number(row.total_gastos || 0),
        sortable: true,
        right: true,
        width: '140px',
        cell: (row) => (
          <CBadge color="danger" className="px-2 py-1" style={{ fontSize: '0.85rem' }}>
            {formatMoneySoles(row.total_gastos)}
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
          <strong>Error al cargar gastos:</strong> {error}
        </div>
      </CAlert>
    )
  }

  // Cálculos agrupados para los KPIs
  const totalEntregas = Number(totales.total_entregas || 0)
  const totalTrasladosSalientes =
    Number(totales.total_tras_cta_agte || 0) +
    Number(totales.total_tras_efec_sucu || 0) +
    Number(totales.total_tras_efec_agte || 0)
  const totalGastosOperativos =
    Number(totales.total_general_gastos || 0) - totalEntregas - totalTrasladosSalientes

  return (
    <div>
      {/* Tarjetas KPI de Gastos */}
      <CRow className="g-3 mb-4">
        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-danger h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Total Salidas de Caja</span>
                <CIcon icon={cilArrowTop} className="text-danger" />
              </div>
              <h5 className="fw-bold mb-0 text-danger">
                {formatMoneySoles(totales.total_general_gastos || 0)}
              </h5>
              <div className="text-muted small mt-1">Suma de todos los egresos</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-primary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Entregas de Remesas</span>
                <CIcon icon={cilArrowTop} className="text-primary" />
              </div>
              <h5 className="fw-bold mb-0 text-primary">
                {formatMoneySoles(totalEntregas)}
              </h5>
              <div className="text-muted small mt-1">Giros pagados en ventanilla</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-dark h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Gastos Operativos Puros</span>
                <CIcon icon={cilIndustry} className="text-dark" />
              </div>
              <h5 className="fw-bold mb-0 text-body">
                {formatMoneySoles(totalGastosOperativos)}
              </h5>
              <div className="text-muted small mt-1">Servicios, alquiler, personal, etc.</div>
            </div>
          </CardGenerico>
        </CCol>

        <CCol xs={12} sm={6} md={3}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-warning h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Traslados Salientes</span>
                <CIcon icon={cilTransfer} className="text-warning" />
              </div>
              <h5 className="fw-bold mb-0 text-warning-emphasis">
                {formatMoneySoles(totalTrasladosSalientes)}
              </h5>
              <div className="text-muted small mt-1">Hacia agentes y sucursales</div>
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Grilla Principal */}
      <CardGenerico className="border-0 shadow-sm">
        <div className="card-header bg-transparent border-0 pt-3 pb-0 d-flex justify-content-between align-items-center">
          <h6 className="fw-bold mb-0 text-body">
            Matriz Diaria de Gastos y Salidas por Sucursal
          </h6>
          <span className="badge bg-secondary-subtle text-secondary small">
            {datos.length} registros encontrados
          </span>
        </div>
        <div className="card-body p-2">
          {cargando ? (
            <div className="text-center py-5">
              <CSpinner color="primary" />
              <div className="mt-2 text-muted small">Cargando desglose de gastos...</div>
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
                  No se registraron gastos en el período y sucursal seleccionados.
                </div>
              }
            />
          )}
        </div>
      </CardGenerico>
    </div>
  )
}

export default TabGastosSucursal
