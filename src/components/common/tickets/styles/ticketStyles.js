import { StyleSheet } from '@react-pdf/renderer';

export const ticketStyles = StyleSheet.create({
  page: {
    padding: 10,
    fontFamily: 'Helvetica',
    fontSize: 9,
    width: '100%',
  },
  section1_Logos: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  logo: {
    maxHeight: 120,
    maxWidth: '100%',
    objectFit: 'contain',
  },
  section2_Empresa: {
    textAlign: 'center',
    marginBottom: 2,
  },
  empresaNombre: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  empresaRuc: {
    fontSize: 9,
    fontWeight: 'bold',
    marginTop: 1,
    marginBottom: 1,
  },
  empresaMensaje: {
    fontSize: 8,
    fontWeight: 'normal',
    color: '#333',
  },
  section3_Agencia_Box: {
    backgroundColor: '#000',
    color: '#FFF',
    textAlign: 'center',
    paddingVertical: 2,
    fontWeight: 'bold',
    marginBottom: 2,
    fontSize: 9,
  },
  section3_Agencia_Text: {
    textAlign: 'center',
    marginBottom: 4,
    fontSize: 8,
  },
  reciboBox: {
    borderWidth: 1,
    borderColor: '#000',
    textAlign: 'center',
    paddingVertical: 2,
    marginBottom: 2,
    fontWeight: 'bold',
    fontSize: 10,
  },
  correlativoFiscalText: {
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 10,
    marginBottom: 4,
  },
  recepcionText: {
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 5,
  },
  subtituloSeccion: {
    fontSize: 8,
    fontWeight: 'bold',
    backgroundColor: '#eee',
    padding: 2,
    marginTop: 4,
    marginBottom: 3,
  },
  rowDatos: {
    flexDirection: 'row',
    marginBottom: 1,
  },
  labelDatos: {
    width: 50,
    fontSize: 8.5,
  },
  colonDatos: {
    width: 8,
    fontSize: 8.5,
  },
  valorDatos: {
    flex: 1,
    fontSize: 8.5,
  },
  section5_Importes: {
    borderTopWidth: 1,
    borderTopColor: '#000',
    borderTopStyle: 'solid',
    paddingTop: 4,
    marginTop: 4,
    marginBottom: 4,
  },
  rowImporte: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 1,
  },
  labelImporte: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  valorImporte: {
    flex: 1,
    textAlign: 'right',
    fontSize: 10,
    fontWeight: 'bold',
  },
  labelImporteTotal: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  valorImporteTotal: {
    flex: 1,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: 'bold',
  },
  section6_TotalesLetras: {
    borderTopWidth: 1,
    borderTopColor: '#000',
    borderTopStyle: 'solid',
    paddingTop: 3,
    marginTop: 2,
    marginBottom: 4,
    fontSize: 8,
  },
  letrasSon: {
    fontStyle: 'italic',
    marginBottom: 4,
    fontSize: 8,
  },
  rowAuditoria: {
    flexDirection: 'row',
    marginBottom: 1,
  },
  labelAuditoria: {
    width: 85,
    fontSize: 8,
  },
  valorAuditoria: {
    flex: 1,
    fontSize: 8,
  },
  separadorLines: {
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 2,
    fontSize: 8,
  },
  section7_Mensaje: {
    textAlign: 'center',
    marginBottom: 4,
    fontSize: 8,
  },
  section8_Mensaje: {
    textAlign: 'center',
    fontSize: 8,
  },
  // Bloque de Firma y Huella para comprobante de entrega
  seccionFirma: {
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineaFirma: {
    borderTopWidth: 1,
    borderTopColor: '#000',
    width: 140,
    marginBottom: 3,
  },
  textoFirma: {
    fontSize: 8,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  contenedorFirmaHuella: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 15,
    paddingHorizontal: 5,
  },
  cajaFirma: {
    alignItems: 'center',
    width: 120,
  },
  recuadroHuella: {
    width: 45,
    height: 55,
    borderWidth: 1,
    borderColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoHuella: {
    fontSize: 7,
    textAlign: 'center',
    color: '#444',
  },
  // Bloque Fiscal SUNAT (QR, Hash, Leyendas)
  seccionFiscalSunat: {
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#000',
    borderTopStyle: 'dashed',
    paddingTop: 5,
    alignItems: 'center',
  },
  qrContainer: {
    width: 80,
    height: 80,
    marginBottom: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrImage: {
    width: 80,
    height: 80,
  },
  qrPlaceholder: {
    width: 75,
    height: 75,
    borderWidth: 1,
    borderColor: '#666',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  hashText: {
    fontSize: 7,
    textAlign: 'center',
    marginBottom: 2,
  },
  leyendaSunat: {
    fontSize: 6.5,
    textAlign: 'center',
    color: '#333',
  },
  // Tabla de items para Boleta / Factura
  tablaHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#000',
    paddingBottom: 2,
    marginBottom: 2,
    marginTop: 4,
  },
  tablaColCant: {
    width: 25,
    fontSize: 8,
    fontWeight: 'bold',
  },
  tablaColDesc: {
    flex: 1,
    fontSize: 8,
    fontWeight: 'bold',
  },
  tablaColTotal: {
    width: 50,
    textAlign: 'right',
    fontSize: 8,
    fontWeight: 'bold',
  },
  tablaFila: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  tablaFilaCant: {
    width: 25,
    fontSize: 8,
  },
  tablaFilaDesc: {
    flex: 1,
    fontSize: 8,
  },
  tablaFilaTotal: {
    width: 50,
    textAlign: 'right',
    fontSize: 8,
  }
});
