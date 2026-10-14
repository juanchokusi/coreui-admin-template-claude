import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';

/**
 * Componente de Página individual para Ticket de Entrega (Cliente).
 * Puede reutilizarse directamente dentro de un <Document> múltiple.
 */
export const Entrega_TicketPage = ({ config, remesa }) => {
  if (!remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';
  const montoEntregado = Number(remesa.monto) || 0;

  const fechaFormat = remesa.created_at
    ? format(new Date(remesa.created_at), 'yyyy-MM-dd HH:mm:ss')
    : '';

  return (
    <Page size={[226.77, 'auto']} style={ticketStyles.page}>
      <TicketHeader
        config={config}
        titulo="TICKET DE ENTREGA"
      />

      {/* DATOS DE LA OPERACION */}
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Numero</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>{remesa.codigo_remesa || ''}</Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Fecha</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>{fechaFormat}</Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Remite</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {remesa.remitente ? `${remesa.remitente.apellidos || ''} ${remesa.remitente.nombres || ''}`.trim() : ''}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Destino</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {remesa.sucursal_destino ? remesa.sucursal_destino.nombre : ''}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Benefi.</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {remesa.beneficiario ? `${remesa.beneficiario.apellidos || ''} ${remesa.beneficiario.nombres || ''}`.trim() : ''}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>DNI/Doc.</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {remesa.beneficiario?.numero_documento || '-'}
        </Text>
      </View>

      {/* SECCION IMPORTES (En entrega de cliente no se cobra comisión al beneficiario) */}
      <View style={ticketStyles.section5_Importes}>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporteTotal}>Monto Entregado:</Text>
          <Text style={ticketStyles.valorImporteTotal}>{simbolo} {montoEntregado.toFixed(2)}</Text>
        </View>
      </View>

      {/* TOTALES EN LETRAS */}
      <View style={ticketStyles.section6_TotalesLetras}>
        <Text style={ticketStyles.letrasSon}>
          Son: {numeroALetras(montoEntregado, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
        </Text>
        
        <TicketFooter
          config={config}
          usuario={remesa.usuario}
          fecha={fechaFormat}
        />
      </View>
    </Page>
  );
};

/**
 * Documento PDF para Ticket de Entrega (Cliente).
 */
const Entrega_TicketPDF = ({ config, remesa, asPage = false }) => {
  if (!remesa) return null;
  if (asPage) {
    return <Entrega_TicketPage config={config} remesa={remesa} />;
  }
  return (
    <Document>
      <Entrega_TicketPage config={config} remesa={remesa} />
    </Document>
  );
};

export default Entrega_TicketPDF;
