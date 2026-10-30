import React, { useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import {
  CCard,
  CCardBody,
  CCardFooter,
  CRow,
  CCol,
  CButtonGroup,
  CButton,
  CProgress,
  CSpinner,
} from '@coreui/react'
import { CChartLine } from '@coreui/react-chartjs'
import { getStyle } from '@coreui/utils'
import { formatMoneyDivisa } from '../../utils/validaciones'

const MainChart = ({
  labels = [],
  series = {},
  totales = {},
  resumenCanales = {},
  periodo = '7D',
  onCambiarPeriodo,
  moneda = 'PEN',
  onCambiarMoneda,
  cargando = false,
}) => {
  const chartRef = useRef(null)

  useEffect(() => {
    const handleColorSchemeChange = () => {
      if (chartRef.current) {
        setTimeout(() => {
          chartRef.current.options.scales.x.grid.borderColor = getStyle(
            '--cui-border-color-translucent',
          )
          chartRef.current.options.scales.x.grid.color = getStyle(
            '--cui-border-color-translucent',
          )
          chartRef.current.options.scales.x.ticks.color = getStyle('--cui-body-color')
          chartRef.current.options.scales.y.grid.borderColor = getStyle(
            '--cui-border-color-translucent',
          )
          chartRef.current.options.scales.y.grid.color = getStyle(
            '--cui-border-color-translucent',
          )
          chartRef.current.options.scales.y.ticks.color = getStyle('--cui-body-color')
          chartRef.current.update()
        })
      }
    }

    document.documentElement.addEventListener('ColorSchemeChange', handleColorSchemeChange)
    return () =>
      document.documentElement.removeEventListener('ColorSchemeChange', handleColorSchemeChange)
  }, [chartRef])

  const enviadasData = series?.remesas_enviadas || []
  const entregadasData = series?.remesas_entregadas || []
  const agentesData = series?.operaciones_agente || []

  // Resumen de canales para el footer (RN-DSH-04)
  const efVentanilla = resumenCanales?.efectivo_ventanilla || {}
  const asCuenta = resumenCanales?.asociado_cuenta || {}
  const agBancario = resumenCanales?.agente_bancario || {}
  const pendCobro = resumenCanales?.pendientes_cobro || {}

  return (
    <CCard className="mb-4 border-0 shadow-sm">
      <CCardBody>
        <CRow className="align-items-center mb-3 g-2">
          <CCol sm={6} md={5}>
            <div className="d-flex align-items-center gap-2">
              <h4 id="flujo-transaccional" className="card-title mb-0 fw-bold text-body">
                Evolución Transaccional
              </h4>
              {cargando && <CSpinner size="sm" color="primary" />}
            </div>
            <div className="small text-body-secondary">
              Remesas enviadas vs. entregadas y volumen en agentes corresponsales
            </div>
          </CCol>

          {/* Filtros de Período y Moneda (RN-DSH-04) */}
          <CCol sm={6} md={7} className="d-flex flex-wrap justify-content-sm-end gap-2">
            {/* Conmutador de Moneda */}
            <CButtonGroup size="sm" role="group" aria-label="Moneda">
              <CButton
                color={moneda === 'PEN' ? 'primary' : 'secondary'}
                variant={moneda === 'PEN' ? 'solid' : 'outline'}
                onClick={() => onCambiarMoneda && onCambiarMoneda('PEN')}
                disabled={cargando}
                className="fw-semibold px-2"
              >
                Soles (S/)
              </CButton>
              <CButton
                color={moneda === 'USD' ? 'primary' : 'secondary'}
                variant={moneda === 'USD' ? 'solid' : 'outline'}
                onClick={() => onCambiarMoneda && onCambiarMoneda('USD')}
                disabled={cargando}
                className="fw-semibold px-2"
              >
                Dólares ($)
              </CButton>
            </CButtonGroup>

            {/* Selector de Período */}
            <CButtonGroup size="sm" role="group" aria-label="Período">
              {[
                { key: '7D', label: '7 Días' },
                { key: 'MES', label: 'Mes Actual' },
                { key: 'ANIO', label: 'Año Actual' },
              ].map((p) => (
                <CButton
                  key={p.key}
                  color={periodo === p.key ? 'info' : 'secondary'}
                  variant={periodo === p.key ? 'solid' : 'outline'}
                  onClick={() => onCambiarPeriodo && onCambiarPeriodo(p.key)}
                  disabled={cargando}
                  className="fw-semibold px-2 text-nowrap"
                >
                  {p.label}
                </CButton>
              ))}
            </CButtonGroup>
          </CCol>
        </CRow>

        {/* Gráfico Lineal de 3 Series */}
        <div style={{ height: '320px', minHeight: '300px' }}>
          <CChartLine
            ref={chartRef}
            style={{ height: '100%', width: '100%' }}
            data={{
              labels: labels.length > 0 ? labels : ['-'],
              datasets: [
                {
                  label: `Remesas Enviadas (${moneda})`,
                  backgroundColor: 'rgba(13, 202, 240, 0.08)',
                  borderColor: '#0dcaf0',
                  pointBackgroundColor: '#0dcaf0',
                  pointHoverBackgroundColor: '#0dcaf0',
                  borderWidth: 2,
                  data: enviadasData,
                  fill: true,
                  tension: 0.3,
                },
                {
                  label: `Remesas Pagadas (${moneda})`,
                  backgroundColor: 'rgba(25, 135, 84, 0.08)',
                  borderColor: '#198754',
                  pointBackgroundColor: '#198754',
                  pointHoverBackgroundColor: '#198754',
                  borderWidth: 2,
                  data: entregadasData,
                  fill: true,
                  tension: 0.3,
                },
                {
                  label: `Ops. Agentes (${moneda})`,
                  backgroundColor: 'transparent',
                  borderColor: '#6f42c1',
                  pointBackgroundColor: '#6f42c1',
                  pointHoverBackgroundColor: '#6f42c1',
                  borderWidth: 2,
                  borderDash: [5, 4],
                  data: agentesData,
                  tension: 0.2,
                },
              ],
            }}
            options={{
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  display: true,
                  position: 'top',
                  labels: {
                    usePointStyle: true,
                    boxWidth: 8,
                  },
                },
                tooltip: {
                  callbacks: {
                    label: (context) => {
                      const val = context.parsed.y || 0
                      return ` ${context.dataset.label}: ${formatMoneyDivisa(val, moneda)}`
                    },
                  },
                },
              },
              scales: {
                x: {
                  grid: {
                    color: getStyle('--cui-border-color-translucent') || 'rgba(0,0,0,0.05)',
                    drawOnChartArea: true,
                  },
                  ticks: {
                    color: getStyle('--cui-body-color') || '#6c757d',
                  },
                },
                y: {
                  beginAtZero: true,
                  grid: {
                    color: getStyle('--cui-border-color-translucent') || 'rgba(0,0,0,0.05)',
                  },
                  ticks: {
                    color: getStyle('--cui-body-color') || '#6c757d',
                    callback: (value) => formatMoneyDivisa(value, moneda),
                  },
                },
              },
              elements: {
                line: {
                  tension: 0.3,
                },
                point: {
                  radius: 3,
                  hitRadius: 10,
                  hoverRadius: 5,
                },
              },
            }}
          />
        </div>
      </CCardBody>

      {/* Footer: Resumen por Canal de Liquidación (RN-DSH-04) */}
      <CCardFooter className="bg-body-tertiary p-3">
        <CRow xs={{ cols: 1 }} sm={{ cols: 2 }} lg={{ cols: 4 }} className="g-3 text-center">
          {/* Canal 1: Efectivo en Ventanilla */}
          <CCol>
            <div className="text-body-secondary small fw-semibold">Efectivo Ventanilla</div>
            <div className="fs-5 fw-bold text-success my-1">
              {formatMoneyDivisa(efVentanilla.monto || 0, moneda)}
            </div>
            <div className="small text-body-secondary mb-1">
              {efVentanilla.cantidad || 0} giros ({efVentanilla.porcentaje || 0}%)
            </div>
            <CProgress
              thin
              color="success"
              value={Number(efVentanilla.porcentaje || 0)}
              className="mt-1"
            />
          </CCol>

          {/* Canal 2: Desde Asociado (Cuentas Empresa) */}
          <CCol>
            <div className="text-body-secondary small fw-semibold">Cuentas Corporativas</div>
            <div className="fs-5 fw-bold text-warning my-1">
              {formatMoneyDivisa(asCuenta.monto || 0, moneda)}
            </div>
            <div className="small text-body-secondary mb-1">
              {asCuenta.cantidad || 0} giros ({asCuenta.porcentaje || 0}%)
            </div>
            <CProgress
              thin
              color="warning"
              value={Number(asCuenta.porcentaje || 0)}
              className="mt-1"
            />
          </CCol>

          {/* Canal 3: Desde Agente Bancario */}
          <CCol>
            <div className="text-body-secondary small fw-semibold">Agentes Corresponsales</div>
            <div className="fs-5 fw-bold text-primary my-1">
              {formatMoneyDivisa(agBancario.monto || 0, moneda)}
            </div>
            <div className="small text-body-secondary mb-1">
              {agBancario.cantidad || 0} giros ({agBancario.porcentaje || 0}%)
            </div>
            <CProgress
              thin
              color="primary"
              value={Number(agBancario.porcentaje || 0)}
              className="mt-1"
            />
          </CCol>

          {/* Canal 4: Pendientes de Cobro en el Período */}
          <CCol>
            <div className="text-body-secondary small fw-semibold">Pendientes de Cobro</div>
            <div className="fs-5 fw-bold text-danger my-1">
              {formatMoneyDivisa(pendCobro.monto || 0, moneda)}
            </div>
            <div className="small text-body-secondary mb-1">
              {pendCobro.cantidad || 0} giros en tránsito
            </div>
            <CProgress
              thin
              color="danger"
              value={pendCobro.cantidad > 0 ? 100 : 0}
              className="mt-1"
            />
          </CCol>
        </CRow>
      </CCardFooter>
    </CCard>
  )
}

MainChart.propTypes = {
  labels: PropTypes.array,
  series: PropTypes.object,
  totales: PropTypes.object,
  resumenCanales: PropTypes.object,
  periodo: PropTypes.string,
  onCambiarPeriodo: PropTypes.func,
  moneda: PropTypes.string,
  onCambiarMoneda: PropTypes.func,
  cargando: PropTypes.bool,
}

export default MainChart
