import React from 'react';
import Recepcion_TicketPDF from './tickets/Recepcion_TicketPDF';
import Entrega_TicketPDF from './tickets/Entrega_TicketPDF';
import Fraccion_TicketPDF from './tickets/Fraccion_TicketPDF';
import Boleta_TicketPDF from './tickets/Boleta_TicketPDF';
import Factura_TicketPDF from './tickets/Factura_TicketPDF';
import NotaCredito_TicketPDF from './tickets/NotaCredito_TicketPDF';

/**
 * Componente despachador inteligente de tickets/comprobantes en formato PDF (80mm).
 * Detecta dinámicamente el tipo de comprobante en base a:
 * - remesa.tipo_comprobante_nombre
 * - remesa.id_tipo_comprobante
 * - presencia de idFraccion
 */
const TicketPDF = ({ config, remesa, idFraccion, tipoTicket, tipoComprobante, modoVista }) => {
  if (!config || !remesa) return null;

  const tipo = tipoTicket || tipoComprobante || remesa.tipo_comprobante_nombre || '';
  const tipoNombre = tipo.toLowerCase().trim();

  // 1. Caso Fracción / Pago parcial
  if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
    const modoFraccion = modoVista === 'preview' 
      ? (tipoNombre.includes('control') ? 'control_interno' : 'cliente') 
      : 'ambos';
    return <Fraccion_TicketPDF config={config} remesa={remesa} idFraccion={idFraccion} modo={modoFraccion} />;
  }

  // 2. Comprobante Fiscal: Factura Electrónica
  if (tipoNombre.includes('factura')) {
    return <Factura_TicketPDF config={config} remesa={remesa} />;
  }

  // 3. Comprobante Fiscal: Boleta de Venta
  if (tipoNombre.includes('boleta')) {
    return <Boleta_TicketPDF config={config} remesa={remesa} />;
  }

  // 4. Comprobante Fiscal: Nota de Crédito
  if (tipoNombre.includes('nota') || tipoNombre.includes('credito') || tipoNombre.includes('crédito')) {
    return <NotaCredito_TicketPDF config={config} remesa={remesa} />;
  }

  // 5. Caso individual: Ticket Control Interno Entrega (por ejemplo al configurar en TicketConfig)
  if (tipoNombre.includes('control') && tipoNombre.includes('entrega')) {
    return <Entrega_TicketPDF config={config} remesa={remesa} modo="control_interno" />;
  }

  // 6. Caso individual: Ticket Entrega (en previsualización de configuración muestra solo el ticket del cliente, sin firma ni huella)
  if (modoVista === 'preview' && tipoNombre.includes('entrega')) {
    return <Entrega_TicketPDF config={config} remesa={remesa} modo="cliente" />;
  }

  // 7. Ticket Operativo: Entrega / Liquidación / Cobro en ventanilla en ejecución (genera ambos tickets: cliente y operador)
  if (
    tipoNombre.includes('entrega') || 
    tipoNombre.includes('pago') || 
    tipoNombre.includes('liquidacion') || 
    tipoNombre.includes('liquidación') ||
    remesa.estado === 'COBRADA'
  ) {
    return <Entrega_TicketPDF config={config} remesa={remesa} modo="ambos" />;
  }

  // 8. Por defecto o Ticket de Recepción / Envío
  return <Recepcion_TicketPDF config={config} remesa={remesa} />;
};

export default TicketPDF;
