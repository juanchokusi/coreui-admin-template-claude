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
  cilUser,
  cilBank,
  cilMoney,
  cilArrowTop,
  cilArrowBottom,
  cilChartPie,
  cilWarning,
  cilTransfer,
  cilWallet,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../utils/validaciones'

export const TabMovimientosAsociados = ({
  datos = [],
  totales = {},
  cargando = false,
  error = null,
}) => {
  // Configuración de columnas para DataTableGenerico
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
        name: 'Usuario / Operador',
        selector: (row) => row.usuario,
        sortable: true,
        minWidth: '160px',
        cell: (row) => (
          <span className="fw-semibold text-body d-flex align-items-center gap-1">
            <CIcon icon={cilUser} size="sm" className="text-secondary" />
            {row.usuario}
          </span>
        ),
      },
      {
        name: 'Banco',
        selector: (row) => row.banco,
        sortable: true,
        minWidth: '120px',
        cell: (row) => <span className="text-body fw-bold">{row.banco}</span>,
      },
      {
        name: 'Nro. Cuenta Empresa',
        selector: (row) => row.nro_cuenta,
        sortable: true,
        minWidth: '140px',
        cell: (row) => (
          <code className="text-body-secondary small">{row.nro_cuenta || '—'}</code>
        ),
      },
      {
        name: 'Cant. Giros',
        selector: (row) => Number(row.cant_giros || 0),
        sortable: true,
        center: true,
        width: '110px',
        cell: (row) => (
          <CBadge color="info" className="px-2 py-1">
            {row.cant_giros || 0}
          </CBadge>
        ),
      },
      {
        name: 'Com. Telegiro',
        selector: (row) => Number(row.comision_telegiro || 0),
        sortable: true,
        right: true,
        width: '130px',
        cell: (row) => (
          <span className="text-danger fw-semibold">
            {formatMoneySoles(row.comision_telegiro)}
          </span>
        ),
      },
      {
        name: 'Com. ITF',
        selector: (row) => Number(row.comision_itf || 0),
        sortable: true,
        right: true,
        width: '110px',
        cell: (row) => (
          <span className="text-danger fw-semibold">
            {formatMoneySoles(row.comision_itf)}
          </span>
        ),
      },
      {
        name: 'Otros Gastos',
        selector: (row) => Number(row.otros_gastos || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => (
          <span className="text-secondary fw-semibold">
            {formatMoneySoles(row.otros_gastos)}
          </span>
        ),
      },
      {
        name: 'Saldo Cuenta',
        selector: (row) => Number(row.saldo || 0),
        sortable: true,
        right: true,
        width: '130px',
        cell: (row) => (
          <span className="text-primary fw-semibold">
            {formatMoneySoles(row.saldo)}
          </span>
        ),
      },
      {
        name: 'Gastos',
        selector: (row) => Number(row.gastos || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => (
          <span className="text-danger fw-semibold">
            {formatMoneySoles(row.gastos)}
          </span>
        ),
      },
      {
        name: 'Utilidad',
        selector: (row) => Number(row.utilidad || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => {
          const val = Number(row.utilidad || 0)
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
          <strong>Error al cargar reporte de asociados:</strong> {error}
        </div>
      </CAlert>
    )
  }

  return (
    <div>
      {/* Título de la Sección */}
      <div className="d-flex align-items-center gap-2 mb-3">
        <CIcon icon={cilUser} className="text-primary" size="lg" />
        <h5 className="fw-bold mb-0 text-body">
          Movimientos de Cuentas Asociadas (Cuentas Empresa y Despacho de Giros)
        </h5>
      </div>

      {/* Tarjetas KPI de Resumen Ejecutivo de Asociados */}
      <CRow className="g-3 mb-4">
        {/* Cantidad de Giros */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-info h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Cant. Giros</span>
                <CIcon icon={cilTransfer} className="text-info" />
              </div>
              <h5 className="fw-bold mb-0 text-info">
                {totales.total_cant_giros || 0}
              </h5>
              <div className="text-muted small mt-1">Giros despachados</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Comisión Telegiro */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-danger h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Com. Telegiro</span>
                <CIcon icon={cilArrowTop} className="text-danger" />
              </div>
              <h5 className="fw-bold mb-0 text-danger">
                {formatMoneySoles(totales.total_comision_telegiro || 0)}
              </h5>
              <div className="text-muted small mt-1">Costo banco x giro</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Comisión ITF */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-danger h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Total ITF</span>
                <CIcon icon={cilArrowTop} className="text-danger" />
              </div>
              <h5 className="fw-bold mb-0 text-danger">
                {formatMoneySoles(totales.total_comision_itf || 0)}
              </h5>
              <div className="text-muted small mt-1">Retenciones bancarias</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Otros Gastos Bancarios */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-warning h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Otros Gastos</span>
                <CIcon icon={cilArrowBottom} className="text-warning" />
              </div>
              <h5 className="fw-bold mb-0 text-warning-emphasis">
                {formatMoneySoles(totales.total_otros_gastos || 0)}
              </h5>
              <div className="text-muted small mt-1">Cargos financieros</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Utilidad Neta Asociados */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-success h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Utilidad Neta</span>
                <CIcon icon={cilChartPie} className="text-success" />
              </div>
              <h5
                className={`fw-bold mb-0 ${
                  Number(totales.total_utilidad || 0) >= 0
                    ? 'text-success'
                    : 'text-danger'
                }`}
              >
                {formatMoneySoles(totales.total_utilidad || 0)}
              </h5>
              <div className="text-muted small mt-1">Margen cuentas empresa</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Saldo Total en Cuentas Empresa */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-primary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Saldo Cuentas</span>
                <CIcon icon={cilWallet} className="text-primary" />
              </div>
              <h5 className="fw-bold mb-0 text-primary">
                {formatMoneySoles(totales.total_saldo_cuentas || 0)}
              </h5>
              <div className="text-muted small mt-1">Fondos corporativos</div>
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Tabla Detallada con DataTableGenerico */}
      <CardGenerico className="border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTableGenerico
            columns={columns}
            data={datos}
            progressPending={cargando}
            pagination
            paginationPerPage={15}
            paginationRowsPerPageOptions={[10, 15, 25, 50, 100]}
            noDataComponent={
              <div className="py-5 text-center text-muted">
                <CIcon icon={cilBank} size="3xl" className="opacity-50 mb-2" />
                <p className="mb-0">
                  No se encontraron movimientos de cuentas asociadas en el rango de fechas seleccionado.
                </p>
              </div>
            }
          />
        </div>
      </CardGenerico>
    </div>
  )
}

export default TabMovimientosAsociados

