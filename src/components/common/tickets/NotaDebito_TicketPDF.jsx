import React, { useState, useEffect } from 'react';
import { Document, Page, Text, View, Image } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';
import { generarQrBase64, construirTextoQrSunat } from './qrSunatHelper';

/**
 * Componente PDF para Nota de Débito Electrónica (CPE SUNAT Tipo 08).
 * Se emite por conceptos como aumento en el valor, cobro de comisión complementaria o penalidades.
 */
const NotaDebito_TicketPDF = ({ config, remesa }) => {
  const [qrBase64, setQrBase64] = useState(null);

  if (!config || !remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  // Monto a debitar / cargo complementario
  const montoDebito = Number(remesa.monto_debito ?? remesa.comision ?? remesa.monto ?? 0);
  const baseGravada = montoDebito > 0 ? Number((montoDebito / 1.18).toFixed(2)) : 0;
  const igv = Number((montoDebito - baseGravada).toFixed(2));

  const serie = remesa.serie || 'FD01';
  const correlativo = remesa.correlativo || '00000001';
  const serieCorrelativo = `${serie}-${correlativo}`;

  const fechaObj = remesa.created_at ? new Date(remesa.created_at) : new Date();
  const fechaFormat = format(fechaObj, 'yyyy-MM-dd HH:mm:ss');
  const fechaSoloDia = format(fechaObj, 'yyyy-MM-dd');

  const rucEmpresa = remesa.empresa_ruc || config.empresa_ruc || '20600000001';
  const hashCpe = remesa.hash_cpe || 'nd78YhK01wXz9LmQ=';

  const docModifica = remesa.comprobante_modifica || 'B001-00000120';
  const motivoDebito = remesa.motivo_debito || remesa.motivo || remesa.motivo_modificacion || 'AUMENTO EN EL VALOR DE LA OPERACIÓN';
  const descripcionItem = remesa.descripcion_item || remesa.descripcion_debito || remesa.observacion || 'Cobro complementario por servicio de giro';

  const docCliente = remesa.cliente_ruc || remesa.remitente?.numero_documento || '00000000';
  const tipoDocCliente = docCliente.length === 11 ? '6' : '1';
  const nombreCliente = remesa.remitente 
    ? `${remesa.remitente.apellidos || ''} ${remesa.remitente.nombres || ''}`.trim() 
    : (remesa.cliente_razon_social || 'CLIENTE');

  useEffect(() => {
    let isMounted = true;
    const textoQr = construirTextoQrSunat({
      rucEmisor: rucEmpresa,
      tipoCpe: '08', // 08: Nota de Débito
      serie,
      correlativo,
      igv,
      total: montoDebito,
      fecha: fechaSoloDia,
      tipoDocCliente,
      numDocCliente: docCliente,
      hash: hashCpe,
    });

    generarQrBase64(textoQr).then((qr) => {
      if (isMounted) setQrBase64(qr);
    });

    return () => {
      isMounted = false;
    };
  }, [rucEmpresa, serie, correlativo, montoDebito, fechaSoloDia, hashCpe, tipoDocCliente, docCliente]);

  return (
    <Document>
      <Page size={[226.77, 'auto']} style={ticketStyles.page}>
        <TicketHeader
          config={config}
          titulo="NOTA DE DÉBITO ELECTRÓNICA"
          serieCorrelativo={serieCorrelativo}
          rucEmpresa={rucEmpresa}
        />

        {/* DOCUMENTO QUE MODIFICA Y MOTIVO */}
        <View style={ticketStyles.subtituloSeccion}>
          <Text>DOCUMENTO DE REFERENCIA</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Modifica</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{docModifica}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Motivo</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{motivoDebito}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Cliente</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{nombreCliente}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>DNI/RUC</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{docCliente}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Fecha</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{fechaFormat}</Text>
        </View>

        {/* TABLA DE DETALLE / ITEMS */}
        <View style={ticketStyles.tablaHeader}>
          <Text style={ticketStyles.tablaColCant}>Cant</Text>
          <Text style={ticketStyles.tablaColDesc}>Descripción</Text>
          <Text style={ticketStyles.tablaColTotal}>Total</Text>
        </View>
        <View style={ticketStyles.tablaFila}>
          <Text style={ticketStyles.tablaFilaCant}>1.00</Text>
          <Text style={ticketStyles.tablaFilaDesc}>{descripcionItem}</Text>
          <Text style={ticketStyles.tablaFilaTotal}>{simbolo} {montoDebito.toFixed(2)}</Text>
        </View>

        {/* DESGLOSE TRIBUTARIO */}
        <View style={ticketStyles.section5_Importes}>
          <View style={ticketStyles.rowImporte}>
            <Text style={ticketStyles.labelImporte}>Op. Gravada:</Text>
            <Text style={ticketStyles.valorImporte}>{simbolo} {baseGravada.toFixed(2)}</Text>
          </View>
          <View style={ticketStyles.rowImporte}>
            <Text style={ticketStyles.labelImporte}>I.G.V. (18%):</Text>
            <Text style={ticketStyles.valorImporte}>{simbolo} {igv.toFixed(2)}</Text>
          </View>
          <View style={ticketStyles.rowImporte}>
            <Text style={ticketStyles.labelImporteTotal}>Importe Total:</Text>
            <Text style={ticketStyles.valorImporteTotal}>{simbolo} {montoDebito.toFixed(2)}</Text>
          </View>
        </View>

        {/* TOTALES EN LETRAS */}
        <View style={ticketStyles.section6_TotalesLetras}>
          <Text style={ticketStyles.letrasSon}>
            Son: {numeroALetras(montoDebito, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
          </Text>
          
          <TicketFooter
            config={config}
            usuario={remesa.usuario}
            fecha={fechaFormat}
          />
        </View>

        {/* BLOQUE SUNAT */}
        <View style={ticketStyles.seccionFiscalSunat}>
          <View style={ticketStyles.qrContainer}>
            {qrBase64 ? (
              <Image src={qrBase64} style={ticketStyles.qrImage} />
            ) : (
              <View style={ticketStyles.qrPlaceholder}>
                <Text style={ticketStyles.textoHuella}>CÓDIGO QR SUNAT</Text>
              </View>
            )}
          </View>
          <Text style={ticketStyles.hashText}>Hash CPE: {hashCpe}</Text>
          <Text style={ticketStyles.leyendaSunat}>
            Representación impresa de la NOTA DE DÉBITO ELECTRÓNICA. Consulte su comprobante con su clave SOL o portal web.
          </Text>
        </View>

      </Page>
    </Document>
  );
};

export default NotaDebito_TicketPDF;
