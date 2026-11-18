import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CRow,
  CCol,
  CButton,
  CBadge,
  CSpinner,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilWarning,
  cilReload,
  cilShieldAlt,
  cilCheckCircle,
  cilCash,
  cilBank,
} from '@coreui/icons'

import { useSession } from '../../../hooks/useSession'
import { remesasService } from '../../../services/remesasService'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const TabRemesasPendientesCobertura = () => {
  const { token } = useSession()

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [datos, setDatos] = useState(null)

  const cargarDatos = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await remesasService.obtenerRemesasPendientesCobertura(token)
      if (res?.exito) {
        setDatos(res)
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo obtener el semáforo de cobertura.')
      }
    } catch (err) {
      console.error('Error al cargar cobertura de remesas:', err)
      setErrorMsg(err.message || 'Error de conexión con el servidor.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const sucursales = datos?.sucursales || []
  const resumen = datos?.resumen_red || {}

  // Sedes en déficit o con riesgo
  const sedesEnRiesgo = useMemo(
    () => sucursales.filter((s) => s.pasivo_pendiente_pen > 0 && (s.semaforo_cobertura === 'DEFICIT' || s.semaforo_cobertura === 'SIN_CAJA')),
    [sucursales]
  )

  const renderBadgeSemaforo = (row) => {
    if (row.pasivo_pendiente_pen <= 0) {
      return (
        <CBadge color="secondary" className="px-2 py-1">
          Sin Compromisos
        </CBadge>
      )
    }

    switch (row.semaforo_cobertura) {
      case 'CUBIERTO':
        return (
          <CBadge color="success" className="px-2 py-1">
            🟢 Cubierto ({row.porcentaje_cobertura}%)
          </CBadge>
        )
      case 'AJUSTADO':
        return (
          <CBadge color="warning" className="px-2 py-1 text-dark fw-bold">
            🟡 Ajustado ({row.porcentaje_cobertura}%)
          </CBadge>
        )
      case 'DEFICIT':
        return (
          <CBadge color="danger" className="px-2 py-1 fw-bold">
            🔴 Déficit ({row.porcentaje_cobertura}%)
          </CBadge>
        )
      case 'SIN_CAJA':
        return (
          <CBadge color="dark" className="px-2 py-1">
            ⚪ Sin Caja Abierta
          </CBadge>
        )
      default:
        return <CBadge color="secondary">{row.semaforo_cobertura}</CBadge>
    }
  }

  // Columnas de la tabla de cobertura
  const columns = useMemo(
    () => [
      {
        name: 'Sede Destino Prevista',
        selector: (row) => row.nombre_sucursal,
        sortable: true,
        cell: (row) => (
          <div>
            <span className="fw-bold text-body">{row.nombre_sucursal}</span>
            {row.direccion && <div className="small text-body-secondary">{row.direccion}</div>}
          </div>
        ),
      },
      {
        name: 'Giros Pendientes',
        selector: (row) => Number(row.cantidad_pendientes || 0),
        sortable: true,
        cell: (row) => (
          <span className="badge bg-secondary-subtle text-secondary-emphasis px-2 py-1 fs-7">
            {row.cantidad_pendientes} giros
          </span>
        ),
      },
      {
        name: 'Pasivo en Soles (PEN)',
        selector: (row) => Number(row.pasivo_pendiente_pen || 0),
        sortable: true,
        cell: (row) => (
          <span className={`fw-bold ${row.pasivo_pendiente_pen > 0 ? 'text-danger' : 'text-body-secondary'}`}>
            {formatMoneySoles(row.pasivo_pendiente_pen)}
          </span>
        ),
      },
      {
        name: 'Antigüedad (Aging)',
        selector: (row) => Number(row.aging_mas3dias || 0),
        sortable: true,
        cell: (row) => (
          <div className="small">
            <span className="text-body-secondary">Hoy: {row.aging_hoy}</span> |{' '}
            <span className="text-warning-emphasis">1-3d: {row.aging_1a3dias}</span> |{' '}
            <span className={row.aging_mas3dias > 0 ? 'text-danger fw-bold' : 'text-body-secondary'}>
              &gt;3d: {row.aging_mas3dias}
            </span>
            {row.aging_mas3dias > 0 && (
              <div className="text-danger fw-semibold" style={{ fontSize: '0.72rem' }}>
                Rezagado: {formatMoneySoles(row.monto_aging_mas3dias)}
              </div>
            )}
          </div>
        ),
      },
      {
        name: 'Efectivo en Caja Abierta',
        selector: (row) => Number(row.saldo_efectivo_caja || 0),
        sortable: true,
        cell: (row) => (
          <div>
            {row.tiene_caja_abierta ? (
              <>
                <span className="fw-bold text-success">
                  {formatMoneySoles(row.saldo_efectivo_caja)}
                </span>
                <div className="small text-body-secondary">Cajero: {row.cajero_nombre}</div>
              </>
            ) : (
              <span className="badge bg-secondary-subtle text-body-tertiary">
                Sin caja abierta hoy
              </span>
            )}
          </div>
        ),
      },
      {
        name: 'Semáforo de Cobertura',
        selector: (row) => row.porcentaje_cobertura,
        sortable: true,
        cell: (row) => renderBadgeSemaforo(row),
      },
    ],
    []
  )

  return (
    <div>
      {/* Alerta de Error */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilWarning} />
          <span>{errorMsg}</span>
        </CAlert>
      )}

      {/* Alerta de Déficit de Liquidez si alguna sucursal está en riesgo */}
      {sedesEnRiesgo.length > 0 && (
        <CAlert color="warning" className="d-flex align-items-center gap-3 mb-4 shadow-sm">
          <CIcon icon={cilWarning} size="xl" className="text-warning flex-shrink-0" />
          <div className="small">
            <strong>Alerta de Cobertura en Ventanilla (RN-REM-08):</strong> Se identificaron{' '}
            <strong>{sedesEnRiesgo.length} sucursal(es)</strong> con déficit de efectivo frente a sus compromisos
            o sin caja abierta hoy (
            {sedesEnRiesgo.map((s) => s.nombre_sucursal).join(', ')}). Se sugiere autorizar un <strong>Traslado de Fondos</strong> de refuerzo.
          </div>
        </CAlert>
      )}

      {/* Tarjetas KPI de Cobertura */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={4}>
          <CardGenerico
            title="Pasivo Global Pendiente"
            icon={cilCash}
            className="shadow-sm border-top border-top-danger border-top-3"
          >
            <div className="fs-3 fw-bold text-danger mb-1">
              {loading ? <CSpinner size="sm" /> : formatMoneySoles(resumen.total_pasivo_pendiente_pen)}
            </div>
            <div className="small text-body-secondary">Total en Soles por desembolsar en la red</div>
          </CardGenerico>
        </CCol>

        <CCol sm={6} lg={4}>
          <CardGenerico
            title="Total Remesas Pendientes"
            icon={cilShieldAlt}
            className="shadow-sm border-top border-top-warning border-top-3"
          >
            <div className="fs-3 fw-bold text-warning-emphasis mb-1">
              {loading ? <CSpinner size="sm" /> : resumen.total_remesas_pendientes || 0}
            </div>
            <div className="small text-body-secondary">Giros en estado REGISTRADA o PARCIAL</div>
          </CardGenerico>
        </CCol>

        <CCol sm={6} lg={4}>
          <CardGenerico
            title="Sedes con Riesgo de Liquidez"
            icon={cilWarning}
            className="shadow-sm border-top border-top-primary border-top-3"
          >
            <div className={`fs-3 fw-bold ${sedesEnRiesgo.length > 0 ? 'text-danger' : 'text-success'} mb-1`}>
              {loading ? <CSpinner size="sm" /> : `${sedesEnRiesgo.length} sedes`}
            </div>
            <div className="small text-body-secondary">
              {sedesEnRiesgo.length === 0 ? 'Toda la red con cobertura óptima' : 'Requieren atención o traslado'}
            </div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Grilla de Cobertura por Sede Destino */}
      <CardGenerico
        title="Compromisos Pendientes y Semáforo de Cobertura por Sucursal"
        subtitle="Contraste en tiempo real del pasivo por liquidar vs saldo en efectivo de la caja abierta hoy (RN-REM-08)."
        icon={cilBank}
        className="shadow-sm"
        headerActions={
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            onClick={cargarDatos}
            disabled={loading}
            className="d-flex align-items-center gap-1"
          >
            <CIcon icon={cilReload} />
            Actualizar
          </CButton>
        }
      >
        <DataTableGenerico
          data={sucursales}
          columns={columns}
          loading={loading}
          emptyText="No se registran compromisos pendientes de liquidación en la empresa."
        />
      </CardGenerico>
    </div>
  )
}

export default TabRemesasPendientesCobertura

