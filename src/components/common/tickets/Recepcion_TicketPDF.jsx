import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';

const Recepcion_TicketPDF = ({ config, remesa }) => {
  if (!config || !remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  const monto = Number(remesa.monto) || 0;
  const comision = Number(remesa.comision) || 0;
  const otros = Number(remesa.otros) || 0;
  const total = monto + comision + otros;

  const fechaFormat = remesa.created_at
    ? format(new Date(remesa.created_at), 'yyyy-MM-dd HH:mm:ss')
    : '';

  const titulo = remesa.tipo_comprobante_nombre || 'TICKET RECEPCIÓN';

  return (
    <Document>
      <Page size={[226.77, 'auto']} style={ticketStyles.page}>
        <TicketHeader
          config={config}
          titulo={titulo}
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
            {remesa.remitente?.numero_documento ? ` (${remesa.remitente.numero_documento})` : ''}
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
            {remesa.beneficiario ? `${remesa.beneficiario.apellidos || ''} ${remesa.beneficiario.nombres || ''}`.trim() : ''}
            {remesa.beneficiario?.numero_documento ? ` (${remesa.beneficiario.numero_documento})` : ''}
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
    </Document>
  );
};

export default Recepcion_TicketPDF;
