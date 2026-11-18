import React, { useState, useEffect, useCallback } from 'react'
import {
  CContainer,
  CNav,
  CNavItem,
  CNavLink,
  CAlert,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilMoney,
  cilArrowBottom,
  cilArrowTop,
  cilUser,
  cilBank,
  cilWarning,
  cilShieldAlt,
} from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import BarraContextoGerencial from './BarraContextoGerencial'
import TabFlujoCajaReal from './TabFlujoCajaReal'
import TabIngresosSucursal from './TabIngresosSucursal'
import TabGastosSucursal from './TabGastosSucursal'
import TabMovimientosAgentes from './TabMovimientosAgentes'
import TabMovimientosAsociados from './TabMovimientosAsociados'
import { gerencialService } from '../../services/gerencialService'

const formatearFecha = (d) => {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export const ModuloGerencial = () => {
  const { token, rol, empresa } = useSession()
  const esAdmin = rol?.toUpperCase?.() === 'ADMIN'

  // Fechas iniciales: del 1 del mes actual a hoy
  const hoy = new Date()
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1)

  const [fechaDesde, setFechaDesde] = useState(formatearFecha(inicioMes))
  const [fechaHasta, setFechaHasta] = useState(formatearFecha(hoy))
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState(0)

  // Pestañas: 'flujo', 'ingresos', 'gastos', 'agentes', 'asociados'
  const [activeTab, setActiveTab] = useState('flujo')

  // Datos de cada pestaña
  const [datosFlujo, setDatosFlujo] = useState([])
  const [totalesFlujo, setTotalesFlujo] = useState({})

  const [datosIngresos, setDatosIngresos] = useState([])
  const [totalesIngresos, setTotalesIngresos] = useState({})

  const [datosGastos, setDatosGastos] = useState([])
  const [totalesGastos, setTotalesGastos] = useState({})

  const [datosAgentes, setDatosAgentes] = useState([])
  const [totalesAgentes, setTotalesAgentes] = useState({})

  const [datosAsociados, setDatosAsociados] = useState([])
  const [totalesAsociados, setTotalesAsociados] = useState({})

  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)

  // Cargar datos según la pestaña activa
  const cargarDatos = useCallback(async () => {
    if (!token || !esAdmin) return
    try {
      setCargando(true)
      setError(null)

      if (activeTab === 'flujo') {
        const res = await gerencialService.obtenerFlujoCajaReal(
          token,
          fechaDesde,
          fechaHasta,
          sucursalSeleccionada,
        )
        if (res?.exito) {
          setDatosFlujo(res.datos || [])
          setTotalesFlujo(res.totales || {})
        } else {
          setError(res?.mensaje || 'Error al obtener flujo de caja.')
        }
      } else if (activeTab === 'ingresos') {
        const res = await gerencialService.obtenerIngresosSucursal(
          token,
          fechaDesde,
          fechaHasta,
          sucursalSeleccionada,
        )
        if (res?.exito) {
          setDatosIngresos(res.datos || [])
          setTotalesIngresos(res.totales || {})
        } else {
          setError(res?.mensaje || 'Error al obtener ingresos por sucursal.')
        }
      } else if (activeTab === 'gastos') {
        const res = await gerencialService.obtenerGastosSucursal(
          token,
          fechaDesde,
          fechaHasta,
          sucursalSeleccionada,
        )
        if (res?.exito) {
          setDatosGastos(res.datos || [])
          setTotalesGastos(res.totales || {})
        } else {
          setError(res?.mensaje || 'Error al obtener gastos por sucursal.')
        }
      } else if (activeTab === 'agentes') {
        const res = await gerencialService.obtenerMovimientosAgentes(
          token,
          fechaDesde,
          fechaHasta,
          null,
        )
        if (res?.exito) {
          setDatosAgentes(res.datos || [])
          setTotalesAgentes(res.totales || {})
        } else {
          setError(res?.mensaje || 'Error al obtener movimientos de agentes.')
        }
      } else if (activeTab === 'asociados') {
        const res = await gerencialService.obtenerMovimientosAsociados(
          token,
          fechaDesde,
          fechaHasta,
          null,
        )
        if (res?.exito) {
          setDatosAsociados(res.datos || [])
          setTotalesAsociados(res.totales || {})
        } else {
          setError(res?.mensaje || 'Error al obtener movimientos de asociados.')
        }
      }
    } catch (err) {
      console.error('Error cargando datos gerenciales:', err)
      setError(err?.message || 'Error de conexión con el servidor.')
    } finally {
      setCargando(false)
    }
  }, [token, esAdmin, activeTab, fechaDesde, fechaHasta, sucursalSeleccionada])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // Exportar según la pestaña activa
  const handleExportar = () => {
    if (activeTab === 'flujo') {
      gerencialService.exportarFlujoCajaCSV(
        datosFlujo,
        `Flujo_Caja_Real_${fechaDesde}_al_${fechaHasta}.csv`,
      )
    } else if (activeTab === 'ingresos') {
      gerencialService.exportarIngresosCSV(
        datosIngresos,
        `Ingresos_Sucursal_${fechaDesde}_al_${fechaHasta}.csv`,
      )
    } else if (activeTab === 'gastos') {
      gerencialService.exportarGastosCSV(
        datosGastos,
        `Gastos_Sucursal_${fechaDesde}_al_${fechaHasta}.csv`,
      )
    } else if (activeTab === 'agentes') {
      gerencialService.exportarMovimientosAgentesCSV(
        datosAgentes,
        `Movimientos_Agentes_${fechaDesde}_al_${fechaHasta}.csv`,
      )
    } else if (activeTab === 'asociados') {
      gerencialService.exportarMovimientosAsociadosCSV(
        datosAsociados,
        `Movimientos_Asociados_${fechaDesde}_al_${fechaHasta}.csv`,
      )
    }
  }

  // Nombre amigable para exportar
  const tabNombre =
    activeTab === 'flujo'
      ? 'Flujo de Caja Real'
      : activeTab === 'ingresos'
      ? 'Ingresos por Sucursal'
      : activeTab === 'gastos'
      ? 'Gastos por Sucursal'
      : activeTab === 'agentes'
      ? 'Movimientos de Agentes'
      : activeTab === 'asociados'
      ? 'Movimientos Asociados'
      : 'Reporte'

  if (!esAdmin) {
    return (
      <CContainer fluid className="px-4 py-3">
        <CAlert color="warning" className="d-flex align-items-center gap-2">
          <CIcon icon={cilWarning} size="xl" />
          <div>
            <strong>Acceso Restringido (RN-GER-01):</strong> El Módulo Gerencial y la visualización del Flujo de Caja Real están reservados exclusivamente para el rol de <strong>Administrador</strong>.
          </div>
        </CAlert>
      </CContainer>
    )
  }

  return (
    <CContainer fluid className="px-4 py-3">
      {/* Encabezado Principal */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-1 text-body d-flex align-items-center gap-2">
            <CIcon icon={cilSpeedometer} className="text-primary" />
            Módulo Gerencial — Inteligencia de Negocio y Flujo de Caja Real
          </h4>
          <p className="text-body-secondary small mb-0">
            MÓDULO 24 — Análisis de liquidez disponible, matrices de ingresos/egresos y toma de decisiones financieras.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2 mt-2 mt-md-0">
          <CBadge color="primary" className="px-3 py-2 text-uppercase fw-semibold">
            <CIcon icon={cilShieldAlt} className="me-1" />
            {empresa || 'Empresa Activa'}
          </CBadge>
          <CBadge color="dark" className="px-3 py-2">
            Moneda: Soles (PEN)
          </CBadge>
        </div>
      </div>

      {/* Barra de Filtros y Contexto */}
      <BarraContextoGerencial
        token={token}
        fechaDesde={fechaDesde}
        setFechaDesde={setFechaDesde}
        fechaHasta={fechaHasta}
        setFechaHasta={setFechaHasta}
        sucursalSeleccionada={sucursalSeleccionada}
        setSucursalSeleccionada={setSucursalSeleccionada}
        onConsultar={cargarDatos}
        onExportar={handleExportar}
        cargando={cargando}
        tabActivaNombre={tabNombre}
      />

      {/* Pestañas de Navegación CoreUI */}
      <CNav variant="tabs" className="mb-4">
        <CNavItem>
          <CNavLink
            active={activeTab === 'flujo'}
            onClick={() => setActiveTab('flujo')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 fw-semibold"
          >
            <CIcon icon={cilMoney} className={activeTab === 'flujo' ? 'text-primary' : ''} />
            Flujo de Caja Real
          </CNavLink>
        </CNavItem>
        <CNavItem>
          <CNavLink
            active={activeTab === 'ingresos'}
            onClick={() => setActiveTab('ingresos')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 fw-semibold"
          >
            <CIcon icon={cilArrowBottom} className={activeTab === 'ingresos' ? 'text-success' : ''} />
            Ingresos x Sede
          </CNavLink>
        </CNavItem>
        <CNavItem>
          <CNavLink
            active={activeTab === 'gastos'}
            onClick={() => setActiveTab('gastos')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 fw-semibold"
          >
            <CIcon icon={cilArrowTop} className={activeTab === 'gastos' ? 'text-danger' : ''} />
            Gastos x Sede
          </CNavLink>
        </CNavItem>
        <CNavItem>
          <CNavLink
            active={activeTab === 'agentes'}
            onClick={() => setActiveTab('agentes')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 fw-semibold"
          >
            <CIcon icon={cilBank} className={activeTab === 'agentes' ? 'text-info' : ''} />
            Movimientos Agentes
          </CNavLink>
        </CNavItem>
        <CNavItem>
          <CNavLink
            active={activeTab === 'asociados'}
            onClick={() => setActiveTab('asociados')}
            style={{ cursor: 'pointer' }}
            className="d-flex align-items-center gap-2 fw-semibold"
          >
            <CIcon icon={cilUser} className={activeTab === 'asociados' ? 'text-warning' : ''} />
            Movimientos Asociados
          </CNavLink>
        </CNavItem>
      </CNav>

      {/* Contenido según Pestaña */}
      {activeTab === 'flujo' && (
        <TabFlujoCajaReal
          datos={datosFlujo}
          totales={totalesFlujo}
          cargando={cargando}
          error={error}
        />
      )}

      {activeTab === 'ingresos' && (
        <TabIngresosSucursal
          datos={datosIngresos}
          totales={totalesIngresos}
          cargando={cargando}
          error={error}
        />
      )}

      {activeTab === 'gastos' && (
        <TabGastosSucursal
          datos={datosGastos}
          totales={totalesGastos}
          cargando={cargando}
          error={error}
        />
      )}

      {activeTab === 'agentes' && (
        <TabMovimientosAgentes
          datos={datosAgentes}
          totales={totalesAgentes}
          cargando={cargando}
          error={error}
          token={token}
          onRecargar={cargarDatos}
        />
      )}

      {activeTab === 'asociados' && (
        <TabMovimientosAsociados
          datos={datosAsociados}
          totales={totalesAsociados}
          cargando={cargando}
          error={error}
        />
      )}
    </CContainer>
  )
}

export default ModuloGerencial
