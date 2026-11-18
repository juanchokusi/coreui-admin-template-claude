import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CRow,
  CCol,
  CButton,
  CBadge,
  CSpinner,
  CAlert,
  CFormInput,
  CFormLabel,
  CButtonGroup,
  CTable,
  CTableHead,
  CTableBody,
  CTableRow,
  CTableHeaderCell,
  CTableDataCell,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilReload,
  cilWarning,
  cilCalendar,
  cilLocationPin,
} from '@coreui/icons'

import { useSession } from '../../../hooks/useSession'
import { remesasService } from '../../../services/remesasService'
import CardGenerico from '../../../components/common/CardGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const TabMatrizRutasRemesas = () => {
  const { token } = useSession()

  // Fechas por defecto: últimos 30 días
  const todayStr = new Date().toISOString().split('T')[0]
  const d30Str = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const [fechaInicio, setFechaInicio] = useState(d30Str)
  const [fechaFin, setFechaFin] = useState(todayStr)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [datos, setDatos] = useState(null)

  const cargarDatos = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await remesasService.obtenerMatrizRutasRemesas(token, fechaInicio, fechaFin)
      if (res?.exito) {
        setDatos(res)
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo obtener la matriz de rutas.')
      }
    } catch (err) {
      console.error('Error al cargar matriz de rutas:', err)
      setErrorMsg(err.message || 'Error de conexión con el servidor.')
    } finally {
      setLoading(false)
    }
  }, [token, fechaInicio, fechaFin])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const sucursales = datos?.sucursales || []
  const rutas = datos?.rutas || []

  // Mapa rápido de rutas (clave: `${idOrigen}_${idDestino}`)
  const mapaRutas = useMemo(() => {
    const map = new Map()
    for (const r of rutas) {
      map.set(`${r.id_sucursal_origen}_${r.id_sucursal_destino}`, r)
    }
    return map
  }, [rutas])

  // Totales por fila (Origen) y columna (Destino)
  const { totalesOrigen, totalesDestino, granTotal } = useMemo(() => {
    const tOrig = {}
    const tDest = {}
    let gMonto = 0
    let gCant = 0

    for (const s of sucursales) {
      tOrig[s.id_sucursal] = { cant: 0, monto: 0 }
      tDest[s.id_sucursal] = { cant: 0, monto: 0 }
    }

    for (const r of rutas) {
      const origId = r.id_sucursal_origen
      const destId = r.id_sucursal_destino
      const monto = Number(r.total_monto_pen || 0)
      const cant = Number(r.cantidad_remesas || 0)

      if (tOrig[origId]) {
        tOrig[origId].cant += cant
        tOrig[origId].monto += monto
      }
      if (tDest[destId]) {
        tDest[destId].cant += cant
        tDest[destId].monto += monto
      }

      gMonto += monto
      gCant += cant
    }

    return { totalesOrigen: tOrig, totalesDestino: tDest, granTotal: { cant: gCant, monto: gMonto } }
  }, [sucursales, rutas])

  // Atajos rápidos de fecha
  const aplicarAtajo = (dias) => {
    const fin = new Date().toISOString().split('T')[0]
    let ini
    if (dias === 0) {
      ini = fin
    } else if (dias === 'mes') {
      const now = new Date()
      ini = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
    } else {
      ini = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    }
    setFechaInicio(ini)
    setFechaFin(fin)
  }

  return (
    <div>
      {/* Alerta de Error */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilWarning} />
          <span>{errorMsg}</span>
        </CAlert>
      )}

      {/* Barra de Filtros de Fecha */}
      <CardGenerico
        title="Filtro de Período para Matriz de Flujos"
        icon={cilCalendar}
        className="shadow-sm mb-4"
      >
        <CRow className="align-items-end g-3">
          <CCol md={3}>
            <CFormLabel className="small fw-semibold text-body">Fecha Desde:</CFormLabel>
            <CFormInput
              type="date"
              size="sm"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
            />
          </CCol>

          <CCol md={3}>
            <CFormLabel className="small fw-semibold text-body">Fecha Hasta:</CFormLabel>
            <CFormInput
              type="date"
              size="sm"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
            />
          </CCol>

          <CCol md={4}>
            <CFormLabel className="small fw-semibold text-body d-block">Atajos Rápidos:</CFormLabel>
            <CButtonGroup size="sm">
              <CButton color="secondary" variant="outline" onClick={() => aplicarAtajo(0)}>
                Hoy
              </CButton>
              <CButton color="secondary" variant="outline" onClick={() => aplicarAtajo(7)}>
                7 días
              </CButton>
              <CButton color="secondary" variant="outline" onClick={() => aplicarAtajo(30)}>
                30 días
              </CButton>
              <CButton color="secondary" variant="outline" onClick={() => aplicarAtajo('mes')}>
                Este mes
              </CButton>
            </CButtonGroup>
          </CCol>

          <CCol md={2} className="text-end">
            <CButton
              color="primary"
              size="sm"
              onClick={cargarDatos}
              disabled={loading}
              className="d-flex align-items-center gap-1 ms-auto"
            >
              <CIcon icon={cilReload} />
              Consultar
            </CButton>
          </CCol>
        </CRow>
      </CardGenerico>

      {/* Matriz Cruzada de Rutas */}
      <CardGenerico
        title="Matriz de Rutas y Compensación Inter-Sucursales"
        subtitle="Flujo bidireccional entre ciudades: Filas representan la Sede de Origen; Columnas la Sede Destino Prevista."
        icon={cilLocationPin}
        className="shadow-sm"
        headerActions={
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 fs-7">
            Gran Total: {granTotal.cant} remesas | {formatMoneySoles(granTotal.monto)}
          </span>
        }
      >
        {loading ? (
          <div className="text-center py-5">
            <CSpinner color="primary" />
            <p className="small text-body-secondary mt-2">Calculando matriz de flujos...</p>
          </div>
        ) : sucursales.length === 0 ? (
          <div className="text-center py-4 text-body-secondary small">
            No hay sucursales activas registradas en la empresa.
          </div>
        ) : (
          <div className="table-responsive">
            <CTable bordered hover small className="align-middle text-center mb-0" style={{ fontSize: '0.85rem' }}>
              <CTableHead color="light">
                <CTableRow>
                  <CTableHeaderCell className="text-start bg-body-secondary fw-bold" style={{ minWidth: '160px' }}>
                    Origen ➔ Destino
                  </CTableHeaderCell>
                  {sucursales.map((dest) => (
                    <CTableHeaderCell key={dest.id_sucursal} style={{ minWidth: '130px' }} className="fw-bold">
                      {dest.nombre}
                    </CTableHeaderCell>
                  ))}
                  <CTableHeaderCell className="bg-primary-subtle text-primary fw-bold" style={{ minWidth: '140px' }}>
                    TOTAL EMITIDO
                  </CTableHeaderCell>
                </CTableRow>
              </CTableHead>

              <CTableBody>
                {sucursales.map((orig) => {
                  const tOrig = totalesOrigen[orig.id_sucursal] || { cant: 0, monto: 0 }
                  return (
                    <CTableRow key={orig.id_sucursal}>
                      <CTableHeaderCell className="text-start bg-body-tertiary fw-semibold">
                        {orig.nombre}
                      </CTableHeaderCell>

                      {sucursales.map((dest) => {
                        const esMismaSede = orig.id_sucursal === dest.id_sucursal
                        if (esMismaSede) {
                          return (
                            <CTableDataCell key={dest.id_sucursal} className="bg-body-secondary text-body-tertiary">
                              -
                            </CTableDataCell>
                          )
                        }

                        const ruta = mapaRutas.get(`${orig.id_sucursal}_${dest.id_sucursal}`)
                        if (!ruta || Number(ruta.cantidad_remesas) === 0) {
                          return (
                            <CTableDataCell key={dest.id_sucursal} className="text-body-tertiary">
                              0
                            </CTableDataCell>
                          )
                        }

                        return (
                          <CTableDataCell
                            key={dest.id_sucursal}
                            className="bg-info-subtle text-info-emphasis fw-semibold"
                          >
                            <div>{formatMoneySoles(ruta.total_monto_pen)}</div>
                            <div className="small text-body-secondary" style={{ fontSize: '0.72rem' }}>
                              ({ruta.cantidad_remesas} giros)
                            </div>
                          </CTableDataCell>
                        )
                      })}

                      {/* Total por fila (Sede Origen) */}
                      <CTableDataCell className="bg-primary-subtle fw-bold text-primary">
                        <div>{formatMoneySoles(tOrig.monto)}</div>
                        <div className="small text-body-secondary" style={{ fontSize: '0.72rem' }}>
                          ({tOrig.cant} giros)
                        </div>
                      </CTableDataCell>
                    </CTableRow>
                  )
                })}

                {/* Fila Final: Totales por Columna (Sede Destino) */}
                <CTableRow className="bg-light border-top border-top-2">
                  <CTableHeaderCell className="text-start bg-success-subtle text-success fw-bold">
                    TOTAL RECIBIDO
                  </CTableHeaderCell>

                  {sucursales.map((dest) => {
                    const tDest = totalesDestino[dest.id_sucursal] || { cant: 0, monto: 0 }
                    return (
                      <CTableDataCell key={dest.id_sucursal} className="bg-success-subtle fw-bold text-success">
                        <div>{formatMoneySoles(tDest.monto)}</div>
                        <div className="small text-body-secondary" style={{ fontSize: '0.72rem' }}>
                          ({tDest.cant} giros)
                        </div>
                      </CTableDataCell>
                    )
                  })}

                  <CTableDataCell className="bg-dark text-white fw-bold">
                    <div>{formatMoneySoles(granTotal.monto)}</div>
                    <div className="small text-white-50" style={{ fontSize: '0.72rem' }}>
                      ({granTotal.cant} giros)
                    </div>
                  </CTableDataCell>
                </CTableRow>
              </CTableBody>
            </CTable>
          </div>
        )}
      </CardGenerico>
    </div>
  )
}

export default TabMatrizRutasRemesas

