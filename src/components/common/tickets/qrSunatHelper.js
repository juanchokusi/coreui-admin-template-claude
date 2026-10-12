import QRCode from 'qrcode';

/**
 * Genera un Data URL base64 para un string dado.
 * Si falla, retorna null.
 */
export const generarQrBase64 = async (texto) => {
  if (!texto) return null;
  try {
    return await QRCode.toDataURL(texto, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 120,
    });
  } catch (err) {
    console.error('Error al generar código QR:', err);
    return null;
  }
};

/**
 * Construye el string normativo que exige SUNAT para el código QR de un comprobante electrónico:
 * RUC_EMISOR|TIPO_CPE|SERIE|CORRELATIVO|IGV|TOTAL|FECHA|TIPO_DOC_CLIENTE|NUM_DOC_CLIENTE|HASH
 */
export const construirTextoQrSunat = ({
  rucEmisor = '20000000001',
  tipoCpe = '03', // 03: Boleta, 01: Factura, 07: Nota Credito
  serie = 'B001',
  correlativo = '00000001',
  igv = '0.00',
  total = '0.00',
  fecha = '',
  tipoDocCliente = '1', // 1: DNI, 6: RUC, 4: CE, 7: Pasaporte, 0: Doc Trib No Dom
  numDocCliente = '00000000',
  hash = '',
}) => {
  return [
    rucEmisor,
    tipoCpe,
    serie,
    correlativo,
    Number(igv).toFixed(2),
    Number(total).toFixed(2),
    fecha,
    tipoDocCliente,
    numDocCliente,
    hash || 'HASH-PENDIENTE',
  ].join('|');
};
