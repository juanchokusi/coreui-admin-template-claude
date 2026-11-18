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
  cilMoney,
  cilReload,
  cilWarning,
  cilCreditCard,
  cilBank,
} from '@coreui/icons'

import { useSession } from '../../../hooks/useSession'
import { remesasService } from '../../../services/remesasService'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const TabRemesasHoySucursales = () => {
  const { token } = useSession()

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [datos, setDatos] = useState(null)

  const cargarDatos = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await remesasService.obtenerRemesasHoyPorSucursal(token)
      if (res?.exito) {
        setDatos(res)
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo obtener la captación de hoy.')
      }
    } catch (err) {
      console.error('Error al cargar captación de remesas:', err)
      setErrorMsg(err.message || 'Error de conexión con el servidor.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const sucursales = datos?.sucursales || []
  const resumen = datos?.resumen_global || {}

  // Columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Sucursal Origen',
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
        name: 'Giros Emitidos',
        selector: (row) => Number(row.cantidad_remesas || 0),
        sortable: true,
        cell: (row) => (
          <span className="badge bg-secondary-subtle text-secondary-emphasis px-2 py-1 fs-7">
            {row.cantidad_remesas} remesas
          </span>
        ),
      },
      {
        name: 'Volumen Soles (PEN)',
        selector: (row) => Number(row.total_monto_pen || 0),
        sortable: true,
        cell: (row) => (
          <span className="fw-bold text-primary">
            {formatMoneySoles(row.total_monto_pen)}
          </span>
        ),
      },
      {
        name: 'Volumen USD',
        selector: (row) => Number(row.total_monto_usd || 0),
        sortable: true,
        cell: (row) => (
          <span className="fw-semibold text-info">
            $ {Number(row.total_monto_usd || 0).toFixed(2)}
          </span>
        ),
      },
      {
        name: 'Comisiones Ganadas',
        selector: (row) => Number(row.total_comisiones_pen || 0),
        sortable: true,
        cell: (row) => (
          <span className="fw-bold text-success">
            {formatMoneySoles(row.total_comisiones_pen)}
          </span>
        ),
      },
      {
        name: 'Efectivo vs Digital',
        selector: (row) => Number(row.monto_efectivo || 0),
        sortable: true,
        cell: (row) => (
          <div className="small">
            <span className="text-success fw-semibold">
              Efectivo: {formatMoneySoles(row.monto_efectivo)} ({row.count_efectivo})
            </span>
            <br />
            <span className="text-info fw-semibold">
              Bancos/Billeteras: {formatMoneySoles(row.monto_bancos_billeteras)} ({row.count_cuenta_bancaria + row.count_billetera})
            </span>
          </div>
        ),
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

      {/* Tarjetas KPI de Resumen de la Red */}
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}>
          <CardGenerico
            title="Total Remesas Hoy"
            icon={cilMoney}
            className="shadow-sm border-top border-top-primary border-top-3"
          >
            <div className="fs-3 fw-bold text-primary mb-1">
              {loading ? <CSpinner size="sm" /> : resumen.total_remesas || 0}
            </div>
            <div className="small text-body-secondary">Giros emitidos en la red hoy</div>
          </CardGenerico>
        </CCol>

        <CCol sm={6} lg={3}>
          <CardGenerico
            title="Volumen Captado (Soles)"
            icon={cilBank}
            className="shadow-sm border-top border-top-success border-top-3"
          >
            <div className="fs-3 fw-bold text-success mb-1">
              {loading ? <CSpinner size="sm" /> : formatMoneySoles(resumen.total_volumen_pen)}
            </div>
            <div className="small text-body-secondary">Monto principal recaudado</div>
          </CardGenerico>
        </CCol>

        <CCol sm={6} lg={3}>
          <CardGenerico
            title="Comisiones Ganadas"
            icon={cilCreditCard}
            className="shadow-sm border-top border-top-info border-top-3"
          >
            <div className="fs-3 fw-bold text-info mb-1">
              {loading ? <CSpinner size="sm" /> : formatMoneySoles(resumen.total_comisiones)}
            </div>
            <div className="small text-body-secondary">Ingreso por tarifas de envío</div>
          </CardGenerico>
        </CCol>

        <CCol sm={6} lg={3}>
          <CardGenerico
            title="Volumen en USD"
            icon={cilMoney}
            className="shadow-sm border-top border-top-warning border-top-3"
          >
            <div className="fs-3 fw-bold text-warning mb-1">
              {loading ? <CSpinner size="sm" /> : `$ ${Number(resumen.total_volumen_usd || 0).toFixed(2)}`}
            </div>
            <div className="small text-body-secondary">Giros captados en moneda extranjera</div>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Grilla Detallada por Sucursal */}
      <CardGenerico
        title="Captación del Día por Sucursal de Origen"
        subtitle="Rendimiento de recaudación en ventanilla y desglose de canales de la jornada."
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
          emptyText="No se registran remesas captadas hoy en la red."
        />
      </CardGenerico>
    </div>
  )
}

export default TabRemesasHoySucursales

