import React from 'react';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { format } from 'date-fns';
import { numeroALetras } from '../../utils/numeroALetras';

const styles = StyleSheet.create({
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
  empresaMensaje: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  section3_Agencia_Box: {
    backgroundColor: '#000',
    color: '#FFF',
    textAlign: 'center',
    paddingVertical: 2,
    fontWeight: 'bold',
    marginBottom: 2,
    fontSize: 10,
  },
  section3_Agencia_Text: {
    textAlign: 'center',
    marginBottom: 4,
    fontSize: 9,
    fontWeight: 'bold',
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
  recepcionText: {
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 5,
  },
  rowDatos: {
    flexDirection: 'row',
    marginBottom: 1,
  },
  labelDatos: {
    width: 45,
  },
  colonDatos: {
    width: 10,
  },
  valorDatos: {
    flex: 1,
  },
  section5_Importes: {
    borderTopWidth: 1,
    borderTopColor: '#000',
    borderTopStyle: 'solid',
    paddingTop: 5,
    marginTop: 5,
    marginBottom: 5,
  },
  rowImporte: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 1,
  },
  labelImporte: {
    width: 60,
    fontSize: 12,
    fontWeight: 'bold',
  },
  simboloImporte: {
    width: 25,
    fontSize: 12,
    fontWeight: 'bold',
  },
  valorImporte: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: 'bold',
  },
  section6_TotalesLetras: {
    borderTopWidth: 1,
    borderTopColor: '#000',
    borderTopStyle: 'solid',
    paddingTop: 3,
    marginTop: 2,
    marginBottom: 5,
    fontSize: 8,
  },
  letrasSon: {
    fontStyle: 'italic',
    marginBottom: 4,
  },
  rowAuditoria: {
    flexDirection: 'row',
    marginBottom: 1,
  },
  labelAuditoria: {
    width: 85,
  },
  separadorLines: {
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 2,
    fontSize: 9,
  },
  section7_Mensaje: {
    textAlign: 'center',
    marginBottom: 8,
    fontSize: 9,
  },
  section8_Mensaje: {
    textAlign: 'center',
    fontSize: 9,
  }
});

