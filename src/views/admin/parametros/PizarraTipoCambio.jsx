import React, { useState, useEffect, useCallback, useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  CRow,
  CCol,
  CCard,
  CCardBody,
  CCardHeader,
  CForm,
  CFormInput,
  CFormLabel,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CFormCheck,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilMoney,
  cilSave,
  cilReload,
  cilWarning,
  cilCheckCircle,
  cilHistory,
  cilInfo,
  cilArrowRight,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import { parametrosService } from '../../../services/parametrosService'
import { useSession } from '../../../hooks/useSession'

const PizarraTipoCambio = () => {
  const { token: sessionToken } = useSession()
  const token = sessionToken || sessionStorage.getItem('session_token') || sessionStorage.getItem('token')

  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)

  // Datos
  const [tipoCambioVigente, setTipoCambioVigente] = useState(null)
  const [esDelDia, setEsDelDia] = useState(false)
  const [historial, setHistorial] = useState([])

  // Formulario
  const hoyStr = new Date().toISOString().split('T')[0]
  const [fecha, setFecha] = useState(hoyStr)
  const [compra, setCompra] = useState('')
  const [venta, setVenta] = useState('')
  const [tcRemesas, setTcRemesas] = useState('')
  const [diferenciarRemesas, setDiferenciarRemesas] = useState(false)
  const [observaciones, setObservaciones] = useState('')

  // Cargar datos
  const cargarDatos = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setErrorMsg(null)
    try {
      const [resVigente, resHistorial] = await Promise.all([
        parametrosService.obtenerTipoCambioVigente(token),
        parametrosService.listarHistorialTipoCambio(token, 30),
      ])

      if (resVigente?.exito && resVigente?.hay_tipo_cambio) {
        setTipoCambioVigente(resVigente.tipo_cambio)
        setEsDelDia(Boolean(resVigente.es_del_dia))

        // Precargar formulario con los valores vigentes si aún no se han editado
        if (resVigente.tipo_cambio) {
          setCompra(String(resVigente.tipo_cambio.compra || ''))
          setVenta(String(resVigente.tipo_cambio.venta || ''))
          setTcRemesas(String(resVigente.tipo_cambio.tc_remesas || ''))
          if (
            resVigente.tipo_cambio.tc_remesas &&
            Number(resVigente.tipo_cambio.tc_remesas) !== Number(resVigente.tipo_cambio.compra)
          ) {
            setDiferenciarRemesas(true)
          }
        }
      } else {
        setTipoCambioVigente(null)
        setEsDelDia(false)
      }

      if (resHistorial?.exito) {
        setHistorial(resHistorial.historial || [])
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al consultar la pizarra de tipo de cambio.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // Guardar / Actualizar
  const handleGuardar = async (e) => {
    e.preventDefault()
    setErrorMsg(null)
    setExitoMsg(null)

    const numCompra = Number(compra)
    const numVenta = Number(venta)
    const numTcRemesas = diferenciarRemesas && tcRemesas ? Number(tcRemesas) : numCompra

    if (isNaN(numCompra) || numCompra <= 0) {
      setErrorMsg('El tipo de cambio de compra debe ser un número válido mayor a 0.0000.')
      return
    }
    if (isNaN(numVenta) || numVenta <= 0) {
      setErrorMsg('El tipo de cambio de venta debe ser un número válido mayor a 0.0000.')
      return
    }
    if (numCompra > numVenta) {
      setErrorMsg('El T/C compra no puede ser mayor al T/C venta.')
      return
    }
    if (diferenciarRemesas && (isNaN(numTcRemesas) || numTcRemesas <= 0)) {
      setErrorMsg('El T/C remesas debe ser un número válido mayor a 0.0000.')
      return
    }

    setGuardando(true)
    try {
      const res = await parametrosService.guardarTipoCambio(token, {
        fecha,
        compra: numCompra,
        venta: numVenta,
        tcRemesas: numTcRemesas,
        observaciones,
      })

      if (res?.exito) {
        setExitoMsg(res.mensaje || 'Tipo de cambio guardado correctamente.')
        await cargarDatos()
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo guardar el tipo de cambio.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al registrar el tipo de cambio.')
    } finally {
      setGuardando(false)
    }
  }

  // Columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Fecha',
        selector: (row) => row.fecha,
        sortable: true,
        width: '130px',
        cell: (row) => (
          <div className="py-2">
            <span className="fw-bold">{row.fecha}</span>
            {row.es_hoy && (
              <CBadge color="success" className="ms-1 px-1 py-0 fs-8">
                Hoy
              </CBadge>
            )}
          </div>
        ),
      },
      {
        name: 'Compra (S/)',
        selector: (row) => row.compra,
        sortable: true,
        width: '130px',
        cell: (row) => <span className="fw-bold text-success font-monospace">S/ {Number(row.compra).toFixed(4)}</span>,
      },
      {
        name: 'Venta (S/)',
        selector: (row) => row.venta,
        sortable: true,
        width: '130px',
        cell: (row) => <span className="fw-bold text-primary font-monospace">S/ {Number(row.venta).toFixed(4)}</span>,
      },
      {
        name: 'Spread',
        selector: (row) => row.spread,
        sortable: true,
        width: '110px',
        cell: (row) => (
          <span className="badge bg-secondary font-monospace text-body-secondary">
            {Number(row.spread || row.venta - row.compra).toFixed(4)}
          </span>
        ),
      },
      {
        name: 'T/C Remesas',
        selector: (row) => row.tc_remesas,
        sortable: true,
        width: '140px',
        cell: (row) => (
          <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle font-monospace">
            S/ {Number(row.tc_remesas || row.compra).toFixed(4)}
          </span>
        ),
      },
      {
        name: 'Registrado Por',
        selector: (row) => row.registrado_por,
        sortable: true,
        grow: 1.2,
        cell: (row) => <span className="small text-body-secondary">{row.registrado_por || 'Sistema'}</span>,
      },
      {
        name: 'Observaciones',
        selector: (row) => row.observaciones,
        grow: 1.5,
        cell: (row) => (
          <span className="small text-muted text-truncate" title={row.observaciones}>
            {row.observaciones || '—'}
          </span>
        ),
      },
    ],
    [],
  )

  return (
    <div className="pizarra-tipo-cambio">
      {/* Alertas */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2">
          <CIcon icon={cilWarning} />
          <div>{errorMsg}</div>
        </CAlert>
      )}

      {exitoMsg && (
        <CAlert color="success" dismissible onClose={() => setExitoMsg(null)} className="d-flex align-items-center gap-2">
          <CIcon icon={cilCheckCircle} />
          <div>{exitoMsg}</div>
        </CAlert>
      )}

      {/* Alerta Preventiva de T/C Heredado */}
      {!cargando && tipoCambioVigente && !esDelDia && (
        <CAlert color="warning" className="d-flex align-items-center gap-2 mb-4">
          <CIcon icon={cilWarning} className="flex-shrink-0" />
          <div>
            <strong>Atención — Tasa Heredada:</strong> La empresa está operando con el Tipo de Cambio registrado el{' '}
            <strong>{tipoCambioVigente.fecha}</strong> (hace más de una jornada). Por favor, fija las tasas oficiales del día
            en el formulario inferior para asegurar la cotización en ventanilla.
          </div>
        </CAlert>
      )}

      {/* Tarjeta de Tasa Vigente Actual */}
      <CRow className="mb-4">
        <CCol md={12}>
          <CCard className="border shadow-sm">
            <CCardHeader className="bg-transparent d-flex justify-content-between align-items-center py-3">
              <div className="d-flex align-items-center gap-2">
                <CIcon icon={cilMoney} className="text-primary fs-5" />
                <h5 className="mb-0 fw-bold">Pizarra de Tipo de Cambio Vigente (USD ↔ PEN)</h5>
              </div>
              <div className="d-flex align-items-center gap-2">
                {tipoCambioVigente ? (
                  esDelDia ? (
                    <CBadge color="success" className="px-3 py-2 fs-7">
                      <CIcon icon={cilCheckCircle} className="me-1" />
                      Tasa del Día ({tipoCambioVigente.fecha})
                    </CBadge>
                  ) : (
                    <CBadge color="warning" className="px-3 py-2 fs-7 text-dark">
                      <CIcon icon={cilWarning} className="me-1" />
                      Tasa Heredada ({tipoCambioVigente.fecha})
                    </CBadge>
                  )
                ) : (
                  <CBadge color="danger" className="px-3 py-2 fs-7">
                    Sin T/C Registrado
                  </CBadge>
                )}
                <CButton
                  color="light"
                  size="sm"
                  variant="outline"
                  onClick={cargarDatos}
                  disabled={cargando}
                  title="Recargar cotizaciones"
                >
                  <CIcon icon={cilReload} spin={cargando} />
                </CButton>
              </div>
            </CCardHeader>

            <CCardBody>
              {cargando ? (
                <div className="text-center py-4">
                  <CSpinner color="primary" />
                  <div className="small text-body-secondary mt-2">Cargando cotizaciones...</div>
                </div>
              ) : tipoCambioVigente ? (
                <CRow className="g-3 text-center">
                  <CCol sm={6} lg={3}>
                    <div className="p-3 border rounded-3 bg-body-tertiary">
                      <div className="small text-body-secondary text-uppercase fw-semibold mb-1">T/C Compra</div>
                      <div className="fs-3 fw-bold text-success font-monospace">
                        S/ {Number(tipoCambioVigente.compra).toFixed(4)}
                      </div>
                      <div className="small text-muted mt-1">La empresa compra USD</div>
                    </div>
                  </CCol>

                  <CCol sm={6} lg={3}>
                    <div className="p-3 border rounded-3 bg-body-tertiary">
                      <div className="small text-body-secondary text-uppercase fw-semibold mb-1">T/C Venta</div>
                      <div className="fs-3 fw-bold text-primary font-monospace">
                        S/ {Number(tipoCambioVigente.venta).toFixed(4)}
                      </div>
                      <div className="small text-muted mt-1">La empresa vende USD</div>
                    </div>
                  </CCol>

                  <CCol sm={6} lg={3}>
                    <div className="p-3 border rounded-3 bg-body-tertiary">
                      <div className="small text-body-secondary text-uppercase fw-semibold mb-1">Spread Comercial</div>
                      <div className="fs-3 fw-bold text-secondary font-monospace">
                        {Number(tipoCambioVigente.venta - tipoCambioVigente.compra).toFixed(4)}
                      </div>
                      <div className="small text-muted mt-1">Margen por divisa</div>
                    </div>
                  </CCol>

                  <CCol sm={6} lg={3}>
                    <div className="p-3 border rounded-3 bg-info-subtle border-info-subtle">
                      <div className="small text-info-emphasis text-uppercase fw-semibold mb-1">T/C Remesas Oficial</div>
                      <div className="fs-3 fw-bold text-info-emphasis font-monospace">
                        S/ {Number(tipoCambioVigente.tc_remesas || tipoCambioVigente.compra).toFixed(4)}
                      </div>
                      <div className="small text-info-emphasis mt-1">Aplica en ventanilla de giros</div>
                    </div>
                  </CCol>
                </CRow>
              ) : (
                <div className="text-center py-4 text-body-secondary">
                  <CIcon icon={cilInfo} size="xxl" className="mb-2 text-warning" />
                  <p className="mb-0">Aún no se ha registrado ninguna tasa de cambio para tu empresa.</p>
                  <small>Utiliza el formulario siguiente para fijar la primera cotización.</small>
                </div>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {/* Formulario de Fijación de Tasas */}
      <CRow className="mb-4">
        <CCol md={12}>
          <CardGenerico
            header={
              <div className="d-flex align-items-center gap-2">
                <CIcon icon={cilSave} className="text-primary" />
                <h6 className="mb-0 fw-bold">Fijar o Actualizar Tipo de Cambio de la Fecha</h6>
              </div>
            }
          >
            <CForm onSubmit={handleGuardar}>
              <CRow className="g-3">
                <CCol md={3}>
                  <CFormLabel className="small fw-semibold">Fecha de Operación</CFormLabel>
                  <CFormInput
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                    disabled={guardando}
                  />
                  <div className="small text-muted mt-1">Por defecto fecha actual de hoy</div>
                </CCol>

                <CCol md={3}>
                  <CFormLabel className="small fw-semibold">T/C Compra (PEN/USD) *</CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    placeholder="Ej. 3.7350"
                    value={compra}
                    onChange={(e) => setCompra(e.target.value)}
                    required
                    disabled={guardando}
                    className="font-monospace fw-bold"
                  />
                  <div className="small text-muted mt-1">Ej. Casa de cambio compra dólares</div>
                </CCol>

                <CCol md={3}>
                  <CFormLabel className="small fw-semibold">T/C Venta (PEN/USD) *</CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    placeholder="Ej. 3.7650"
                    value={venta}
                    onChange={(e) => setVenta(e.target.value)}
                    required
                    disabled={guardando}
                    className="font-monospace fw-bold"
                  />
                  <div className="small text-muted mt-1">Ej. Casa de cambio vende dólares</div>
                </CCol>

                <CCol md={3}>
                  <CFormLabel className="small fw-semibold d-flex justify-content-between align-items-center">
                    <span>T/C Remesas (Pactado)</span>
                    <CFormCheck
                      id="checkDiferenciar"
                      label="Diferenciar"
                      checked={diferenciarRemesas}
                      onChange={(e) => {
                        setDiferenciarRemesas(e.target.checked)
                        if (!e.target.checked) setTcRemesas(compra)
                      }}
                      className="small"
                    />
                  </CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    placeholder={compra ? `Por defecto ${compra}` : 'Ej. 3.7350'}
                    value={diferenciarRemesas ? tcRemesas : compra}
                    onChange={(e) => setTcRemesas(e.target.value)}
                    disabled={!diferenciarRemesas || guardando}
                    className="font-monospace fw-bold bg-info-subtle border-info-subtle"
                  />
                  <div className="small text-muted mt-1">
                    {diferenciarRemesas ? 'Tasa pactada preferencial' : 'Hereda tasa de compra'}
                  </div>
                </CCol>

                <CCol md={12}>
                  <CFormLabel className="small fw-semibold">Observaciones / Motivo (Opcional)</CFormLabel>
                  <CFormInput
                    type="text"
                    placeholder="Ej. Ajuste matutino por volatilidad del mercado interbancario"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    disabled={guardando}
                  />
                </CCol>

                <CCol md={12} className="d-flex justify-content-end gap-2 mt-3">
                  <CButton
                    type="button"
                    color="secondary"
                    variant="ghost"
                    onClick={() => {
                      if (tipoCambioVigente) {
                        setCompra(String(tipoCambioVigente.compra || ''))
                        setVenta(String(tipoCambioVigente.venta || ''))
                        setTcRemesas(String(tipoCambioVigente.tc_remesas || ''))
                      }
                    }}
                    disabled={guardando}
                  >
                    Restablecer
                  </CButton>
                  <CButton type="submit" color="primary" disabled={guardando} className="px-4">
                    {guardando ? (
                      <>
                        <CSpinner size="sm" className="me-2" /> Guardando...
                      </>
                    ) : (
                      <>
                        <CIcon icon={cilSave} className="me-2" /> Guardar Tipo de Cambio Oficial
                      </>
                    )}
                  </CButton>
                </CCol>
              </CRow>
            </CForm>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Historial Reciente */}
      <CRow>
        <CCol md={12}>
          <CardGenerico
            header={
              <div className="d-flex align-items-center gap-2">
                <CIcon icon={cilHistory} className="text-primary" />
                <h6 className="mb-0 fw-bold">Historial de Tipos de Cambio Oficiales Registrados</h6>
              </div>
            }
          >
            <DataTableGenerico
              columns={columns}
              data={historial}
              loading={cargando}
              searchable={true}
              searchPlaceholder="Buscar por fecha, usuario, cotización..."
              exportable={true}
              exportFileName="Historial_Tipo_Cambio"
              pagination={true}
              itemsPerPage={10}
            />
          </CardGenerico>
        </CCol>
      </CRow>
    </div>
  )
}

export default PizarraTipoCambio

