import React from 'react';
import { Document } from '@react-pdf/renderer';
import Recepcion_TicketPDF from './tickets/Recepcion_TicketPDF';
import Entrega_TicketPDF, { Entrega_TicketPage } from './tickets/Entrega_TicketPDF';
import ControlInternoEntrega_TicketPDF, { ControlInternoEntrega_TicketPage } from './tickets/ControlInternoEntrega_TicketPDF';
import Fraccion_TicketPDF, { Fraccion_TicketPage } from './tickets/Fraccion_TicketPDF';
import ControlInternoFraccion_TicketPDF, { ControlInternoFraccion_TicketPage } from './tickets/ControlInternoFraccion_TicketPDF';
import Boleta_TicketPDF from './tickets/Boleta_TicketPDF';
import Factura_TicketPDF from './tickets/Factura_TicketPDF';
import NotaCredito_TicketPDF from './tickets/NotaCredito_TicketPDF';

/**
 * Componente despachador inteligente de tickets/comprobantes en formato PDF (80mm).
 * Enruta estrictamente a cada componente individual o ensambla ambos ejemplares según corresponda.
 */
const TicketPDF = ({ 
  config, 
  configCliente, 
  configOperador, 
  remesa, 
  idFraccion, 
  tipoTicket, 
  tipoComprobante, 
  modoVista 
}) => {
  if (!remesa) return null;

  const tipo = tipoTicket || tipoComprobante || remesa.tipo_comprobante_nombre || '';
  const tipoNombre = tipo.toLowerCase().trim();

  const confCliente = configCliente || config || {};
  const confOperador = configOperador || config || {};

  // 1. CASO MODO 'AMBOS' (Impresión consecutiva de 2 páginas: Cliente + Control Interno)
  if (modoVista === 'ambos') {
    if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
      return (
        <Document>
          <Fraccion_TicketPage config={confCliente} remesa={remesa} idFraccion={idFraccion} />
          <ControlInternoFraccion_TicketPage config={confOperador} remesa={remesa} idFraccion={idFraccion} />
        </Document>
      );
    }
    return (
      <Document>
        <Entrega_TicketPage config={confCliente} remesa={remesa} />
        <ControlInternoEntrega_TicketPage config={confOperador} remesa={remesa} />
      </Document>
    );
  }

  // 2. CASO MODO VISTA ESPECÍFICO 'cliente'
  if (modoVista === 'cliente') {
    if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
      return <Fraccion_TicketPDF config={confCliente} remesa={remesa} idFraccion={idFraccion} />;
    }
    return <Entrega_TicketPDF config={confCliente} remesa={remesa} />;
  }

  // 3. CASO MODO VISTA ESPECÍFICO 'control_interno'
  if (modoVista === 'control_interno') {
    if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
      return <ControlInternoFraccion_TicketPDF config={confOperador} remesa={remesa} idFraccion={idFraccion} />;
    }
    return <ControlInternoEntrega_TicketPDF config={confOperador} remesa={remesa} />;
  }

  // 4. MAPEO ESTRICTO 1 A 1 POR TIPO DE COMPROBANTE (Para TicketConfig y despacho general)
  // 4.1 Comprobantes Fiscales
  if (tipoNombre.includes('factura')) {
    return <Factura_TicketPDF config={config || confCliente} remesa={remesa} />;
  }
  if (tipoNombre.includes('boleta')) {
    return <Boleta_TicketPDF config={config || confCliente} remesa={remesa} />;
  }
  if (tipoNombre.includes('nota') || tipoNombre.includes('credito') || tipoNombre.includes('crédito')) {
    return <NotaCredito_TicketPDF config={config || confCliente} remesa={remesa} />;
  }

  // 4.2 Control Interno Entrega
  if (tipoNombre.includes('control') || (tipoNombre.includes('interno') && tipoNombre.includes('entrega'))) {
    if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
      return <ControlInternoFraccion_TicketPDF config={config || confOperador} remesa={remesa} idFraccion={idFraccion} />;
    }
    return <ControlInternoEntrega_TicketPDF config={config || confOperador} remesa={remesa} />;
  }

  // 4.3 Ticket Entrega (Cliente)
  if (tipoNombre.includes('entrega') || tipoNombre.includes('pago') || tipoNombre.includes('liquidacion') || tipoNombre.includes('liquidación')) {
    if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
      return <Fraccion_TicketPDF config={config || confCliente} remesa={remesa} idFraccion={idFraccion} />;
    }
    return <Entrega_TicketPDF config={config || confCliente} remesa={remesa} />;
  }

  // 4.4 Fracción individual
  if (idFraccion || tipoNombre.includes('fraccion') || tipoNombre.includes('parcial')) {
    return <Fraccion_TicketPDF config={config || confCliente} remesa={remesa} idFraccion={idFraccion} />;
  }

  // 4.5 Ticket Recepción (Envío de remesa) y fallback general
  return <Recepcion_TicketPDF config={config || confCliente} remesa={remesa} />;
};

export default TicketPDF;
