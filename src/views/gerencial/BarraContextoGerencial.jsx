import React, { useEffect, useState } from 'react'
import {
  CRow,
  CCol,
  CFormInput,
  CButton,
  CSpinner,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilCalendar,
  cilReload,
  cilCloudDownload,
  cilBuilding,
} from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import SelectGenerico from '../../components/common/SelectGenerico'
import { branchService } from '../../services/branchService'

const formatearFecha = (d) => {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export const BarraContextoGerencial = ({
  token,
  fechaDesde,
  setFechaDesde,
  fechaHasta,
  setFechaHasta,
  sucursalSeleccionada,
  setSucursalSeleccionada,
  onConsultar,
  onExportar,
  cargando = false,
  tabActivaNombre = 'Reporte',
}) => {
  const [sucursales, setSucursales] = useState([])
  const [cargandoSucursales, setCargandoSucursales] = useState(false)

  // Cargar sucursales activas de la empresa
  useEffect(() => {
    const cargarSedes = async () => {
      if (!token) return
      try {
        setCargandoSucursales(true)
        const res = await branchService.listarSucursalesActivas(token)
        const lista = Array.isArray(res) ? res : res?.data || []
        const opciones = [
          { value: 0, label: '🏢 Todas las Sucursales' },
          ...lista.map((s) => ({
            value: s.id_sucursal,
            label: `${s.codigo_sucursal ? `[${s.codigo_sucursal}] ` : ''}${s.nombre}`,
          })),
        ]
        setSucursales(opciones)
      } catch (err) {
        console.error('Error cargando sucursales para filtro gerencial:', err)
      } finally {
        setCargandoSucursales(false)
      }
    }
    cargarSedes()
  }, [token])

  // Presets rápidos de fecha
  const aplicarPreset = (tipo) => {
    const hoy = new Date()
    let desde = new Date()
    let hasta = new Date()

    if (tipo === 'HOY') {
      desde = hoy
      hasta = hoy
    } else if (tipo === 'SEMANA') {
      const diaSemana = hoy.getDay() // 0 = domingo, 1 = lunes
      const distanciaLunes = diaSemana === 0 ? -6 : 1 - diaSemana
      desde = new Date(hoy)
      desde.setDate(hoy.getDate() + distanciaLunes)
      hasta = hoy
    } else if (tipo === 'MES') {
      desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
      hasta = hoy
    } else if (tipo === 'MES_ANTERIOR') {
      desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)
      hasta = new Date(hoy.getFullYear(), hoy.getMonth(), 0)
    }

    setFechaDesde(formatearFecha(desde))
    setFechaHasta(formatearFecha(hasta))
  }

  const sucursalActualObj = sucursales.find((s) => s.value === sucursalSeleccionada) || {
    value: 0,
    label: '🏢 Todas las Sucursales',
  }

  return (
    <CardGenerico className="mb-4 border-0 shadow-sm">
      <div className="card-body p-3">
        <CRow className="g-3 align-items-end">
          {/* Sucursal */}
          <CCol xs={12} md={4} lg={3}>
            <label className="form-label small fw-semibold text-body-secondary mb-1 d-flex align-items-center gap-1">
              <CIcon icon={cilBuilding} size="sm" />
              Sucursal / Sede
            </label>
            <SelectGenerico
              isLoading={cargandoSucursales}
              options={sucursales}
              value={sucursalActualObj}
              onChange={(op) => setSucursalSeleccionada(op ? op.value : 0)}
              placeholder="Seleccionar sucursal..."
              isClearable={false}
            />
          </CCol>

          {/* Fecha Desde */}
          <CCol xs={6} md={3} lg={2}>
            <label className="form-label small fw-semibold text-body-secondary mb-1 d-flex align-items-center gap-1">
              <CIcon icon={cilCalendar} size="sm" />
              Fecha Desde
            </label>
            <CFormInput
              type="date"
              size="sm"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
            />
          </CCol>

          {/* Fecha Hasta */}
          <CCol xs={6} md={3} lg={2}>
            <label className="form-label small fw-semibold text-body-secondary mb-1 d-flex align-items-center gap-1">
              <CIcon icon={cilCalendar} size="sm" />
              Fecha Hasta
            </label>
            <CFormInput
              type="date"
              size="sm"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
            />
          </CCol>

          {/* Presets Rápidos */}
          <CCol xs={12} md={6} lg={3} className="d-flex flex-wrap gap-1 align-items-center">
            <span className="small text-muted w-100 mb-1 fw-semibold">Atajos de Fecha:</span>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              className="px-2 py-0"
              style={{ fontSize: '0.78rem' }}
              onClick={() => aplicarPreset('HOY')}
            >
              Hoy
            </CButton>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              className="px-2 py-0"
              style={{ fontSize: '0.78rem' }}
              onClick={() => aplicarPreset('SEMANA')}
            >
              Esta Semana
            </CButton>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              className="px-2 py-0"
              style={{ fontSize: '0.78rem' }}
              onClick={() => aplicarPreset('MES')}
            >
              Este Mes
            </CButton>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              className="px-2 py-0"
              style={{ fontSize: '0.78rem' }}
              onClick={() => aplicarPreset('MES_ANTERIOR')}
            >
              Mes Anterior
            </CButton>
          </CCol>

          {/* Botones de Acción */}
          <CCol xs={12} md={6} lg={2} className="d-flex gap-2 justify-content-end">
            <CButton
              color="primary"
              size="sm"
              className="d-flex align-items-center gap-1 text-white fw-semibold px-3"
              onClick={onConsultar}
              disabled={cargando}
            >
              {cargando ? (
                <>
                  <CSpinner size="sm" />
                  <span>Cargando...</span>
                </>
              ) : (
                <>
                  <CIcon icon={cilReload} />
                  <span>Consultar</span>
                </>
              )}
            </CButton>

            {onExportar && (
              <CButton
                color="success"
                size="sm"
                variant="outline"
                className="d-flex align-items-center gap-1 fw-semibold px-2"
                onClick={onExportar}
                title={`Exportar ${tabActivaNombre} a CSV / Excel`}
                disabled={cargando}
              >
                <CIcon icon={cilCloudDownload} />
                <span>Exportar</span>
              </CButton>
            )}
          </CCol>
        </CRow>
      </div>
    </CardGenerico>
  )
}

export default BarraContextoGerencial
