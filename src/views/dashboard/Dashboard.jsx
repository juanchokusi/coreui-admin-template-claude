import React, { useState, useEffect, useCallback } from 'react'
import { CAlert, CSpinner } from '@coreui/react'
import { useSession } from '../../hooks/useSession'
import { branchService } from '../../services/branchService'
import { dashboardService } from '../../services/dashboardService'

// Subcomponentes del Dashboard (Fase D3)
import BarraContextoDashboard from './BarraContextoDashboard'
import TarjetasKpiDashboard from './TarjetasKpiDashboard'
import MainChart from './MainChart'
import MonitorOperativoDashboard from './MonitorOperativoDashboard'
import CumpleanosMesCard from './CumpleanosMesCard'

const Dashboard = () => {
  const {
    token,
    rol,
    id_sucursal: sessionBranchId,
    nombre_sucursal: sessionBranchName,
    nombre_empresa: sessionCompanyName,
  } = useSession()

  const esAdminOSupervisor = rol === 'ADMIN' || rol === 'SUPERVISOR'

  // Estados de Filtros de Alcance (RN-DSH-01)
  const [sucursalFiltro, setSucursalFiltro] = useState(
    esAdminOSupervisor ? 0 : Number(sessionBranchId || 0),
  )
  const [sucursales, setSucursales] = useState([])

  // Estados de Datos
  const [kpisData, setKpisData] = useState(null)
  const [graficoData, setGraficoData] = useState(null)
  const [monitorData, setMonitorData] = useState(null)

  // Estados de Gráfico (RN-DSH-04)
  const [periodo, setPeriodo] = useState('7D')
  const [moneda, setMoneda] = useState('PEN')

  // Estados de Carga y Feedback
  const [cargandoGeneral, setCargandoGeneral] = useState(true)
  const [cargandoGrafico, setCargandoGrafico] = useState(false)
  const [errorGlobal, setErrorGlobal] = useState(null)
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null)

  // 1. Cargar sucursales para el selector de Admin/Supervisor
  useEffect(() => {
    const cargarSucursales = async () => {
      if (!token || !esAdminOSupervisor) return
      try {
        const res = await branchService.listarSucursales(token)
        if (res.exito) {
          setSucursales((res.datos || []).filter((s) => s.estado))
        }
      } catch (err) {
        console.warn('Error al cargar catálogo de sucursales para dashboard:', err)
      }
    }
    cargarSucursales()
  }, [token, esAdminOSupervisor])

  // 2. Cargar todas las métricas operativas (KPIs, Gráfico y Monitor)
  const cargarDashboardCompleto = useCallback(async () => {
    if (!token) return
    try {
      setCargandoGeneral(true)
      setErrorGlobal(null)

      const idSucursalQuery =
        sucursalFiltro && Number(sucursalFiltro) > 0 ? Number(sucursalFiltro) : null

      // Ejecutar llamadas en paralelo
      const [resKpis, resGrafico, resMonitor] = await Promise.all([
        dashboardService.obtenerKpisDashboard(token, idSucursalQuery),
        dashboardService.obtenerGraficoDashboard(token, periodo, moneda, idSucursalQuery),
        dashboardService.obtenerMonitorOperativoDashboard(token, idSucursalQuery),
      ])

      setKpisData(resKpis)
      setGraficoData(resGrafico)
      setMonitorData(resMonitor)

      const ahora = new Date()
      setUltimaActualizacion(
        ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      )
    } catch (err) {
      console.error('Error al cargar dashboard completo:', err)
      setErrorGlobal(err.message || 'Error al conectar con el servidor para cargar métricas.')
    } finally {
      setCargandoGeneral(false)
    }
  }, [token, sucursalFiltro, periodo, moneda])

  // Carga inicial y ante cambio de sucursal
  useEffect(() => {
    cargarDashboardCompleto()
  }, [cargarDashboardCompleto])

  // 3. Conmutar filtro de período o moneda en el gráfico sin recargar todo el dashboard
  const handleCambiarPeriodo = async (nuevoPeriodo) => {
    if (nuevoPeriodo === periodo) return
    setPeriodo(nuevoPeriodo)
    try {
      setCargandoGrafico(true)
      const idSucursalQuery =
        sucursalFiltro && Number(sucursalFiltro) > 0 ? Number(sucursalFiltro) : null
      const res = await dashboardService.obtenerGraficoDashboard(
        token,
        nuevoPeriodo,
        moneda,
        idSucursalQuery,
      )
      setGraficoData(res)
    } catch (err) {
      console.error('Error al actualizar período del gráfico:', err)
    } finally {
      setCargandoGrafico(false)
    }
  }

  const handleCambiarMoneda = async (nuevaMoneda) => {
    if (nuevaMoneda === moneda) return
    setMoneda(nuevaMoneda)
    try {
      setCargandoGrafico(true)
      const idSucursalQuery =
        sucursalFiltro && Number(sucursalFiltro) > 0 ? Number(sucursalFiltro) : null
      const res = await dashboardService.obtenerGraficoDashboard(
        token,
        periodo,
        nuevaMoneda,
        idSucursalQuery,
      )
      setGraficoData(res)
    } catch (err) {
      console.error('Error al actualizar divisa del gráfico:', err)
    } finally {
      setCargandoGrafico(false)
    }
  }

  const handleCambiarSucursal = (idSucursal) => {
    setSucursalFiltro(Number(idSucursal || 0))
  }

  return (
    <>
      {/* Barra Superior de Contexto, Filtro de Sucursal y Alertas Inteligentes (RN-DSH-01, RN-DSH-05) */}
      <BarraContextoDashboard
        sucursales={sucursales}
        sucursalSeleccionada={sucursalFiltro}
        onCambiarSucursal={handleCambiarSucursal}
        esAdminOSupervisor={esAdminOSupervisor}
        nombreEmpresa={sessionCompanyName}
        nombreSucursalActual={sessionBranchName}
        alertaCaja={kpisData?.alertas?.estado_caja || 'ABIERTA_HOY'}
        alertas={kpisData?.alertas || {}}
        onRefrescar={cargarDashboardCompleto}
        cargando={cargandoGeneral}
        ultimaActualizacion={ultimaActualizacion}
      />

      {errorGlobal && (
        <CAlert color="danger" dismissible className="mb-4 shadow-sm border-0">
          <strong>No se pudieron cargar todas las métricas:</strong> {errorGlobal}
        </CAlert>
      )}

      {/* 4 Tarjetas KPI Superiores Multi-Divisa (RN-DSH-03) */}
      <TarjetasKpiDashboard
        kpis={kpisData?.kpis || {}}
        rol={rol}
      />

      {/* Gráfico Principal de Evolución y Footer por Canal (RN-DSH-04) */}
      <MainChart
        labels={graficoData?.labels || []}
        series={graficoData?.series || {}}
        totales={graficoData?.totales || {}}
        resumenCanales={graficoData?.resumen_canales || {}}
        periodo={periodo}
        onCambiarPeriodo={handleCambiarPeriodo}
        moneda={moneda}
        onCambiarMoneda={handleCambiarMoneda}
        cargando={cargandoGrafico}
      />

      {/* Monitor Operativo Inferior: Cajas del día, Agentes y Bandeja de Remesas Pendientes (RN-DSH-02, RN-DSH-05) */}
      <MonitorOperativoDashboard
        cajasDia={monitorData?.cajas_dia || []}
        agentesActivos={monitorData?.agentes_activos || []}
        remesasPendientes={monitorData?.remesas_pendientes || []}
        cargando={cargandoGeneral}
      />

      {/* Tarjeta de Cumpleaños del Mes (RN-RH-12) */}
      <CumpleanosMesCard />
    </>
  )
}

export default Dashboard
