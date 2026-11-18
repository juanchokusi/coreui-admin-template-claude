import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CRow,
  CCol,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormCheck,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSpreadsheet,
  cilPlus,
  cilPencil,
  cilReload,
  cilCheckCircle,
  cilWarning,
  cilBan,
  cilSave,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import { parametrosService } from '../../../services/parametrosService'
import { useSession } from '../../../hooks/useSession'
import { formatMoneySoles } from '../../../utils/validaciones'

const TarifarioRemesas = () => {
  const { token: sessionToken } = useSession()
  const token = sessionToken || sessionStorage.getItem('session_token') || sessionStorage.getItem('token')

  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)

  // Lista de tramos
  const [tarifas, setTarifas] = useState([])

  // Modal Crear / Editar
  const [modalVisible, setModalVisible] = useState(false)
  const [tarifaEditando, setTarifaEditando] = useState(null)

  // Formulario del Modal
  const [formMontoMin, setFormMontoMin] = useState('')
  const [formMontoMax, setFormMontoMax] = useState('')
  const [formTipoCalculo, setFormTipoCalculo] = useState('FIJO')
  const [formComisionFija, setFormComisionFija] = useState('')
  const [formPorcentaje, setFormPorcentaje] = useState('')
  const [formDescripcion, setFormDescripcion] = useState('')
  const [formOrden, setFormOrden] = useState('1')
  const [formActivo, setFormActivo] = useState(true)
  const [formError, setFormError] = useState(null)

  // Cargar datos
  const cargarTarifas = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setErrorMsg(null)
    try {
      const res = await parametrosService.listarTarifarioRemesas(token)
      if (res?.exito) {
        setTarifas(res.tarifas || [])
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo cargar el tarifario de remesas.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al conectar con el tarifario de remesas.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    cargarTarifas()
  }, [cargarTarifas])

  // Abrir modal para nuevo
  const handleAbrirNuevo = () => {
    setTarifaEditando(null)
    setFormMontoMin('')
    setFormMontoMax('')
    setFormTipoCalculo('FIJO')
    setFormComisionFija('')
    setFormPorcentaje('')
    setFormDescripcion('')
    setFormOrden(String((tarifas.length + 1) * 10))
    setFormActivo(true)
    setFormError(null)
    setModalVisible(true)
  }

  // Abrir modal para editar
  const handleAbrirEditar = (tarifa) => {
    setTarifaEditando(tarifa)
    setFormMontoMin(String(tarifa.monto_min || '0'))
    setFormMontoMax(String(tarifa.monto_max || ''))
    setFormTipoCalculo(tarifa.tipo_calculo || 'FIJO')
    setFormComisionFija(String(tarifa.comision_fija || ''))
    setFormPorcentaje(String(tarifa.porcentaje || ''))
    setFormDescripcion(tarifa.descripcion || '')
    setFormOrden(String(tarifa.orden || '0'))
    setFormActivo(Boolean(tarifa.activo))
    setFormError(null)
    setModalVisible(true)
  }

  // Guardar tramo
  const handleGuardarTarifa = async (e) => {
    e.preventDefault()
    setFormError(null)

    const min = Number(formMontoMin)
    const max = Number(formMontoMax)
    const fija = Number(formComisionFija || 0)
    const porc = Number(formPorcentaje || 0)
    const ord = Number(formOrden || 0)

    if (isNaN(min) || min < 0) {
      setFormError('El monto mínimo debe ser mayor o igual a 0.00.')
      return
    }
    if (isNaN(max) || max < min) {
      setFormError('El monto máximo debe ser mayor o igual al monto mínimo.')
      return
    }
    if (formTipoCalculo === 'FIJO' && (isNaN(fija) || fija <= 0)) {
      setFormError('Para la modalidad FIJA, debe ingresar una comisión fija mayor a 0.00.')
      return
    }
    if (formTipoCalculo === 'PORCENTUAL' && (isNaN(porc) || porc <= 0)) {
      setFormError('Para la modalidad PORCENTUAL, debe ingresar un porcentaje mayor a 0.00%.')
      return
    }
    if (formTipoCalculo === 'MIXTO' && (fija <= 0 || porc <= 0)) {
      setFormError('Para la modalidad MIXTA, debe ingresar tanto una comisión fija como un porcentaje mayores a 0.')
      return
    }

    setGuardando(true)
    try {
      const res = await parametrosService.guardarTarifaRemesa(token, {
        idTarifa: tarifaEditando?.id_tarifa || null,
        montoMin: min,
        montoMax: max,
        tipoCalculo: formTipoCalculo,
        comisionFija: fija,
        porcentaje: porc,
        descripcion: formDescripcion,
        orden: ord,
        activo: formActivo,
      })

      if (res?.exito) {
        setExitoMsg(res.mensaje || 'Tramo tarifario guardado correctamente.')
        setModalVisible(false)
        await cargarTarifas()
      } else {
        setFormError(res?.mensaje || 'No se pudo guardar el tramo tarifario.')
      }
    } catch (err) {
      setFormError(err.message || 'Error al guardar el tramo tarifario.')
    } finally {
      setGuardando(false)
    }
  }

  // Cambiar estado activo/inactivo
  const handleToggleEstado = async (tarifa) => {
    const nuevoEstado = !tarifa.activo
    try {
      const res = await parametrosService.cambiarEstadoTarifaRemesa(token, tarifa.id_tarifa, nuevoEstado)
      if (res?.exito) {
        setExitoMsg(`Tramo tarifario ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`)
        await cargarTarifas()
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo actualizar el estado.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al cambiar estado del tramo.')
    }
  }

  // Columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Orden',
        selector: (row) => row.orden,
        sortable: true,
        width: '80px',
        cell: (row) => <span className="fw-semibold text-secondary">{row.orden}</span>,
      },
      {
        name: 'Rango de Giro (PEN)',
        selector: (row) => row.monto_min,
        sortable: true,
        grow: 1.5,
        cell: (row) => (
          <div className="py-2">
            <span className="fw-bold font-monospace text-body">
              {formatMoneySoles(row.monto_min)} &nbsp;—&nbsp; {formatMoneySoles(row.monto_max)}
            </span>
            {row.descripcion && <div className="small text-muted text-truncate">{row.descripcion}</div>}
          </div>
        ),
      },
      {
        name: 'Modalidad',
        selector: (row) => row.tipo_calculo,
        sortable: true,
        width: '140px',
        cell: (row) => {
          if (row.tipo_calculo === 'FIJO') {
            return <CBadge color="primary" className="px-2 py-1">Fijo (Monto)</CBadge>
          }
          if (row.tipo_calculo === 'PORCENTUAL') {
            return <CBadge color="info" className="px-2 py-1">Porcentual (%)</CBadge>
          }
          return <CBadge color="warning" className="px-2 py-1 text-dark">Mixto (Fijo + %)</CBadge>
        },
      },
      {
        name: 'Tarifa / Comisión',
        selector: (row) => row.comision_fija,
        sortable: true,
        grow: 1.2,
        cell: (row) => {
          if (row.tipo_calculo === 'FIJO') {
            return <span className="fw-bold text-success font-monospace">{formatMoneySoles(row.comision_fija)}</span>
          }
          if (row.tipo_calculo === 'PORCENTUAL') {
            return <span className="fw-bold text-info font-monospace">{Number(row.porcentaje).toFixed(2)}%</span>
          }
          return (
            <span className="fw-bold text-warning-emphasis font-monospace">
              {formatMoneySoles(row.comision_fija)} + {Number(row.porcentaje).toFixed(2)}%
            </span>
          )
        },
      },
      {
        name: 'Estado',
        selector: (row) => row.activo,
        sortable: true,
        width: '110px',
        cell: (row) => (
          <CBadge color={row.activo ? 'success' : 'secondary'} className="px-2 py-1">
            {row.activo ? 'Activo' : 'Inactivo'}
          </CBadge>
        ),
      },
      {
        name: 'Acciones',
        width: '150px',
        cell: (row) => (
          <div className="d-flex gap-1 py-1">
            <CButton
              color="primary"
              variant="outline"
              size="sm"
              onClick={() => handleAbrirEditar(row)}
              title="Editar tramo"
            >
              <CIcon icon={cilPencil} size="sm" />
            </CButton>
            <CButton
              color={row.activo ? 'danger' : 'success'}
              variant="outline"
              size="sm"
              onClick={() => handleToggleEstado(row)}
              title={row.activo ? 'Desactivar tramo' : 'Activar tramo'}
            >
              <CIcon icon={row.activo ? cilBan : cilCheckCircle} size="sm" />
            </CButton>
          </div>
        ),
      },
    ],
    [],
  )

  return (
    <div className="tarifario-remesas">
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

      {/* Tarjeta explicativa de la regla RN-PAR-04 */}
      <CAlert color="info" className="d-flex align-items-center gap-2 mb-4">
        <CIcon icon={cilSpreadsheet} className="flex-shrink-0 fs-5" />
        <div className="small">
          <strong>Regla de Tarifación Unificada (RN-PAR-04 / RN-PAR-06):</strong> Todos los tramos se configuran en{' '}
          <strong>Soles (PEN)</strong>. Cuando un cliente envíe un giro en <strong>Dólares (USD)</strong>, el sistema convierte el monto al
          Tipo de Cambio pactado de la fecha, evalúa la matriz en Soles y sugiere la comisión equivalente en Dólares. El cajero en ventanilla
          puede modificar la tarifa libremente si acuerda un valor negociado con el cliente.
        </div>
      </CAlert>

      {/* Grilla Principal */}
      <CRow>
        <CCol md={12}>
          <CardGenerico
            header={
              <div className="d-flex justify-content-between align-items-center w-100">
                <div className="d-flex align-items-center gap-2">
                  <CIcon icon={cilSpreadsheet} className="text-primary" />
                  <h6 className="mb-0 fw-bold">Matriz de Comisiones Escalonadas de Remesas</h6>
                </div>
                <div className="d-flex gap-2">
                  <CButton color="light" size="sm" variant="outline" onClick={cargarTarifas} disabled={cargando} title="Recargar">
                    <CIcon icon={cilReload} spin={cargando} />
                  </CButton>
                  <CButton color="primary" size="sm" onClick={handleAbrirNuevo}>
                    <CIcon icon={cilPlus} className="me-1" /> Nuevo Tramo Tarifario
                  </CButton>
                </div>
              </div>
            }
          >
            <DataTableGenerico
              columns={columns}
              data={tarifas}
              loading={cargando}
              searchable={true}
              searchPlaceholder="Buscar por monto, tipo, descripción..."
              exportable={true}
              exportFileName="Tarifario_Remesas"
              pagination={true}
              itemsPerPage={10}
            />
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Modal Crear / Editar Tramo */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} size="lg" alignment="center">
        <CModalHeader className="py-2">
          <CModalTitle className="fs-6 fw-bold d-flex align-items-center gap-2">
            <CIcon icon={cilSpreadsheet} className="text-primary" />
            {tarifaEditando ? `Editar Tramo Tarifario #${tarifaEditando.id_tarifa}` : 'Crear Nuevo Tramo Tarifario'}
          </CModalTitle>
        </CModalHeader>

        <CForm onSubmit={handleGuardarTarifa}>
          <CModalBody className="py-3">
            {formError && (
              <CAlert color="danger" className="py-2 small mb-3">
                {formError}
              </CAlert>
            )}

            <CRow className="g-3">
              <CCol md={3}>
                <CFormLabel className="small fw-semibold">Monto Mínimo (S/) *</CFormLabel>
                <CFormInput
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formMontoMin}
                  onChange={(e) => setFormMontoMin(e.target.value)}
                  required
                  disabled={guardando}
                  className="font-monospace fw-bold"
                />
              </CCol>

              <CCol md={3}>
                <CFormLabel className="small fw-semibold">Monto Máximo (S/) *</CFormLabel>
                <CFormInput
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ej. 500.00"
                  value={formMontoMax}
                  onChange={(e) => setFormMontoMax(e.target.value)}
                  required
                  disabled={guardando}
                  className="font-monospace fw-bold"
                />
              </CCol>

              <CCol md={3}>
                <CFormLabel className="small fw-semibold">Tipo de Cálculo *</CFormLabel>
                <CFormSelect
                  value={formTipoCalculo}
                  onChange={(e) => setFormTipoCalculo(e.target.value)}
                  disabled={guardando}
                >
                  <option value="FIJO">Fijo (Monto en S/)</option>
                  <option value="PORCENTUAL">Porcentual (%)</option>
                  <option value="MIXTO">Mixto (Fijo + %)</option>
                </CFormSelect>
              </CCol>

              <CCol md={3}>
                <CFormLabel className="small fw-semibold">Orden de Prioridad</CFormLabel>
                <CFormInput
                  type="number"
                  step="1"
                  min="0"
                  placeholder="10"
                  value={formOrden}
                  onChange={(e) => setFormOrden(e.target.value)}
                  disabled={guardando}
                />
              </CCol>

              {/* Campos dinámicos según tipo de cálculo */}
              {(formTipoCalculo === 'FIJO' || formTipoCalculo === 'MIXTO') && (
                <CCol md={formTipoCalculo === 'MIXTO' ? 6 : 12}>
                  <CFormLabel className="small fw-semibold">Comisión Fija (S/) *</CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej. 5.00"
                    value={formComisionFija}
                    onChange={(e) => setFormComisionFija(e.target.value)}
                    required={formTipoCalculo === 'FIJO' || formTipoCalculo === 'MIXTO'}
                    disabled={guardando}
                    className="font-monospace fw-bold text-success"
                  />
                  <div className="small text-muted mt-1">Monto fijo que se cobrará en Soles</div>
                </CCol>
              )}

              {(formTipoCalculo === 'PORCENTUAL' || formTipoCalculo === 'MIXTO') && (
                <CCol md={formTipoCalculo === 'MIXTO' ? 6 : 12}>
                  <CFormLabel className="small fw-semibold">Porcentaje (%) *</CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    placeholder="Ej. 3.00"
                    value={formPorcentaje}
                    onChange={(e) => setFormPorcentaje(e.target.value)}
                    required={formTipoCalculo === 'PORCENTUAL' || formTipoCalculo === 'MIXTO'}
                    disabled={guardando}
                    className="font-monospace fw-bold text-info"
                  />
                  <div className="small text-muted mt-1">% a calcular sobre el monto del giro</div>
                </CCol>
              )}

              <CCol md={12}>
                <CFormLabel className="small fw-semibold">Descripción Informativa</CFormLabel>
                <CFormInput
                  type="text"
                  placeholder="Ej. Giros menores interurbanos"
                  value={formDescripcion}
                  onChange={(e) => setFormDescripcion(e.target.value)}
                  disabled={guardando}
                />
              </CCol>

              <CCol md={12}>
                <CFormCheck
                  id="checkActivoTarifa"
                  label="Tramo activo para cálculo automático en ventanilla"
                  checked={formActivo}
                  onChange={(e) => setFormActivo(e.target.checked)}
                  disabled={guardando}
                />
              </CCol>
            </CRow>
          </CModalBody>

          <CModalFooter className="py-2">
            <CButton color="secondary" variant="ghost" onClick={() => setModalVisible(false)} disabled={guardando}>
              Cancelar
            </CButton>
            <CButton type="submit" color="primary" disabled={guardando} className="px-4">
              {guardando ? (
                <>
                  <CSpinner size="sm" className="me-2" /> Guardando...
                </>
              ) : (
                <>
                  <CIcon icon={cilSave} className="me-2" /> Guardar Tramo
                </>
              )}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </div>
  )
}

export default TarifarioRemesas

