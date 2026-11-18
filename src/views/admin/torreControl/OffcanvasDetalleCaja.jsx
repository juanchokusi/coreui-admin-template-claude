import React from 'react'
import PropTypes from 'prop-types'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  COffcanvasBody,
  CCloseButton,
  CBadge,
  CProgress,
  CButton,
  CAlert,
  CRow,
  CCol,
  CImage,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilLockLocked,
  cilPencil,
  cilUser,
  cilWarning,
  cilClock,
  cilCheckCircle,
} from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const OffcanvasDetalleCaja = ({
  visible,
  setVisible,
  caja = null,
  onAbrirCierreForzoso = null,
  onAbrirEditarTecho = null,
}) => {
  if (!caja) return null

  const esHuerfana = caja.es_huerfana === true
  const estaAbierta = caja.estado_operativo === 'ABIERTA'
  const saldoActual = caja.saldo_estimado_actual || 0
  const limiteGaveta = caja.limite_efectivo_gaveta || 5000
  const porcentaje = caja.porcentaje_ocupacion || 0

  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={() => setVisible(false)}
      style={{ width: '450px', maxWidth: '95vw' }}
    >
      <COffcanvasHeader className="border-bottom">
        <COffcanvasTitle className="d-flex align-items-center gap-2 fs-6 fw-bold">
          <CIcon icon={cilSpeedometer} className="text-primary" />
          {caja.nombre_sucursal}
        </COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
      </COffcanvasHeader>

      <COffcanvasBody className="p-3">
        {/* Banner de Estado Operativo */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <span className="text-body-secondary small">Estado Operativo:</span>
          <div>
            {esHuerfana ? (
              <CBadge color="danger" className="px-2 py-1">
                ⚠️ HUÉRFANA (DE DÍAS PREVIOS)
              </CBadge>
            ) : estaAbierta ? (
              <CBadge color="success" className="px-2 py-1">
                🟢 ABIERTA HOY
              </CBadge>
            ) : caja.estado_operativo === 'CERRADA' ? (
              <CBadge color="secondary" className="px-2 py-1">
                ⚪ CERRADA
              </CBadge>
            ) : (
              <CBadge color="warning" className="text-dark px-2 py-1">
                🟡 SIN APERTURA
              </CBadge>
            )}
          </div>
        </div>

        {/* Alerta si es huérfana */}
        {esHuerfana && (
          <CAlert color="danger" className="small d-flex align-items-start gap-2 mb-3">
            <CIcon icon={cilWarning} className="flex-shrink-0 mt-1" />
            <div>
              <strong>Sucursal Bloqueada:</strong> Esta caja permanece abierta desde el{' '}
              {caja.fecha_apertura ? new Date(caja.fecha_apertura).toLocaleDateString() : 'día anterior'}.
              Impide la apertura de turno de hoy hasta que se ejecute el arqueo y cierre.
            </div>
          </CAlert>
        )}

        {/* Tarjeta de Información de Cajero */}
        <CardGenerico className="border-0 bg-body-tertiary mb-3 p-3">
          <div className="d-flex align-items-center gap-2 mb-2">
            <CIcon icon={cilUser} className="text-primary" />
            <span className="fw-semibold text-body small">Cajero Responsable</span>
          </div>
          <div className="fw-bold text-body">{caja.cajero_nombre || 'Sin Cajero Asignado'}</div>
          {caja.cajero_documento && (
            <div className="small text-body-secondary">DNI: {caja.cajero_documento}</div>
          )}
          <div className="small text-body-secondary mt-2 d-flex align-items-center gap-1">
            <CIcon icon={cilClock} size="sm" />
            <span>
              Apertura:{' '}
              {caja.fecha_apertura ? new Date(caja.fecha_apertura).toLocaleString() : 'No aperturada'}
            </span>
          </div>
        </CardGenerico>

        {/* Techo de Gaveta y Semáforo */}
        <CardGenerico className="border-0 bg-body-tertiary mb-3 p-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-semibold text-body small">Monitoreo de Gaveta</span>
            <CButton
              color="primary"
              variant="ghost"
              size="sm"
              onClick={() => onAbrirEditarTecho && onAbrirEditarTecho(caja)}
              className="py-0 px-1 small"
            >
              <CIcon icon={cilPencil} size="sm" className="me-1" />
              Editar Techo
            </CButton>
          </div>

          <div className="d-flex justify-content-between align-items-baseline mb-1">
            <span className="fs-5 fw-bold text-primary">{formatMoneySoles(saldoActual)}</span>
            <span className="small text-body-secondary">
              Límite: {formatMoneySoles(limiteGaveta)}
            </span>
          </div>

          <CProgress
            thin
            value={Math.min(porcentaje, 100)}
            color={caja.semaforo_techo === 'CRITICO' ? 'danger' : caja.semaforo_techo === 'ALERTA' ? 'warning' : 'success'}
            className="mb-2"
          />

          <div className="d-flex justify-content-between align-items-center small text-body-secondary">
            <span>Ocupación: <strong>{porcentaje}%</strong></span>
            <span>
              {caja.semaforo_techo === 'CRITICO' ? (
                <span className="text-danger fw-bold">🔴 EXCESO CRÍTICO</span>
              ) : caja.semaforo_techo === 'ALERTA' ? (
                <span className="text-warning fw-bold">🟡 ADVERTENCIA PREVENTIVA</span>
              ) : (
                <span className="text-success fw-bold">🟢 DENTRO DEL LÍMITE</span>
              )}
            </span>
          </div>
        </CardGenerico>

        {/* Desglose Operativo de la Caja */}
        {caja.id_caja && (
          <CardGenerico className="border-0 bg-body-tertiary mb-3 p-3">
            <span className="fw-semibold text-body small d-block mb-2">Desglose de Efectivo</span>
            <div className="d-flex justify-content-between small py-1 border-bottom">
              <span className="text-body-secondary">Saldo Inicial:</span>
              <span className="fw-semibold">{formatMoneySoles(caja.saldo_inicial_efectivo || 0)}</span>
            </div>
            <div className="d-flex justify-content-between small py-1 border-bottom">
              <span className="text-body-secondary">Remesas Captadas ({caja.total_remesas_count || 0}):</span>
              <span className="fw-semibold text-success">+{formatMoneySoles(caja.total_remesas_monto || 0)}</span>
            </div>
            <div className="d-flex justify-content-between small py-1 border-bottom">
              <span className="text-body-secondary">Otros Ingresos de Caja:</span>
              <span className="fw-semibold text-success">+{formatMoneySoles(caja.total_ingresos_movimientos || 0)}</span>
            </div>
            <div className="d-flex justify-content-between small py-1 border-bottom">
              <span className="text-body-secondary">Egresos / Liquidaciones:</span>
              <span className="fw-semibold text-danger">-{formatMoneySoles(caja.total_egresos_movimientos || 0)}</span>
            </div>
            <div className="d-flex justify-content-between small pt-2 fw-bold text-body">
              <span>Saldo Actual Proyectado:</span>
              <span className="text-primary">{formatMoneySoles(saldoActual)}</span>
            </div>
          </CardGenerico>
        )}

        {/* Voucher de cierre si existe */}
        {caja.voucher_url && (
          <div className="mb-3">
            <span className="small text-body-secondary fw-semibold d-block mb-1">
              Sustento / Voucher de Cierre:
            </span>
            <div className="text-center p-2 border rounded bg-body">
              <CImage src={caja.voucher_url} fluid style={{ maxHeight: '150px' }} />
            </div>
          </div>
        )}

        {/* Botones de Acción */}
        <div className="d-grid gap-2 mt-4">
          {(esHuerfana || estaAbierta) && (
            <CButton
              color={esHuerfana ? 'danger' : 'warning'}
              onClick={() => onAbrirCierreForzoso && onAbrirCierreForzoso(caja)}
              className="fw-bold"
            >
              <CIcon icon={cilLockLocked} className="me-2" />
              {esHuerfana ? 'Ejecutar Cierre Forzoso de Caja' : 'Cerrar Caja por Supervisión'}
            </CButton>
          )}

          <CButton
            color="primary"
            variant="outline"
            onClick={() => onAbrirEditarTecho && onAbrirEditarTecho(caja)}
          >
            <CIcon icon={cilPencil} className="me-2" />
            Ajustar Techo de Gaveta
          </CButton>
        </div>
      </COffcanvasBody>
    </COffcanvas>
  )
}

OffcanvasDetalleCaja.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  caja: PropTypes.object,
  onAbrirCierreForzoso: PropTypes.func,
  onAbrirEditarTecho: PropTypes.func,
}

export default OffcanvasDetalleCaja

