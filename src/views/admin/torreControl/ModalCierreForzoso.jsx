import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormInput,
  CFormTextarea,
  CFormLabel,
  CAlert,
  CBadge,
  CSpinner,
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
  cilLockLocked,
  cilCheckCircle,
  cilWarning,
  cilCash,
  cilNotes,
  cilCloudUpload,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import VoucherUpload from '../../../components/VoucherUpload'
import { cajaService } from '../../../services/cajaService'
import { formatMoneySoles } from '../../../utils/validaciones'

const DENOMINACIONES_INICIALES = {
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
}

const VALORES_DENOMINACIONES = {
  billetes200: 200,
  billetes100: 100,
  billetes50: 50,
  billetes20: 20,
  billetes10: 10,
  monedas5: 5,
  monedas2: 2,
  monedas1: 1,
  monedas050: 0.5,
  monedas020: 0.2,
  monedas010: 0.1,
}

const ModalCierreForzoso = ({
  visible,
  setVisible,
  caja = null,
  onCierreExitoso = null,
  token,
}) => {
  const [tipoCierre, setTipoCierre] = useState('CONTABLE_SISTEMA') // 'CONTABLE_SISTEMA' | 'CONTEO_FISICO'
  const [motivo, setMotivo] = useState('')
  const [denominaciones, setDenominaciones] = useState(DENOMINACIONES_INICIALES)
  const [voucherUrl, setVoucherUrl] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    if (visible) {
      setTipoCierre('CONTABLE_SISTEMA')
      setMotivo('')
      setDenominaciones(DENOMINACIONES_INICIALES)
      setVoucherUrl(null)
      setErrorMsg(null)
    }
  }, [visible])

  const handleDenomChange = (clave, valor) => {
    const cant = parseInt(valor, 10)
    setDenominaciones((prev) => ({
      ...prev,
      [clave]: isNaN(cant) || cant < 0 ? 0 : cant,
    }))
  }

  // Cálculo del total físico en caso de conteo
  const totalFisicoContado = Object.keys(denominaciones).reduce((acc, clave) => {
    return acc + (denominaciones[clave] || 0) * VALORES_DENOMINACIONES[clave]
  }, 0)

  const saldoSistema = caja?.saldo_estimado_actual || 0
  const diferencia =
    tipoCierre === 'CONTABLE_SISTEMA'
      ? 0.00
      : parseFloat((totalFisicoContado - saldoSistema).toFixed(2))

  const handleCerrarCaja = async () => {
    setErrorMsg(null)

    if (!motivo || motivo.trim().length < 8) {
      setErrorMsg('Debe ingresar un motivo explicativo obligatorio (mínimo 8 caracteres) para justificar el cierre forzoso por supervisión.')
      return
    }

    if (!caja?.id_caja) {
      setErrorMsg('Identificador de caja inválido.')
      return
    }

    let detallesArray = null
    let montoFisicoFinal = null

    if (tipoCierre === 'CONTEO_FISICO') {
      montoFisicoFinal = parseFloat(totalFisicoContado.toFixed(2))
      detallesArray = Object.keys(denominaciones).map((k) => ({
        denominacion: VALORES_DENOMINACIONES[k],
        cantidad: denominaciones[k] || 0,
        subtotal: parseFloat(((denominaciones[k] || 0) * VALORES_DENOMINACIONES[k]).toFixed(2)),
      }))
    } else {
      montoFisicoFinal = saldoSistema
    }

    setGuardando(true)
    try {
      const res = await cajaService.cerrarCajaForzoso(token, {
        idCaja: caja.id_caja,
        tipoCierre,
        montoFisico: montoFisicoFinal,
        detalles: detallesArray,
        motivo: motivo.trim(),
        voucherUrl,
      })

      if (res && res.exito) {
        if (onCierreExitoso) {
          onCierreExitoso(res)
        }
        setVisible(false)
      } else {
        setErrorMsg(res?.mensaje || 'No se pudo procesar el cierre forzoso.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error de comunicación al ejecutar el cierre forzoso.')
    } finally {
      setGuardando(false)
    }
  }

  if (!caja) return null

  return (
    <CModal
      visible={visible}
      onClose={() => !guardando && setVisible(false)}
      backdrop="static"
      size="lg"
      alignment="center"
    >
      <CModalHeader closeButton={!guardando} className="bg-danger bg-opacity-10">
        <CModalTitle className="d-flex align-items-center gap-2 fs-6 fw-bold text-danger">
          <CIcon icon={cilLockLocked} />
          Cierre Forzoso Administrativo — {caja.nombre_sucursal}
        </CModalTitle>
      </CModalHeader>

      <CModalBody className="p-4">
        {/* Banner de Caja Afectada */}
        <CardGenerico className="border-0 bg-body-tertiary mb-3 p-3">
          <CRow className="g-2">
            <CCol xs={12} sm={6}>
              <div className="small text-body-secondary">Sucursal:</div>
              <div className="fw-bold text-body">{caja.nombre_sucursal}</div>
              <div className="small text-body-secondary mt-1">Cajero Titular:</div>
              <div className="fw-semibold text-body">{caja.cajero_nombre || 'Sin Cajero Asignado'}</div>
            </CCol>
            <CCol xs={12} sm={6}>
              <div className="small text-body-secondary">Apertura Original:</div>
              <div className="small text-body">
                {caja.fecha_apertura ? new Date(caja.fecha_apertura).toLocaleString() : '-'}
              </div>
              <div className="small text-body-secondary mt-1">Saldo Teórico del Sistema:</div>
              <div className="fs-5 fw-bold text-primary">{formatMoneySoles(saldoSistema)}</div>
            </CCol>
          </CRow>
        </CardGenerico>

        {errorMsg && (
          <CAlert color="danger" className="d-flex align-items-center gap-2 py-2 small mb-3">
            <CIcon icon={cilWarning} className="flex-shrink-0" />
            <div>{errorMsg}</div>
          </CAlert>
        )}

        {/* Pestañas de Selección de Modo (RN-TOR-03) */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold small text-body-secondary d-block">
            Modalidad de Cierre de Contingencia:
          </CFormLabel>
          <CNav variant="pills" className="small gap-2">
            <CNavItem>
              <CNavLink
                active={tipoCierre === 'CONTABLE_SISTEMA'}
                onClick={() => setTipoCierre('CONTABLE_SISTEMA')}
                disabled={guardando}
                style={{ cursor: 'pointer' }}
                className="fw-semibold"
              >
                1. Cierre Contable de Emergencia (Sin Conteo Físico)
              </CNavLink>
            </CNavItem>
            <CNavItem>
              <CNavLink
                active={tipoCierre === 'CONTEO_FISICO'}
                onClick={() => setTipoCierre('CONTEO_FISICO')}
                disabled={guardando}
                style={{ cursor: 'pointer' }}
                className="fw-semibold"
              >
                2. Conteo Físico en Sede (Supervisor)
              </CNavLink>
            </CNavItem>
          </CNav>
        </div>

        {/* MODO 1: CONTABLE SISTEMA */}
        {tipoCierre === 'CONTABLE_SISTEMA' && (
          <CAlert color="info" className="small d-flex align-items-start gap-2 mb-3">
            <CIcon icon={cilNotes} className="flex-shrink-0 mt-1" />
            <div>
              <strong>Cierre Contable de Oficio:</strong> Se asentará un saldo final idéntico al saldo del sistema (<strong>{formatMoneySoles(saldoSistema)}</strong>) con diferencia S/ 0.00. La sucursal quedará <strong>desbloqueada de inmediato</strong> para que el nuevo personal pueda abrir la caja de hoy (RN-TOR-04).
            </div>
          </CAlert>
        )}

        {/* MODO 2: CONTEO FÍSICO */}
        {tipoCierre === 'CONTEO_FISICO' && (
          <div className="mb-3">
            <div className="small text-body-secondary mb-2">
              Ingrese el efectivo real verificado físicamente en la gaveta:
            </div>
            <div className="table-responsive" style={{ maxHeight: '240px' }}>
              <CTable small hover bordered align="middle" className="text-center mb-0">
                <CTableHead className="bg-body-secondary small text-uppercase">
                  <CTableRow>
                    <CTableHeaderCell>Denominación</CTableHeaderCell>
                    <CTableHeaderCell style={{ width: '120px' }}>Cantidad</CTableHeaderCell>
                    <CTableHeaderCell className="text-end">Subtotal</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody className="small">
                  {Object.keys(VALORES_DENOMINACIONES).map((k) => {
                    const valor = VALORES_DENOMINACIONES[k]
                    const cantidad = denominaciones[k] || 0
                    const subtotal = cantidad * valor
                    return (
                      <CTableRow key={k}>
                        <CTableDataCell className="fw-semibold text-start ps-3">
                          {valor >= 10 ? `Billete S/ ${valor}` : `Moneda S/ ${valor.toFixed(2)}`}
                        </CTableDataCell>
                        <CTableDataCell>
                          <CFormInput
                            type="number"
                            min="0"
                            size="sm"
                            value={cantidad || ''}
                            onChange={(e) => handleDenomChange(k, e.target.value)}
                            disabled={guardando}
                            className="text-center py-0"
                            placeholder="0"
                          />
                        </CTableDataCell>
                        <CTableDataCell className="text-end pe-3 fw-bold text-body">
                          {formatMoneySoles(subtotal)}
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                </CTableBody>
              </CTable>
            </div>

            {/* Resumen de Comparación */}
            <CardGenerico className="border-0 bg-body-tertiary mt-2 p-2">
              <div className="d-flex justify-content-between align-items-center small">
                <span>Físico Contado: <strong className="text-success">{formatMoneySoles(totalFisicoContado)}</strong></span>
                <span>Sistema: <strong className="text-primary">{formatMoneySoles(saldoSistema)}</strong></span>
                <span>
                  Diferencia:{' '}
                  <CBadge
                    color={diferencia === 0 ? 'success' : diferencia < 0 ? 'danger' : 'info'}
                    className="px-2 py-1"
                  >
                    {diferencia > 0 ? `+${formatMoneySoles(diferencia)}` : formatMoneySoles(diferencia)}
                  </CBadge>
                </span>
              </div>
            </CardGenerico>
          </div>
        )}

        {/* Motivo Obligatorio de Cierre */}
        <div className="mb-3">
          <CFormLabel className="fw-semibold small text-body-secondary">
            Motivo Obligatorio del Cierre por Supervisión *
          </CFormLabel>
          <CFormTextarea
            rows={2}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            disabled={guardando}
            placeholder="Ej: Cajero ausente por descanso médico sin aviso. Se procede al cierre administrativo para desbloquear la apertura de hoy..."
            className="small"
          />
          <div className="form-text small text-body-secondary">
            Este texto se guardará inmutablemente en la bitácora de auditoría y en el arqueo del empleado ausente.
          </div>
        </div>

        {/* Subida Opcional de Acta / Foto */}
        <div className="mb-2">
          <CFormLabel className="fw-semibold small text-body-secondary">
            Acta de Supervisión o Fotografía de Gaveta (Opcional)
          </CFormLabel>
          <VoucherUpload onUploadSuccess={(url) => setVoucherUrl(url)} />
          {voucherUrl && (
            <div className="small text-success mt-1 d-flex align-items-center gap-1">
              <CIcon icon={cilCheckCircle} /> Sustento adjuntado correctamente.
            </div>
          )}
        </div>
      </CModalBody>

      <CModalFooter className="bg-body-tertiary">
        <CButton
          color="secondary"
          variant="ghost"
          onClick={() => setVisible(false)}
          disabled={guardando}
        >
          Cancelar
        </CButton>
        <CButton
          color="danger"
          onClick={handleCerrarCaja}
          disabled={guardando || !motivo || motivo.trim().length < 8}
        >
          {guardando ? (
            <>
              <CSpinner size="sm" className="me-2" />
              Procesando Cierre...
            </>
          ) : (
            <>
              <CIcon icon={cilLockLocked} className="me-1" />
              Confirmar y Desbloquear Sucursal
            </>
          )}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

ModalCierreForzoso.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  caja: PropTypes.shape({
    id_caja: PropTypes.number,
    nombre_sucursal: PropTypes.string,
    cajero_nombre: PropTypes.string,
    saldo_estimado_actual: PropTypes.number,
    fecha_apertura: PropTypes.string,
  }),
  onCierreExitoso: PropTypes.func,
  token: PropTypes.string.isRequired,
}

export default ModalCierreForzoso

