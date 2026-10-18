import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';

/**
 * Componente de Página individual para Ticket Control Interno Recepción (Operador).
 * Sirve de archivo/control para el operador de ventanilla al registrar un giro.
 * No incluye recuadro de firma/huella, contiene datos de operación e importes desglosados.
 */
export const ControlInternoRecepcion_TicketPage = ({ config, remesa }) => {
  if (!remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  const monto = Number(remesa.monto) || 0;
  const comision = Number(remesa.comision) || 0;
  const otros = Number(remesa.otros) || 0;
  const total = monto + comision + otros;

  let fechaFormat = '';
  if (remesa.created_at) {
    try {
      const d = new Date(remesa.created_at);
      if (!isNaN(d.getTime())) {
        fechaFormat = format(d, 'yyyy-MM-dd HH:mm:ss');
      } else {
        fechaFormat = String(remesa.created_at).replace('T', ' ').slice(0, 19);
      }
    } catch {
      fechaFormat = String(remesa.created_at).replace('T', ' ').slice(0, 19);
    }
  }

  const nombreRemitente = typeof remesa.remitente === 'string'
    ? remesa.remitente
    : remesa.remitente
    ? `${remesa.remitente.apellidos || ''} ${remesa.remitente.nombres || ''}`.trim()
    : '';
  const docRemitente = typeof remesa.remitente === 'object' && remesa.remitente?.numero_documento
    ? ` (${remesa.remitente.numero_documento})`
    : '';

  const nombreDestino = typeof remesa.sucursal_destino === 'string'
    ? remesa.sucursal_destino
    : remesa.sucursal_destino?.nombre || remesa.destino_nombre || '';

  const nombreBeneficiario = typeof remesa.beneficiario === 'string'
    ? remesa.beneficiario
    : remesa.beneficiario
    ? `${remesa.beneficiario.apellidos || ''} ${remesa.beneficiario.nombres || ''}`.trim()
    : '';
  const docBeneficiario = typeof remesa.beneficiario === 'object' && remesa.beneficiario?.numero_documento
    ? ` (${remesa.beneficiario.numero_documento})`
    : '';

  return (
    <Page size={[226.77, 'auto']} style={ticketStyles.page}>
      <TicketHeader
        config={config}
        titulo="TICKET CONTROL INTERNO RECEPCIÓN"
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
          {nombreRemitente}{docRemitente}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Destino</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {nombreDestino}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Otros</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {remesa.numero_cuenta || remesa.numero_billetera || '-'}
        </Text>
      </View>
      <View style={ticketStyles.rowDatos}>
        <Text style={ticketStyles.labelDatos}>Benefi.</Text>
        <Text style={ticketStyles.colonDatos}>:</Text>
        <Text style={ticketStyles.valorDatos}>
          {nombreBeneficiario}{docBeneficiario}
        </Text>
      </View>

      {/* SECCION IMPORTES */}
      <View style={ticketStyles.section5_Importes}>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporte}>Importe:</Text>
          <Text style={ticketStyles.valorImporte}>{simbolo} {monto.toFixed(2)}</Text>
        </View>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporte}>Cargo:</Text>
          <Text style={ticketStyles.valorImporte}>{simbolo} {comision.toFixed(2)}</Text>
        </View>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporte}>Otros:</Text>
          <Text style={ticketStyles.valorImporte}>{simbolo} {otros.toFixed(2)}</Text>
        </View>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporteTotal}>Total:</Text>
          <Text style={ticketStyles.valorImporteTotal}>{simbolo} {total.toFixed(2)}</Text>
        </View>
      </View>

      {/* TOTALES EN LETRAS */}
      <View style={ticketStyles.section6_TotalesLetras}>
        <Text style={ticketStyles.letrasSon}>
          Son: {numeroALetras(total, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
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
 * Documento PDF para Ticket Control Interno Recepción (Operador).
 */
const ControlInternoRecepcion_TicketPDF = ({ config, remesa, asPage = false }) => {
  if (!remesa) return null;
  if (asPage) {
    return <ControlInternoRecepcion_TicketPage config={config} remesa={remesa} />;
  }
  return (
    <Document>
      <ControlInternoRecepcion_TicketPage config={config} remesa={remesa} />
    </Document>
  );
};

export default ControlInternoRecepcion_TicketPDF;
