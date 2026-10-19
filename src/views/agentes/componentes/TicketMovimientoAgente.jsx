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

const TicketMovimientoAgente = ({ visible, onClose, movimiento, agente }) => {
  const ticketRef = useRef(null)

  if (!movimiento || !agente) return null

  const montoNum =
    movimiento.monto !== undefined
      ? Number(movimiento.monto)
      : Math.max(
          Number(movimiento.monto_cuenta_ing || 0),
          Number(movimiento.monto_cuenta_sal || 0),
          Number(movimiento.monto_efectivo_ing || 0),
          Number(movimiento.monto_efectivo_sal || 0)
        )

  const handlePrint = () => {
    const printContent = ticketRef.current
    if (!printContent) return

    const printWindow = window.open('', '', 'width=400,height=600')
    printWindow.document.write(`
      <html>
        <head>
          <title>Constancia Operación Agente Bancario</title>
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
        <CModalTitle className="h6 mb-0">Constancia de Agente Bancario</CModalTitle>
      </CModalHeader>
      <CModalBody className="p-3 bg-light">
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
              AGENTE BANCARIO MULTIRED
            </div>
            <div style={{ fontSize: '10px' }}>OPERACIONES DE CORRESPONSAL</div>
            <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>
          </div>

          <div>
            <div className="d-flex justify-content-between">
              <span>Nro. Trans:</span>
              <strong>#{movimiento.id_transaccion_agente || '---'}</strong>
            </div>
            <div className="d-flex justify-content-between">
              <span>Fecha/Hora:</span>
              <span>
                {movimiento.fecha_tran
                  ? new Date(movimiento.fecha_tran).toLocaleString('es-PE')
                  : new Date().toLocaleString('es-PE')}
              </span>
            </div>
            <div className="d-flex justify-content-between">
              <span>Agente:</span>
              <strong>{agente.nombre_agente}</strong>
            </div>
            <div className="d-flex justify-content-between">
              <span>Banco:</span>
              <span>{agente.banco_abreviatura || agente.banco_nombre}</span>
            </div>
            <div className="d-flex justify-content-between">
              <span>Cuenta POS:</span>
              <span style={{ fontSize: '11px' }}>{agente.numero_cuenta}</span>
            </div>
          </div>

          <div className="divider" style={{ borderTop: '1px dashed #000', margin: '6px 0' }}></div>

          <div>
            <div className="d-flex justify-content-between">
              <span>Operación:</span>
              <strong>{movimiento.tipo_transaccion_nombre || movimiento.tipo_transaccion}</strong>
            </div>
            {movimiento.nro_operacion && (
              <div className="d-flex justify-content-between">
                <span>Voucher POS:</span>
                <strong>{movimiento.nro_operacion}</strong>
              </div>
            )}
            <div className="d-flex justify-content-between mt-1">
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>MONTO:</span>
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
                S/. {montoNum.toFixed(2)}
              </span>
            </div>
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
            <div>Cajero: {movimiento.empleado_nombre || 'Operador'}</div>
            <div style={{ marginTop: '12px' }}>*** Comprobante de Agente Bancario ***</div>
            <div style={{ fontSize: '9px', marginTop: '4px' }}>Conserve este ticket para cualquier reclamo</div>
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

TicketMovimientoAgente.propTypes = {
  visible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  movimiento: PropTypes.object,
  agente: PropTypes.object,
}

export default TicketMovimientoAgente
