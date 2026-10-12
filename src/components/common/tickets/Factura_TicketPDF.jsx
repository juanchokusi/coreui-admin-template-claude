import React, { useState, useEffect } from 'react';
import { Document, Page, Text, View, Image } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { ticketStyles } from './styles/ticketStyles';
import { TicketHeader, TicketFooter } from './TicketBase';
import { numeroALetras } from '../../../utils/numeroALetras';
import { generarQrBase64, construirTextoQrSunat } from './qrSunatHelper';

const Factura_TicketPDF = ({ config, remesa }) => {
  const [qrBase64, setQrBase64] = useState(null);

  if (!config || !remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  // Opción A: La Factura se emite por el servicio / comisión del giro
  const comisionTotal = Number(remesa.comision) || 0;
  // Desglose IGV 18% incluido: Base = Total / 1.18, IGV = Total - Base
  const baseGravada = comisionTotal > 0 ? Number((comisionTotal / 1.18).toFixed(2)) : 0;
  const igv = Number((comisionTotal - baseGravada).toFixed(2));

  const serie = remesa.serie || 'F001';
  const correlativo = remesa.correlativo || '00000001';
  const serieCorrelativo = `${serie}-${correlativo}`;

  const fechaObj = remesa.created_at ? new Date(remesa.created_at) : new Date();
  const fechaFormat = format(fechaObj, 'yyyy-MM-dd HH:mm:ss');
  const fechaSoloDia = format(fechaObj, 'yyyy-MM-dd');

  const rucEmpresa = remesa.empresa_ruc || config.empresa_ruc || '20600000001';
  const hashCpe = remesa.hash_cpe || '9Jk1mZq8La0Pn9B3x=';

  // Datos del receptor con RUC (Cliente empresa o remitente con RUC)
  const rucReceptor = remesa.cliente_ruc || remesa.remitente?.numero_documento || '20123456789';
  const razonSocialReceptor = remesa.cliente_razon_social || 
    (remesa.remitente ? `${remesa.remitente.apellidos || ''} ${remesa.remitente.nombres || ''}`.trim() : 'EMPRESA CLIENTE S.A.C.');
  const direccionReceptor = remesa.cliente_direccion || 'LIMA - PERÚ';

  useEffect(() => {
    let isMounted = true;
    const textoQr = construirTextoQrSunat({
      rucEmisor: rucEmpresa,
      tipoCpe: '01',
      serie,
      correlativo,
      igv,
      total: comisionTotal,
      fecha: fechaSoloDia,
      tipoDocCliente: '6', // 6 = RUC
      numDocCliente: rucReceptor,
      hash: hashCpe,
    });

    generarQrBase64(textoQr).then((qr) => {
      if (isMounted) setQrBase64(qr);
    });

    return () => {
      isMounted = false;
    };
  }, [rucEmpresa, serie, correlativo, comisionTotal, fechaSoloDia, rucReceptor, hashCpe]);

  return (
    <Document>
      <Page size={[226.77, 'auto']} style={ticketStyles.page}>
        <TicketHeader
          config={config}
          titulo="FACTURA ELECTRÓNICA"
          serieCorrelativo={serieCorrelativo}
          rucEmpresa={rucEmpresa}
        />

        {/* DATOS DEL ADQUIRIENTE (EMPRESA RECEPTORA) */}
        <View style={ticketStyles.subtituloSeccion}>
          <Text>DATOS DEL CLIENTE (ADQUIRIENTE)</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>R.U.C.</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{rucReceptor}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Razón Soc.</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{razonSocialReceptor}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Dirección</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{direccionReceptor}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Fecha</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{fechaFormat}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Operación</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{remesa.codigo_remesa || '-'}</Text>
        </View>

        {/* TABLA DE DETALLE / ITEMS */}
        <View style={ticketStyles.tablaHeader}>
          <Text style={ticketStyles.tablaColCant}>Cant</Text>
          <Text style={ticketStyles.tablaColDesc}>Descripción</Text>
          <Text style={ticketStyles.tablaColTotal}>Total</Text>
        </View>
        <View style={ticketStyles.tablaFila}>
          <Text style={ticketStyles.tablaFilaCant}>1.00</Text>
          <Text style={ticketStyles.tablaFilaDesc}>Servicio de giro y transferencia bancaria</Text>
          <Text style={ticketStyles.tablaFilaTotal}>{simbolo} {comisionTotal.toFixed(2)}</Text>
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
            <Text style={ticketStyles.valorImporteTotal}>{simbolo} {comisionTotal.toFixed(2)}</Text>
          </View>
        </View>

        {/* TOTALES EN LETRAS */}
        <View style={ticketStyles.section6_TotalesLetras}>
          <Text style={ticketStyles.letrasSon}>
            Son: {numeroALetras(comisionTotal, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
          </Text>
          
          <TicketFooter
            config={config}
            usuario={remesa.usuario}
            fecha={fechaFormat}
          />
        </View>

        {/* BLOQUE SUNAT (QR, HASH Y LEYENDAS) */}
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
            Representación impresa de la FACTURA ELECTRÓNICA. Consulte su comprobante con su clave SOL o portal web.
          </Text>
        </View>

      </Page>
    </Document>
  );
};

export default Factura_TicketPDF;