const TicketPDF = ({ config, remesa, idFraccion }) => {
  if (!config || !remesa) return null;

  const moneda = remesa.moneda || 'PEN';
  const simbolo = moneda === 'PEN' ? 'S/.' : '$';

  const monto = Number(remesa.monto) || 0;
  const comision = Number(remesa.comision) || 0;
  let total = monto + comision;

  let fraccionActual = null;
  let saldoRestante = 0;

  if (idFraccion && remesa.fracciones) {
    fraccionActual = remesa.fracciones.find(f => String(f.id_fraccion) === String(idFraccion));
    if (fraccionActual) {
       total = Number(fraccionActual.monto);
       saldoRestante = remesa.fracciones
         .filter(f => f.estado === 'PENDIENTE' && String(f.id_fraccion) !== String(idFraccion))
         .reduce((acc, f) => acc + Number(f.monto), 0);
    }
  }

  return (
    <Document>
      <Page size={[226.77, 'auto']} style={styles.page}>
        
        {/* SECCION 1: Logo */}
        <View style={styles.section1_Logos}>
          {config.logo_1_url && <Image src={config.logo_1_url} style={styles.logo} />}
        </View>

        {/* SECCION 2: Nombre de Empresa y Mensaje */}
        <View style={styles.section2_Empresa}>
          {config.empresa_nombre && <Text style={styles.empresaNombre}>{config.empresa_nombre}</Text>}
          {config.empresa_mensaje && <Text style={styles.empresaMensaje}>{config.empresa_mensaje}</Text>}
        </View>

        {/* SECCION 3: Info de Agencia */}
        <View style={styles.section3_Agencia_Box}>
          <Text>AGENCIA MULTIBANCARIA</Text>
        </View>
        <View style={styles.section3_Agencia_Text}>
          <Text>{config.agencia_info}</Text>
        </View>

        {/* SECCION 4: Datos de la Remesa */}
        <View style={styles.reciboBox}>
          <Text>{remesa.tipo_comprobante_nombre ? remesa.tipo_comprobante_nombre.toUpperCase() : 'RECIBO CONTROL INTERNO'}</Text>
        </View>
        {!remesa.tipo_comprobante_nombre && <Text style={styles.recepcionText}>R E C E P C I O N</Text>}

        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Numero</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>{remesa.codigo_remesa}</Text>
        </View>
        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Fecha</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>
            {remesa.created_at ? format(new Date(remesa.created_at), 'yyyy-MM-dd HH:mm:ss') : ''}
          </Text>
        </View>
        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Remite</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>
            {remesa.remitente ? `${remesa.remitente.apellidos} ${remesa.remitente.nombres}` : ''}
          </Text>
        </View>
        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Destino</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>
            {remesa.sucursal_destino ? remesa.sucursal_destino.nombre : ''}
          </Text>
        </View>
        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Otros</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>{remesa.numero_cuenta || remesa.numero_billetera || ''}</Text>
        </View>
        <View style={styles.rowDatos}>
          <Text style={styles.labelDatos}>Benefi.</Text>
          <Text style={styles.colonDatos}>:</Text>
          <Text style={styles.valorDatos}>
            {remesa.beneficiario ? `${remesa.beneficiario.apellidos} ${remesa.beneficiario.nombres}` : ''}
          </Text>
        </View>

        {/* SECCION 5: Importes */}
        <View style={styles.section5_Importes}>
          {idFraccion && fraccionActual ? (
            <>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Fracción:</Text>
                <Text style={styles.simboloImporte}></Text>
                <Text style={styles.valorImporte}>{fraccionActual.numero_parte} de {remesa.fracciones.length}</Text>
              </View>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Pago Actual:</Text>
                <Text style={styles.simboloImporte}>{simbolo}</Text>
                <Text style={styles.valorImporte}>{Number(fraccionActual.monto).toFixed(2)}</Text>
              </View>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Saldo Rest.:</Text>
                <Text style={styles.simboloImporte}>{simbolo}</Text>
                <Text style={styles.valorImporte}>{saldoRestante.toFixed(2)}</Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Importe:</Text>
                <Text style={styles.simboloImporte}>{simbolo}</Text>
                <Text style={styles.valorImporte}>{monto.toFixed(2)}</Text>
              </View>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Cargo:</Text>
                <Text style={styles.simboloImporte}></Text>
                <Text style={styles.valorImporte}>{comision.toFixed(2)}</Text>
              </View>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Otros:</Text>
                <Text style={styles.simboloImporte}></Text>
                <Text style={styles.valorImporte}>0.00</Text>
              </View>
              <View style={styles.rowImporte}>
                <Text style={styles.labelImporte}>Total:</Text>
                <Text style={styles.simboloImporte}>{simbolo}</Text>
                <Text style={styles.valorImporte}>{total.toFixed(2)}</Text>
              </View>
            </>
          )}
        </View>

        {/* SECCION 6: Totales en letras y auditoría */}
        <View style={styles.section6_TotalesLetras}>
          <Text style={styles.letrasSon}>
            Son: {numeroALetras(total, moneda === 'PEN' ? 'SOLES' : 'DOLARES')}
          </Text>
          
          <View style={styles.rowAuditoria}>
            <Text style={styles.labelAuditoria}>Ud. fue atendido por:</Text>
            <Text>{remesa.usuario ? `${remesa.usuario.nombres}` : 'SISTEMA'}</Text>
          </View>
          <View style={styles.rowAuditoria}>
            <Text style={styles.labelAuditoria}>Fecha:</Text>
            <Text>{format(new Date(), 'dd/MM/yy HH:mm:ss')}</Text>
          </View>
          <View style={styles.rowAuditoria}>
            <Text style={styles.labelAuditoria}>Registrado:</Text>
            <Text>{remesa.usuario ? `${remesa.usuario.apellidos}` : 'SISTEMA'}</Text>
          </View>
        </View>

        {/* SECCION 7 y 8: Mensajes finales */}
        <Text style={styles.separadorLines}>=======================================</Text>
        
        <View style={styles.section7_Mensaje}>
          <Text>{config.msj_sec_7}</Text>
        </View>
        <View style={styles.section8_Mensaje}>
          <Text>{config.msj_sec_8}</Text>
        </View>

      </Page>
    </Document>
  );
};

export default TicketPDF;
