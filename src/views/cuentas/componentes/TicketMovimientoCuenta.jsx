import React, { useRef } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPrint } from '@coreui/icons'

const TicketMovimientoCuenta = ({ visible, onClose, movimiento, cuenta }) => {
  const ticketRef = useRef(null)

  if (!movimiento || !cuenta) return null

  const simbolo = cuenta.moneda === 'USD' ? '$' : 'S/.'
  const montoNum =
    movimiento.naturaleza === 'INGRESO'
      ? Number(movimiento.monto_ing || movimiento.monto || 0)
      : Number(movimiento.monto_sal || movimiento.monto || 0)

  const handlePrint = () => {
    const printContent = ticketRef.current
    if (!printContent) return

    const printWindow = window.open('', '', 'width=400,height=600')
    printWindow.document.write(`
      <html>
        <head>
          <title>Constancia Movimiento de Cuenta</title>
          <style>
            @page { margin: 0; size: 80mm auto; }
            body {
              font-family: 'Courier New', Courier, monospace;
              width: 76mm;
              margin: 0 auto;
              padding: 5mm;
              font-size: 12px;
              line-height: 1.3;
              color: #000;
            }
            .text-center { text-align: center; }
            .text-end { text-align: right; }
            .fw-bold { font-weight: bold; }
            .divider { border-top: 1px dashed #000; margin: 6px 0; }
            .row { display: flex; justify-content: space-between; }
            .title { font-size: 14px; font-weight: bold; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
      printWindow.close()
    }, 250)
  }

  return (
    <CModal visible={visible} onClose={onClose} size="sm" alignment="center">
      <CModalHeader>
        <CModalTitle className="h6 mb-0">Constancia de Movimiento</CModalTitle>
      </CModalHeader>
      <CModalBody className="p-3 bg-body-secondary">
        <div
          ref={ticketRef}
          className="bg-white p-3 border shadow-sm mx-auto"
          style={{
            fontFamily: 'Courier New, monospace',
            fontSize: '12px',
            maxWidth: '300px',
            color: '#000',
          }}
        >
          <div className="text-center">
            <div className="title" style={{ fontSize: '13px', fontWeight: 'bold' }}>
              AGENCIA & REMESAS
            </div>
            <div style={{ fontSize: '10px' }}>OPERACIONES CUENTA EMPRESA</div>
            <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>
          </div>

          <div>
            <div className="d-flex justify-content-between">
              <span>Nro. Trans:</span>
              <strong>#{movimiento.id_transaccion_cuenta || '---'}</strong>
            </div>
            <div className="d-flex justify-content-between">
              <span>Fecha/Hora:</span>
              <span>{movimiento.fecha_tran ? new Date(movimiento.fecha_tran).toLocaleString('es-PE') : new Date().toLocaleString('es-PE')}</span>
            </div>
            <div className="d-flex justify-content-between">
              <span>Banco:</span>
              <strong>{cuenta.banco_abreviatura || cuenta.banco_nombre}</strong>
            </div>
            <div className="d-flex justify-content-between">
              <span>Cuenta:</span>
              <span style={{ fontSize: '11px' }}>{cuenta.numero_cuenta}</span>
            </div>
          </div>

          <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>

          <div>
            <div className="d-flex justify-content-between">
              <span>Operación:</span>
              <strong>{movimiento.tipo_transaccion_nombre || movimiento.tipo_transaccion}</strong>
            </div>
            <div className="d-flex justify-content-between">
              <span>Naturaleza:</span>
              <strong>{movimiento.naturaleza}</strong>
            </div>
            {movimiento.nro_operacion && (
              <div className="d-flex justify-content-between">
                <span>Voucher Bancario:</span>
                <strong>{movimiento.nro_operacion}</strong>
              </div>
            )}
            <div className="d-flex justify-content-between mt-1">
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>MONTO:</span>
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
                {simbolo} {montoNum.toFixed(2)}
              </span>
            </div>
            {movimiento.saldo_actual !== undefined && (
              <div className="d-flex justify-content-between">
                <span>Saldo Resultante:</span>
                <span>{simbolo} {Number(movimiento.saldo_actual).toFixed(2)}</span>
              </div>
            )}
          </div>

          {movimiento.observacion && (
            <>
              <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>
              <div>
                <span style={{ fontSize: '10px' }}>Obs: {movimiento.observacion}</span>
              </div>
            </>
          )}

          <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>

          <div className="text-center" style={{ fontSize: '10px' }}>
            <div>Operador: {movimiento.empleado_nombre || 'Asociado'}</div>
            <div style={{ marginTop: '12px' }}>*** Constancia de Operación Interna ***</div>
          </div>
        </div>
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" variant="ghost" onClick={onClose}>
          Cerrar
        </CButton>
        <CButton color="primary" onClick={handlePrint} className="d-flex align-items-center">
          <CIcon icon={cilPrint} className="me-2" />
          Imprimir Ticket
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

TicketMovimientoCuenta.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  movimiento: PropTypes.object,
  cuenta: PropTypes.object,
}

export default TicketMovimientoCuenta
