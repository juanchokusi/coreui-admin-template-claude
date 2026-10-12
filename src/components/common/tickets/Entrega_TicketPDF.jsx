import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';

const Entrega_TicketPDF = ({ config, remesa, modo = 'ambos' }) => {
  if (!config || !remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  const montoEntregado = Number(remesa.monto) || 0;

  const fechaFormat = remesa.created_at
    ? format(new Date(remesa.created_at), 'yyyy-MM-dd HH:mm:ss')
    : '';

  const renderPaginaTicket = (titulo, conFirmaHuella) => (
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

      {/* SECCION IMPORTES (En entrega no se muestra comisión) */}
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

      {/* CONFORMIDAD: FIRMA Y HUELLA DEL BENEFICIARIO */}
      {conFirmaHuella && (
        <View style={ticketStyles.contenedorFirmaHuella}>
          <View style={ticketStyles.cajaFirma}>
            <View style={ticketStyles.lineaFirma} />
            <Text style={ticketStyles.textoFirma}>Firma del Beneficiario</Text>
            <Text style={ticketStyles.textoFirma}>
              DNI: {remesa.beneficiario?.numero_documento || '_______________'}
            </Text>
          </View>
          <View style={ticketStyles.recuadroHuella}>
            <Text style={ticketStyles.textoHuella}>HUELLA</Text>
          </View>
        </View>
      )}
    </Page>
  );

  if (modo === 'cliente') {
    return (
      <Document>
        {renderPaginaTicket('TICKET DE ENTREGA', false)}
      </Document>
    );
  }

  if (modo === 'control_interno') {
    return (
      <Document>
        {renderPaginaTicket('TICKET CONTROL INTERNO ENTREGA', true)}
      </Document>
    );
  }

  return (
    <Document>
      {/* 1. Ticket de Entrega para el cliente (Sin firma ni huella) */}
      {renderPaginaTicket('TICKET DE ENTREGA', false)}

      {/* 2. Ticket Control Interno Entrega para el operador (Con firma y huella) */}
      {renderPaginaTicket('TICKET CONTROL INTERNO ENTREGA', true)}
    </Document>
  );
};

export default Entrega_TicketPDF;
