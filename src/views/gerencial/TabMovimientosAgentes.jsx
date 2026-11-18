import React, { useMemo, useState } from 'react'
import {
  CRow,
  CCol,
  CBadge,
  CSpinner,
  CAlert,
  CButton,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilBank,
  cilMoney,
  cilArrowTop,
  cilArrowBottom,
  cilChartPie,
  cilSettings,
  cilWarning,
  cilSpeedometer,
  cilWallet,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../utils/validaciones'
import ModalConfigurarMetasAgente from './ModalConfigurarMetasAgente'

export const TabMovimientosAgentes = ({
  datos = [],
  totales = {},
  cargando = false,
  error = null,
  token = null,
  onRecargar = null,
}) => {
  const [modalMetasVisible, setModalMetasVisible] = useState(false)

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
        name: 'Banco',
        selector: (row) => row.banco,
        sortable: true,
        minWidth: '120px',
        cell: (row) => <span className="text-body fw-bold">{row.banco}</span>,
      },
      {
        name: 'Agente Corresponsal',
        selector: (row) => row.nombre_agente,
        sortable: true,
        minWidth: '150px',
        cell: (row) => (
          <span className="fw-semibold text-primary">{row.nombre_agente}</span>
        ),
      },
      {
        name: 'Nro. Cuenta',
        selector: (row) => row.nro_cuenta,
        sortable: true,
        minWidth: '130px',
        cell: (row) => (
          <code className="text-body-secondary small">{row.nro_cuenta || '—'}</code>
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
        name: 'Com. Atención',
        selector: (row) => Number(row.comision_atencion_agente || 0),
        sortable: true,
        right: true,
        width: '130px',
        cell: (row) => (
          <span className="text-success fw-bold">
            {formatMoneySoles(row.comision_atencion_agente)}
          </span>
        ),
      },
      {
        name: 'Otros Gastos',
        selector: (row) => Number(row.otros_gastos || 0),
        sortable: true,
        right: true,
        width: '115px',
        cell: (row) => (
          <span className="text-secondary fw-semibold">
            {formatMoneySoles(row.otros_gastos)}
          </span>
        ),
      },
      {
        name: 'Saldo Cuenta',
        selector: (row) => Number(row.saldo_cuenta || 0),
        sortable: true,
        right: true,
        width: '130px',
        cell: (row) => (
          <span className="text-primary fw-semibold">
            {formatMoneySoles(row.saldo_cuenta)}
          </span>
        ),
      },
      {
        name: 'Saldo Efectivo',
        selector: (row) => Number(row.saldo_efectivo || 0),
        sortable: true,
        right: true,
        width: '125px',
        cell: (row) => (
          <span className="text-dark fw-semibold">
            {formatMoneySoles(row.saldo_efectivo)}
          </span>
        ),
      },
      {
        name: 'Gastos Agente',
        selector: (row) => Number(row.gastos_agente || 0),
        sortable: true,
        right: true,
        width: '120px',
        cell: (row) => (
          <span className="text-danger fw-semibold">
            {formatMoneySoles(row.gastos_agente)}
          </span>
        ),
      },
      {
        name: 'Utilidad Agente',
        selector: (row) => Number(row.utilidad_agente || 0),
        sortable: true,
        right: true,
        width: '135px',
        cell: (row) => {
          const val = Number(row.utilidad_agente || 0)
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
      {
        name: 'Movs',
        selector: (row) => Number(row.movimientos || 0),
        sortable: true,
        center: true,
        width: '90px',
        cell: (row) => (
          <CBadge color="secondary" className="px-2 py-1">
            {row.movimientos || 0}
          </CBadge>
        ),
      },
      {
        name: 'Acumulado',
        selector: (row) => Number(row.acumulado || 0),
        sortable: true,
        center: true,
        width: '100px',
        cell: (row) => (
          <CBadge color="primary" className="px-2 py-1">
            {row.acumulado || 0}
          </CBadge>
        ),
      },
      {
        name: 'Meta',
        selector: (row) => Number(row.meta || 0),
        sortable: true,
        center: true,
        width: '90px',
        cell: (row) => (
          <CBadge color="dark" className="px-2 py-1">
            {row.meta || 0}
          </CBadge>
        ),
      },
      {
        name: 'Diferencia',
        selector: (row) => Number(row.diferencia || 0),
        sortable: true,
        center: true,
        width: '110px',
        cell: (row) => {
          const diff = Number(row.diferencia || 0)
          return (
            <CBadge
              color={diff >= 0 ? 'success' : 'danger'}
              className="px-2 py-1 fw-bold"
            >
              {diff >= 0 ? `+${diff}` : `${diff}`}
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
          <strong>Error al cargar reporte de agentes:</strong> {error}
        </div>
      </CAlert>
    )
  }

  return (
    <div>
      {/* Barra de Acciones Específicas de la Pestaña */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex align-items-center gap-2">
          <CIcon icon={cilBank} className="text-primary" size="lg" />
          <h5 className="fw-bold mb-0 text-body">
            Rendimiento y Metas de Agentes Corresponsales
          </h5>
        </div>
        <CButton
          color="primary"
          variant="outline"
          size="sm"
          className="d-flex align-items-center gap-2 fw-semibold"
          onClick={() => setModalMetasVisible(true)}
        >
          <CIcon icon={cilSettings} />
          Configurar Metas Mensuales
        </CButton>
      </div>

      {/* Tarjetas KPI de Resumen Ejecutivo de Agentes */}
      <CRow className="g-3 mb-4">
        {/* Total Movimientos */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-info h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Movimientos</span>
                <CIcon icon={cilSpeedometer} className="text-info" />
              </div>
              <h5 className="fw-bold mb-0 text-info">
                {totales.total_movimientos || 0}
              </h5>
              <div className="text-muted small mt-1">Operaciones del día</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Comisiones Ganadas (Atención) */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-success h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Comisión Atención</span>
                <CIcon icon={cilMoney} className="text-success" />
              </div>
              <h5 className="fw-bold mb-0 text-success">
                {formatMoneySoles(totales.total_comision_atencion_agente || 0)}
              </h5>
              <div className="text-muted small mt-1">Ingresos por atención</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Comisiones ITF */}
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

        {/* Gastos de Agente */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-warning h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Gastos Agente</span>
                <CIcon icon={cilArrowBottom} className="text-warning" />
              </div>
              <h5 className="fw-bold mb-0 text-warning-emphasis">
                {formatMoneySoles(totales.total_gastos_agente || 0)}
              </h5>
              <div className="text-muted small mt-1">Egresos operativos</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Utilidad Neta Agentes */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-primary h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Utilidad Agentes</span>
                <CIcon icon={cilChartPie} className="text-primary" />
              </div>
              <h5
                className={`fw-bold mb-0 ${
                  Number(totales.total_utilidad_agente || 0) >= 0
                    ? 'text-primary'
                    : 'text-danger'
                }`}
              >
                {formatMoneySoles(totales.total_utilidad_agente || 0)}
              </h5>
              <div className="text-muted small mt-1">Margen neto canal</div>
            </div>
          </CardGenerico>
        </CCol>

        {/* Saldos Totales en Cuenta */}
        <CCol xs={12} sm={6} md={3} lg={2}>
          <CardGenerico className="border-0 shadow-sm border-start border-4 border-dark h-100">
            <div className="card-body p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="small text-muted fw-semibold">Saldo Cuentas</span>
                <CIcon icon={cilWallet} className="text-dark" />
              </div>
              <h5 className="fw-bold mb-0 text-dark">
                {formatMoneySoles(totales.total_saldo_cuenta || 0)}
              </h5>
              <div className="text-muted small mt-1">Fondos en bancos</div>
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
                  No se encontraron movimientos de agentes en el rango de fechas seleccionado.
                </p>
              </div>
            }
          />
        </div>
      </CardGenerico>

      {/* Modal de Configuración de Metas */}
      <ModalConfigurarMetasAgente
        visible={modalMetasVisible}
        onClose={() => setModalMetasVisible(false)}
        token={token}
        onMetasGuardadas={() => {
          if (onRecargar) onRecargar()
        }}
      />
    </div>
  )
}

export default TabMovimientosAgentes

