import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';

/**
 * Componente de Página individual para Ticket Control Interno de Fracción (Operador).
 * Incluye recuadro de conformidad con firma y huella digital del beneficiario.
 */
export const ControlInternoFraccion_TicketPage = ({ config, remesa, idFraccion }) => {
  if (!remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  let fraccionActual = null;
  let saldoRestante = 0;
  let montoPago = Number(remesa.monto) || 0;

  if (remesa.fracciones && remesa.fracciones.length > 0) {
    if (idFraccion) {
      fraccionActual = remesa.fracciones.find(f => String(f.id_fraccion) === String(idFraccion));
    }
    if (!fraccionActual) {
      fraccionActual = remesa.fracciones[0];
    }

    if (fraccionActual) {
      montoPago = Number(fraccionActual.monto) || 0;
      saldoRestante = remesa.fracciones
        .filter(f => f.estado === 'PENDIENTE' && String(f.id_fraccion) !== String(fraccionActual.id_fraccion))
        .reduce((acc, f) => acc + (Number(f.monto) || 0), 0);
    }
  }

  const fechaFormat = remesa.created_at
    ? format(new Date(remesa.created_at), 'yyyy-MM-dd HH:mm:ss')
    : '';

  return (
    <Page size={[226.77, 'auto']} style={ticketStyles.page}>
      <TicketHeader
        config={config}
        titulo="TICKET CONTROL INTERNO ENTREGA"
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

      {/* SECCION IMPORTES FRACCION */}
      <View style={ticketStyles.section5_Importes}>
        {fraccionActual && (
          <View style={ticketStyles.rowImporte}>
            <Text style={ticketStyles.labelImporte}>Fracción:</Text>
            <Text style={ticketStyles.valorImporte}>
              Parte {fraccionActual.numero_parte} de {remesa.fracciones?.length || 1}
            </Text>
          </View>
        )}
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporteTotal}>Pago Actual:</Text>
          <Text style={ticketStyles.valorImporteTotal}>{simbolo} {montoPago.toFixed(2)}</Text>
        </View>
        <View style={ticketStyles.rowImporte}>
          <Text style={ticketStyles.labelImporte}>Saldo Restante:</Text>
          <Text style={ticketStyles.valorImporte}>{simbolo} {saldoRestante.toFixed(2)}</Text>
        </View>
      </View>

      {/* TOTALES EN LETRAS */}
      <View style={ticketStyles.section6_TotalesLetras}>
        <Text style={ticketStyles.letrasSon}>
          Son: {numeroALetras(montoPago, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
        </Text>
        
        <TicketFooter
          config={config}
          usuario={remesa.usuario}
          fecha={fechaFormat}
        />
      </View>

      {/* CONFORMIDAD: FIRMA Y HUELLA DEL BENEFICIARIO */}
      {config?.visibilidad_secciones?.mostrar_firma_huella !== false && (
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
};

/**
 * Documento PDF para Ticket Control Interno de Fracción (Operador).
 */
const ControlInternoFraccion_TicketPDF = ({ config, remesa, idFraccion, asPage = false }) => {
  if (!remesa) return null;
  if (asPage) {
    return <ControlInternoFraccion_TicketPage config={config} remesa={remesa} idFraccion={idFraccion} />;
  }
  return (
    <Document>
      <ControlInternoFraccion_TicketPage config={config} remesa={remesa} idFraccion={idFraccion} />
    </Document>
  );
};

export default ControlInternoFraccion_TicketPDF;
