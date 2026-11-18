import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CCardBody,
  CCardHeader,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CProgress,
  CNav,
  CNavItem,
  CNavLink,
  CRow,
  CCol,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilReload,
  cilPencil,
  cilLockLocked,
  cilOptions,
  cilArrowRight,
  cilWarning,
  cilCheckCircle,
  cilSend,
  cilCash,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import GrupoBotonesAccion from '../../../components/common/GrupoBotonesAccion'
import TarjetasKpiTorreControl from './TarjetasKpiTorreControl'
import ModalEditarLimiteGaveta from './ModalEditarLimiteGaveta'
import ModalCierreForzoso from './ModalCierreForzoso'
import OffcanvasDetalleCaja from './OffcanvasDetalleCaja'
import { cajaService } from '../../../services/cajaService'
import { useSession } from '../../../hooks/useSession'
import { formatMoneySoles } from '../../../utils/validaciones'

const TorreControlCajas = () => {
  const { token: sessionToken } = useSession()
  const token = sessionToken || sessionStorage.getItem('session_token') || sessionStorage.getItem('token')
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null)

  // Datos del backend
  const [kpis, setKpis] = useState({})
  const [cajas, setCajas] = useState([])
  const [traslados, setTraslados] = useState([])

  // Filtro por pestaña
  const [filtroTab, setFiltroTab] = useState('TODAS') // 'TODAS' | 'ABIERTA' | 'HUERFANA' | 'ALERTA_TECHO' | 'CERRADA'

  // Modales y Paneles
  const [cajaSeleccionada, setCajaSeleccionada] = useState(null)
  const [modalLimiteVisible, setModalLimiteVisible] = useState(false)
  const [modalCierreVisible, setModalCierreVisible] = useState(false)
  const [offcanvasVisible, setOffcanvasVisible] = useState(false)

  // Carga de datos
  const cargarTorreControl = useCallback(async () => {
    if (!token) {
      setCargando(false)
      return
    }
    setCargando(true)
    setErrorMsg(null)
    try {
      const res = await cajaService.obtenerTorreControlCajas(token)
      if (res && res.exito) {
        setKpis(res.kpis || {})
        setCajas(res.cajas || [])
        setTraslados(res.traslados_recientes || [])
        setUltimaActualizacion(new Date())
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo obtener la información de la Torre de Control.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error de conexión al consultar la Torre de Control.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    cargarTorreControl()
  }, [cargarTorreControl])

  // Filtrado de cajas según la pestaña activa
  const cajasFiltradas = useMemo(() => {
    if (filtroTab === 'ABIERTA') {
      return cajas.filter((c) => c.estado_operativo === 'ABIERTA')
    }
    if (filtroTab === 'HUERFANA') {
      return cajas.filter((c) => c.es_huerfana === true)
    }
    if (filtroTab === 'ALERTA_TECHO') {
      return cajas.filter((c) => c.semaforo_techo === 'CRITICO' || c.semaforo_techo === 'ALERTA')
    }
    if (filtroTab === 'CERRADA') {
      return cajas.filter((c) => c.estado_operativo === 'CERRADA')
    }
    return cajas
  }, [cajas, filtroTab])

  // Manejadores de acciones
  const handleAbrirDetalle = (caja) => {
    setCajaSeleccionada(caja)
    setOffcanvasVisible(true)
  }

  const handleAbrirEditarTecho = (caja) => {
    setCajaSeleccionada(caja)
    setModalLimiteVisible(true)
  }

  const handleAbrirCierreForzoso = (caja) => {
    setCajaSeleccionada(caja)
    setModalCierreVisible(true)
  }

  const handleLimiteActualizado = (idSucursal, nuevoLimite) => {
    setExitoMsg(`Techo de gaveta actualizado a ${formatMoneySoles(nuevoLimite)} correctamente.`)
    cargarTorreControl()
  }

  const handleCierreExitoso = (resultado) => {
    setExitoMsg(resultado?.mensaje || 'Caja cerrada y sucursal desbloqueada con éxito.')
    setOffcanvasVisible(false)
    cargarTorreControl()
  }

  // Columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Sucursal / Sede',
        selector: (row) => row.nombre_sucursal,
        sortable: true,
        grow: 1.5,
        cell: (row) => (
          <div className="py-2">
            <div className="fw-bold text-body d-flex align-items-center gap-2">
              {row.nombre_sucursal}
              {row.es_huerfana && (
                <CBadge color="danger" className="px-1 py-0 fs-8">
                  Huérfana
                </CBadge>
              )}
            </div>
            <div className="small text-body-secondary text-truncate" style={{ maxWidth: '220px' }}>
              {row.direccion || 'Sede sin dirección'}
            </div>
          </div>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado_operativo,
        sortable: true,
        width: '140px',
        center: true,
        cell: (row) => {
          if (row.es_huerfana) {
            return (
              <CBadge color="danger" className="px-2 py-1">
                ⚠️ HUÉRFANA
              </CBadge>
            )
          }
          if (row.estado_operativo === 'ABIERTA') {
            return (
              <CBadge color="success" className="px-2 py-1">
                ABIERTA
              </CBadge>
            )
          }
          if (row.estado_operativo === 'CERRADA') {
            return (
              <CBadge color="secondary" className="px-2 py-1">
                CERRADA
              </CBadge>
            )
          }
          return (
            <CBadge color="warning" className="text-dark px-2 py-1">
              SIN APERTURA
            </CBadge>
          )
        },
      },
      {
        name: 'Cajero en Turno',
        selector: (row) => row.cajero_nombre || '',
        sortable: true,
        grow: 1.2,
        cell: (row) => (
          <div className="py-2">
            <div className="fw-semibold text-body small">
              {row.cajero_nombre || <span className="text-body-secondary fst-italic">Sin cajero</span>}
            </div>
            {row.fecha_apertura && (
              <div className="small text-body-secondary">
                Apertura: {new Date(row.fecha_apertura).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
        ),
      },
      {
        name: 'Efectivo en Gaveta',
        selector: (row) => row.saldo_estimado_actual || 0,
        sortable: true,
        right: true,
        cell: (row) => (
          <div className="fw-bold fs-6 text-primary py-2 text-end">
            {formatMoneySoles(row.saldo_estimado_actual || 0)}
          </div>
        ),
      },
      {
        name: 'Techo y Ocupación',
        selector: (row) => row.porcentaje_ocupacion || 0,
        sortable: true,
        grow: 1.4,
        cell: (row) => {
          const porcentaje = row.porcentaje_ocupacion || 0
          const semaforo = row.semaforo_techo
          const colorProgreso =
            semaforo === 'CRITICO' ? 'danger' : semaforo === 'ALERTA' ? 'warning' : 'success'

          return (
            <div className="w-100 py-2">
              <div className="d-flex justify-content-between align-items-center small mb-1">
                <span className="text-body-secondary">
                  Máx: {formatMoneySoles(row.limite_efectivo_gaveta || 5000)}
                </span>
                <CBadge
                  color={colorProgreso}
                  className={`px-1 py-0 fs-8 ${semaforo === 'ALERTA' ? 'text-dark' : ''}`}
                >
                  {porcentaje}%
                </CBadge>
              </div>
              <CProgress thin value={Math.min(porcentaje, 100)} color={colorProgreso} />
            </div>
          )
        },
      },
      {
        name: 'Acciones',
        center: true,
        width: '160px',
        cell: (row) => (
          <div className="d-flex align-items-center gap-1 py-1">
            <CButton
              color="primary"
              variant="outline"
              size="sm"
              title="Ver desglose y detalle de caja"
              onClick={() => handleAbrirDetalle(row)}
              className="py-1 px-2"
            >
              <CIcon icon={cilSpeedometer} size="sm" />
            </CButton>

            {(row.es_huerfana || row.estado_operativo === 'ABIERTA') && (
              <CButton
                color={row.es_huerfana ? 'danger' : 'warning'}
                variant={row.es_huerfana ? 'solid' : 'outline'}
                size="sm"
                title={row.es_huerfana ? 'Cierre Forzoso por Contingencia' : 'Cerrar Caja'}
                onClick={() => handleAbrirCierreForzoso(row)}
                className="py-1 px-2"
              >
                <CIcon icon={cilLockLocked} size="sm" />
              </CButton>
            )}

            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              title="Ajustar techo de gaveta"
              onClick={() => handleAbrirEditarTecho(row)}
              className="py-1 px-2"
            >
              <CIcon icon={cilPencil} size="sm" />
            </CButton>
          </div>
        ),
      },
    ],
    []
  )

  return (
    <div className="mb-4">
      {/* Encabezado Principal */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-1 text-body d-flex align-items-center gap-2">
            <CIcon icon={cilSpeedometer} className="text-primary" />
            Torre de Control de Cajas
          </h4>
          <span className="text-body-secondary small">
            Supervisión operativa multi-sucursal en tiempo real, techos de gaveta y contingencias
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          {ultimaActualizacion && (
            <span className="small text-body-secondary d-none d-sm-inline">
              Actualizado: {ultimaActualizacion.toLocaleTimeString()}
            </span>
          )}
          <CButton
            color="primary"
            variant="outline"
            size="sm"
            onClick={cargarTorreControl}
            disabled={cargando}
            className="d-flex align-items-center gap-1"
          >
            <CIcon icon={cilReload} spin={cargando} size="sm" />
            Actualizar
          </CButton>
        </div>
      </div>

      {/* Alertas Globales */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="small mb-3">
          <CIcon icon={cilWarning} className="me-2" />
          {errorMsg}
        </CAlert>
      )}

      {exitoMsg && (
        <CAlert color="success" dismissible onClose={() => setExitoMsg(null)} className="small mb-3">
          <CIcon icon={cilCheckCircle} className="me-2" />
          {exitoMsg}
        </CAlert>
      )}

      {/* Tarjetas KPI Superiores */}
      <TarjetasKpiTorreControl kpis={kpis} cargando={cargando} />

      {/* Grilla Central de Cajas */}
      <CardGenerico className="border-0 shadow-sm mb-4">
        <CCardHeader className="bg-transparent border-bottom-0 pb-0 pt-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h5 className="fw-bold mb-0 text-body">Monitoreo de Ventanillas</h5>

          {/* Filtro por Pestañas */}
          <CNav variant="pills" className="card-header-pills small">
            <CNavItem>
              <CNavLink
                active={filtroTab === 'TODAS'}
                onClick={() => setFiltroTab('TODAS')}
                style={{ cursor: 'pointer', padding: '4px 12px' }}
                className="fw-semibold"
              >
                Todas ({cajas.length})
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={filtroTab === 'ABIERTA'}
                onClick={() => setFiltroTab('ABIERTA')}
                style={{ cursor: 'pointer', padding: '4px 12px' }}
                className="fw-semibold"
              >
                Abiertas ({kpis.cajas_abiertas || 0})
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={filtroTab === 'HUERFANA'}
                onClick={() => setFiltroTab('HUERFANA')}
                style={{ cursor: 'pointer', padding: '4px 12px' }}
                className="fw-semibold text-danger"
              >
                Huérfanas ({kpis.cajas_huerfanas || 0})
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={filtroTab === 'ALERTA_TECHO'}
                onClick={() => setFiltroTab('ALERTA_TECHO')}
                style={{ cursor: 'pointer', padding: '4px 12px' }}
                className="fw-semibold text-warning"
              >
                Alerta Techo ({kpis.cajas_alerta_techo || 0})
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={filtroTab === 'CERRADA'}
                onClick={() => setFiltroTab('CERRADA')}
                style={{ cursor: 'pointer', padding: '4px 12px' }}
                className="fw-semibold"
              >
                Cerradas ({kpis.cajas_cerradas || 0})
              </CNavLink>
            </CNavItem>
          </CNav>
        </CCardHeader>

        <CCardBody className="p-0">
          <DataTableGenerico
            columns={columns}
            data={cajasFiltradas}
            cargando={cargando}
            buscador={true}
            placeholderBuscador="Buscar sucursal o cajero..."
            dense={false}
            pagination={true}
            exportar={true}
            nombreArchivoExportar="torre_control_cajas.csv"
          />
        </CCardBody>
      </CardGenerico>

      {/* Panel Inferior: Traslados Recientes de Efectivo del Día */}
      <CardGenerico className="border-0 shadow-sm mb-4">
        <CCardHeader className="bg-transparent border-bottom-0 pb-0 pt-3 px-3">
          <h5 className="fw-bold mb-0 text-body d-flex align-items-center gap-2">
            <CIcon icon={cilSend} className="text-primary" />
            Traslados Recientes de Efectivo (Jornada de Hoy)
          </h5>
          <span className="text-body-secondary small">
            Supervisión de movimientos entre sedes y hacia cuentas bancarias/asociados
          </span>
        </CCardHeader>
        <CCardBody className="px-3 py-3">
          {traslados.length === 0 ? (
            <div className="text-center py-4 text-body-secondary small">
              No se registran traslados de efectivo el día de hoy.
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" small className="mb-0">
                <CTableHead className="text-body-secondary small text-uppercase">
                  <CTableRow>
                    <CTableHeaderCell>Hora</CTableHeaderCell>
                    <CTableHeaderCell>Tipo de Traslado</CTableHeaderCell>
                    <CTableHeaderCell>Origen</CTableHeaderCell>
                    <CTableHeaderCell>Destino</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Monto</CTableHeaderCell>
                    <CTableHeaderCell>Responsable</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody className="small">
                  {traslados.map((t) => (
                    <CTableRow key={t.id_movimiento_caja}>
                      <CTableDataCell className="text-body-secondary">
                        {t.fecha_hora
                          ? new Date(t.fecha_hora).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </CTableDataCell>
                      <CTableDataCell className="fw-semibold text-body">
                        {t.concepto_nombre || 'Traslado de Efectivo'}
                      </CTableDataCell>
                      <CTableDataCell>{t.sucursal_origen}</CTableDataCell>
                      <CTableDataCell className="text-primary fw-medium">
                        {t.entidad_destino || 'Destino no especificado'}
                      </CTableDataCell>
                      <CTableDataCell className="text-end fw-bold text-success">
                        {formatMoneySoles(t.monto || 0)}
                      </CTableDataCell>
                      <CTableDataCell className="text-body-secondary">
                        {t.responsable || '-'}
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                </CTableBody>
              </CTable>
            </div>
          )}
        </CCardBody>
      </CardGenerico>

      {/* Modal para Editar Techo de Gaveta */}
      <ModalEditarLimiteGaveta
        visible={modalLimiteVisible}
        setVisible={setModalLimiteVisible}
        sucursal={cajaSeleccionada}
        onLimiteActualizado={handleLimiteActualizado}
        token={token}
      />

      {/* Modal para Cierre Forzoso de Cajas Huérfanas */}
      <ModalCierreForzoso
        visible={modalCierreVisible}
        setVisible={setModalCierreVisible}
        caja={cajaSeleccionada}
        onCierreExitoso={handleCierreExitoso}
        token={token}
      />

      {/* Offcanvas con Desglose Rápido */}
      <OffcanvasDetalleCaja
        visible={offcanvasVisible}
        setVisible={setOffcanvasVisible}
        caja={cajaSeleccionada}
        onAbrirCierreForzoso={(c) => {
          setCajaSeleccionada(c)
          setModalCierreVisible(true)
        }}
        onAbrirEditarTecho={(c) => {
          setCajaSeleccionada(c)
          setModalLimiteVisible(true)
        }}
      />
    </div>
  )
}

export default TorreControlCajas

