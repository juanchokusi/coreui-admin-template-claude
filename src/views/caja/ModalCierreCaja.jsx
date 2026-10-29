import React, { useState, useEffect } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CRow,
  CCol,
  CFormInput,
  CFormTextarea,
  CButton,
  CSpinner,
  CAlert,
  CBadge
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilCheckCircle, cilWarning, cilCloudUpload } from '@coreui/icons'
import { cajaService } from '../../services/cajaService'
import { formatMoneySoles } from '../../utils/validaciones'
import VoucherUpload from '../../components/VoucherUpload'
import CardGenerico from '../../components/common/CardGenerico'
import { RenderCeldaMedia } from '../../components/common/DataTableGenerico'

const ModalCierreCaja = ({ 
  visible, 
  setVisible, 
  idCaja, 
  token, 
  onCierreExitoso, 
  idSucursal = null,
  esCajaPendiente = false,
  onPostCierre = null
}) => {
  const [denominaciones, setDenominaciones] = useState({
    billetes200: 0,
    billetes100: 0,
    billetes50: 0,
    billetes20: 0,
    billetes10: 0,
    monedas5: 0,
    monedas2: 0,
    monedas1: 0,
    monedas050: 0,
    monedas020: 0,
    monedas010: 0,
  })

  const [observaciones, setObservaciones] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [resultadoCierre, setResultadoCierre] = useState(null)
  const [voucherUrlSubido, setVoucherUrlSubido] = useState(null)
  const [guardandoVoucher, setGuardandoVoucher] = useState(false)
  const [voucherMsg, setVoucherMsg] = useState(null)

  // Reset al abrir el modal
  useEffect(() => {
    if (visible) {
      setDenominaciones({
        billetes200: 0,
        billetes100: 0,
        billetes50: 0,
        billetes20: 0,
        billetes10: 0,
        monedas5: 0,
        monedas2: 0,
        monedas1: 0,
        monedas050: 0,
        monedas020: 0,
        monedas010: 0,
      })
      setObservaciones('')
      setErrorMsg(null)
      setResultadoCierre(null)
      setVoucherUrlSubido(null)
      setGuardandoVoucher(false)
      setVoucherMsg(null)
    }
  }, [visible])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    const cantidad = parseInt(value, 10) || 0

    setDenominaciones((prev) => ({
      ...prev,
      [name]: cantidad >= 0 ? cantidad : 0,
    }))
  }

  // Conteo en centavos enteros para evitar imprecisiones de punto flotante
  const totalCentavos = (
    (denominaciones.billetes200 * 20000) +
    (denominaciones.billetes100 * 10000) +
    (denominaciones.billetes50 * 5000) +
    (denominaciones.billetes20 * 2000) +
    (denominaciones.billetes10 * 1000) +
    (denominaciones.monedas5 * 500) +
    (denominaciones.monedas2 * 200) +
    (denominaciones.monedas1 * 100) +
    (denominaciones.monedas050 * 50) +
    (denominaciones.monedas020 * 20) +
    (denominaciones.monedas010 * 10)
  )

  const totalArqueo = Number((totalCentavos / 100).toFixed(2))

  const handleConfirmarCierre = async () => {
    try {
      setGuardando(true)
      setErrorMsg(null)

      const detalles = [
        { denominacion: 200, cantidad: denominaciones.billetes200, subtotal: Number(((denominaciones.billetes200 * 20000) / 100).toFixed(2)) },
        { denominacion: 100, cantidad: denominaciones.billetes100, subtotal: Number(((denominaciones.billetes100 * 10000) / 100).toFixed(2)) },
        { denominacion: 50, cantidad: denominaciones.billetes50, subtotal: Number(((denominaciones.billetes50 * 5000) / 100).toFixed(2)) },
        { denominacion: 20, cantidad: denominaciones.billetes20, subtotal: Number(((denominaciones.billetes20 * 2000) / 100).toFixed(2)) },
        { denominacion: 10, cantidad: denominaciones.billetes10, subtotal: Number(((denominaciones.billetes10 * 1000) / 100).toFixed(2)) },
        { denominacion: 5, cantidad: denominaciones.monedas5, subtotal: Number(((denominaciones.monedas5 * 500) / 100).toFixed(2)) },
        { denominacion: 2, cantidad: denominaciones.monedas2, subtotal: Number(((denominaciones.monedas2 * 200) / 100).toFixed(2)) },
        { denominacion: 1, cantidad: denominaciones.monedas1, subtotal: Number(((denominaciones.monedas1 * 100) / 100).toFixed(2)) },
        { denominacion: 0.50, cantidad: denominaciones.monedas050, subtotal: Number(((denominaciones.monedas050 * 50) / 100).toFixed(2)) },
        { denominacion: 0.20, cantidad: denominaciones.monedas020, subtotal: Number(((denominaciones.monedas020 * 20) / 100).toFixed(2)) },
        { denominacion: 0.10, cantidad: denominaciones.monedas010, subtotal: Number(((denominaciones.monedas010 * 10) / 100).toFixed(2)) },
      ].filter(d => d.cantidad > 0)

      const res = await cajaService.cerrarCaja({
        token,
        montoFisico: totalArqueo,
        detalles,
        idCaja,
        observaciones: observaciones.trim() || null,
        idSucursal,
      })

      if (res.exito) {
        setResultadoCierre(res)
        if (onCierreExitoso) onCierreExitoso(res)
      } else {
        setErrorMsg(res.mensaje || 'Error al procesar el cierre de caja.')
      }
    } catch (err) {
      console.error('Error al cerrar caja:', err)
      setErrorMsg(err.message || 'Error de conexión al cerrar la caja.')
    } finally {
      setGuardando(false)
    }
  }

  const handleVoucherUploadSuccess = async (url) => {
    if (!resultadoCierre?.id_caja) return
    try {
      setGuardandoVoucher(true)
      setVoucherMsg(null)
      const resVoucher = await cajaService.registrarVoucherCaja(token, resultadoCierre.id_caja, url)
      if (resVoucher?.exito) {
        setVoucherUrlSubido(url)
        setVoucherMsg({ color: 'success', texto: 'Voucher de cierre guardado exitosamente.' })
        if (onCierreExitoso) {
          onCierreExitoso({ ...resultadoCierre, voucher_url: url })
        }
      } else {
        setVoucherMsg({
          color: 'danger',
          texto: resVoucher?.mensaje || 'No se pudo registrar el voucher en la base de datos.',
        })
      }
    } catch (err) {
      console.error('Error registrando voucher de cierre:', err)
      setVoucherMsg({
        color: 'danger',
        texto: err.message || 'Error al vincular el voucher a la caja cerrada.',
      })
    } finally {
      setGuardandoVoucher(false)
    }
  }

  const handleCerrarModalFinal = () => {
    setVisible(false)
    setResultadoCierre(null)
    setVoucherUrlSubido(null)
    setVoucherMsg(null)
  }

  return (
    <CModal
      visible={visible}
      onClose={() => {
        if (!guardando) setVisible(false)
      }}
      size="lg"
      backdrop="static"
      alignment="center"
    >
      <CModalHeader className="bg-dark text-white">
        <CModalTitle className="d-flex align-items-center">
          <CIcon icon={cilLockLocked} className="me-2" />
          {resultadoCierre
            ? (esCajaPendiente ? 'Resumen de Cierre de Caja Anterior' : 'Resumen de Cierre de Caja')
            : (esCajaPendiente ? 'Cierre de Caja Anterior — Arqueo Ciego Obligatorio' : 'Cierre de Turno — Arqueo Ciego')}
        </CModalTitle>
      </CModalHeader>

      <CModalBody className="p-4">
        {resultadoCierre ? (
          /* PASO 2: Resumen del Cierre Procesado */
          <div>
            <div className="text-center mb-4">
              <CIcon icon={cilCheckCircle} size="3xl" className="text-success mb-2" />
              <h4 className="fw-bold text-success mb-1">¡Caja Cerrada Exitosamente!</h4>
              <p className="text-muted small">El turno ha sido concluido y el saldo físico sellado para auditoría.</p>

              {resultadoCierre.tipo_diferencia === 'CUADRADO' && (
                <CBadge color="success" className="fs-6 px-3 py-2">
                  ✓ Caja Cuadrada Perfectamente (Diferencia S/ 0.00)
                </CBadge>
              )}
              {resultadoCierre.tipo_diferencia === 'SOBRANTE' && (
                <CBadge color="warning" className="fs-6 px-3 py-2">
                  ▲ Sobrante en Caja: + {formatMoneySoles(Math.abs(resultadoCierre.diferencia))}
                </CBadge>
              )}
              {resultadoCierre.tipo_diferencia === 'FALTANTE' && (
                <CBadge color="danger" className="fs-6 px-3 py-2">
                  ▼ Faltante en Caja: - {formatMoneySoles(Math.abs(resultadoCierre.diferencia))}
                </CBadge>
              )}
            </div>

            <CardGenerico className="p-3 rounded border mb-3">
              <CRow className="g-2 text-center">
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Saldo Inicial</div>
                  <div className="fw-bold">{formatMoneySoles(resultadoCierre.saldo_inicial)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Ingresos / Egresos</div>
                  <div className="small text-success">+ {formatMoneySoles(resultadoCierre.total_ingresos)}</div>
                  <div className="small text-danger">- {formatMoneySoles(resultadoCierre.total_egresos)}</div>
                </CCol>
                <CCol xs={6} md={3} className="border-end">
                  <div className="text-muted small">Saldo del Sistema</div>
                  <div className="fw-bold text-primary">{formatMoneySoles(resultadoCierre.saldo_sistema)}</div>
                </CCol>
                <CCol xs={6} md={3}>
                  <div className="text-muted small">Físico Contado</div>
                  <div className="fw-bold">{formatMoneySoles(resultadoCierre.monto_fisico_contado)}</div>
                </CCol>
              </CRow>
            </CardGenerico>

            {observaciones && (
              <div className="small text-muted border-top pt-2 mb-3">
                <strong>Observaciones registradas:</strong> {observaciones}
              </div>
            )}

            {/* Carga de Voucher / Miniatura al terminar de cerrar la caja */}
            <CardGenerico className="p-3 border rounded mt-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="mb-0 fw-bold d-flex align-items-center">
                  <CIcon icon={cilCloudUpload} className="me-2 text-primary" />
                  Sustento / Voucher de Cierre de Caja
                </h6>
                <CBadge color={voucherUrlSubido ? 'success' : 'secondary'}>
                  {voucherUrlSubido ? 'Archivo Adjunto' : 'Opcional'}
                </CBadge>
              </div>
              <p className="small text-muted mb-3">
                Adjunta una foto o documento PDF del arqueo/cierre. Se mostrará como miniatura en el resumen mensual de cajas.
              </p>

              {voucherMsg && (
                <CAlert color={voucherMsg.color} className="py-2 small mb-2">
                  {voucherMsg.texto}
                </CAlert>
              )}

              {guardandoVoucher ? (
                <div className="text-center py-3">
                  <CSpinner size="sm" color="primary" className="me-2" />
                  <span className="small text-muted">Vinculando archivo a la caja cerrada...</span>
                </div>
              ) : voucherUrlSubido ? (
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 p-2 border rounded">
                  <div className="d-flex align-items-center gap-3">
                    <RenderCeldaMedia
                      url={voucherUrlSubido}
                      onClick={() => window.open(voucherUrlSubido, '_blank', 'noopener,noreferrer')}
                    />
                    <div>
                      <div className="fw-bold text-success small">✓ Archivo cargado correctamente</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Haz clic en la miniatura para abrir el archivo.
                      </div>
                    </div>
                  </div>
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setVoucherUrlSubido(null)
                      setVoucherMsg(null)
                    }}
                  >
                    Reemplazar archivo
                  </CButton>
                </div>
              ) : (
                <VoucherUpload onUploadSuccess={handleVoucherUploadSuccess} />
              )}
            </CardGenerico>
          </div>
        ) : (
          /* PASO 1: Formulario de Arqueo Ciego */
          <div>
            {esCajaPendiente && (
              <CAlert color="warning" className="d-flex align-items-center mb-3 py-2 border border-warning shadow-sm">
                <CIcon icon={cilWarning} className="flex-shrink-0 me-2 text-warning" size="lg" />
                <div className="small">
                  <strong>⚠️ Cierre de Turno Anterior Obligatorio:</strong> Esta caja quedó abierta de una fecha anterior. El módulo de Caja se encuentra bloqueado hasta que realice el arqueo y cierre físico. Al completar este proceso, será redirigido para aperturar su turno de hoy.
                </div>
              </CAlert>
            )}

            <CAlert color="info" className="d-flex align-items-center mb-3 py-2">
              <CIcon icon={cilWarning} className="flex-shrink-0 me-2" size="lg" />
              <div className="small">
                <strong>Modalidad de Arqueo Ciego:</strong> Ingrese el recuento físico de billetes y monedas disponibles en ventanilla. El sistema contrastará el saldo automáticamente al registrar el cierre.
              </div>
            </CAlert>

            <CRow className="g-3">
              {/* Columna Billetes */}
              <CCol md={6}>
                <h6 className="text-primary border-bottom pb-1 mb-2 fw-bold">Billetes</h6>
                {[
                  { name: 'billetes200', label: 'S/ 200', valor: 200 },
                  { name: 'billetes100', label: 'S/ 100', valor: 100 },
                  { name: 'billetes50', label: 'S/ 50', valor: 50 },
                  { name: 'billetes20', label: 'S/ 20', valor: 20 },
                  { name: 'billetes10', label: 'S/ 10', valor: 10 },
                ].map((item) => (
                  <CRow key={item.name} className="mb-2 align-items-center">
                    <CCol xs={4} className="text-end fw-semibold small">
                      {item.label}
                    </CCol>
                    <CCol xs={8}>
                      <CFormInput
                        type="number"
                        min="0"
                        name={item.name}
                        value={denominaciones[item.name] || ''}
                        onChange={handleInputChange}
                        placeholder="0"
                        size="sm"
                      />
                    </CCol>
                  </CRow>
                ))}
              </CCol>

              {/* Columna Monedas */}
              <CCol md={6}>
                <h6 className="text-primary border-bottom pb-1 mb-2 fw-bold">Monedas</h6>
                {[
                  { name: 'monedas5', label: 'S/ 5.00', valor: 5 },
                  { name: 'monedas2', label: 'S/ 2.00', valor: 2 },
                  { name: 'monedas1', label: 'S/ 1.00', valor: 1 },
                  { name: 'monedas050', label: 'S/ 0.50', valor: 0.5 },
                  { name: 'monedas020', label: 'S/ 0.20', valor: 0.2 },
                  { name: 'monedas010', label: 'S/ 0.10', valor: 0.1 },
                ].map((item) => (
                  <CRow key={item.name} className="mb-2 align-items-center">
                    <CCol xs={4} className="text-end fw-semibold small">
                      {item.label}
                    </CCol>
                    <CCol xs={8}>
                      <CFormInput
                        type="number"
                        min="0"
                        name={item.name}
                        value={denominaciones[item.name] || ''}
                        onChange={handleInputChange}
                        placeholder="0"
                        size="sm"
                      />
                    </CCol>
                  </CRow>
                ))}
              </CCol>
            </CRow>

            {/* Totalizador del Arqueo */}
            <div className="bg-light p-3 rounded d-flex justify-content-between align-items-center mt-3 border">
              <div>
                <span className="text-secondary small fw-bold text-uppercase">Total Contado Físico</span>
                <div className="text-muted small" style={{ fontSize: '0.75rem' }}>Efectivo total en gaveta</div>
              </div>
              <h3 className="mb-0 text-success fw-bold">{formatMoneySoles(totalArqueo)}</h3>
            </div>

            {/* Observaciones */}
            <div className="mt-3">
              <label className="small fw-semibold text-muted mb-1">
                Observaciones o Justificación de Cierre (Opcional):
              </label>
              <CFormTextarea
                rows="2"
                placeholder="Indique cualquier observación sobre el conteo físico o discrepancias..."
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                size="sm"
              />
            </div>

            {errorMsg && (
              <CAlert color="danger" className="mt-3 mb-0 py-2 small">
                {errorMsg}
              </CAlert>
            )}
          </div>
        )}
      </CModalBody>

      <CModalFooter>
        {resultadoCierre ? (
          <CButton 
            color="primary" 
            className="fw-bold px-4"
            onClick={() => {
              handleCerrarModalFinal()
              if (onPostCierre) onPostCierre()
            }}
          >
            {esCajaPendiente ? 'Entendido e Ir a Apertura de Turno Hoy' : 'Entendido y Finalizar'}
          </CButton>
        ) : (
          <>
            <CButton color="secondary" onClick={() => setVisible(false)} disabled={guardando}>
              Cancelar
            </CButton>
            <CButton color="danger" onClick={handleConfirmarCierre} disabled={guardando} className="fw-bold">
              {guardando ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Cerrando Turno...
                </>
              ) : (
                esCajaPendiente ? 'Confirmar y Cerrar Caja Anterior' : 'Confirmar y Cerrar Caja'
              )}
            </CButton>
          </>
        )}
      </CModalFooter>
    </CModal>
  )
}

export default ModalCierreCaja
