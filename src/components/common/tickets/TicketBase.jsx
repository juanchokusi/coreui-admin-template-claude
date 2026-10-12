import React from 'react';
import { View, Text, Image } from '@react-pdf/renderer';
import { ticketStyles } from './styles/ticketStyles';

export const TicketHeader = ({ config, titulo, serieCorrelativo, rucEmpresa }) => {
  return (
    <>
      {/* SECCION 1: Logo */}
      {config?.logo_1_url && (
        <View style={ticketStyles.section1_Logos}>
          <Image src={config.logo_1_url} style={ticketStyles.logo} />
        </View>
      )}

      {/* SECCION 2: Nombre de Empresa, RUC y Mensaje */}
      <View style={ticketStyles.section2_Empresa}>
        {config?.empresa_nombre && (
          <Text style={ticketStyles.empresaNombre}>{config.empresa_nombre}</Text>
        )}
        {rucEmpresa && (
          <Text style={ticketStyles.empresaRuc}>RUC: {rucEmpresa}</Text>
        )}
        {config?.empresa_mensaje && (
          <Text style={ticketStyles.empresaMensaje}>{config.empresa_mensaje}</Text>
        )}
      </View>

      {/* SECCION 3: Info de Agencia */}
      <View style={ticketStyles.section3_Agencia_Box}>
        <Text>AGENCIA MULTIBANCARIA</Text>
      </View>
      {config?.agencia_info && (
        <View style={ticketStyles.section3_Agencia_Text}>
          <Text>{config.agencia_info}</Text>
        </View>
      )}

      {/* SECCION 4: Título del Comprobante */}
      {titulo && (
        <View style={ticketStyles.reciboBox}>
          <Text>{titulo.toUpperCase()}</Text>
        </View>
      )}
      {serieCorrelativo && (
        <Text style={ticketStyles.correlativoFiscalText}>{serieCorrelativo}</Text>
      )}
    </>
  );
};

export const TicketFooter = ({ config, usuario, fecha }) => {
  return (
    <>
      <View style={ticketStyles.rowAuditoria}>
        <Text style={ticketStyles.labelAuditoria}>Ud. fue atendido por:</Text>
        <Text style={ticketStyles.valorAuditoria}>
          {usuario?.nombres ? `${usuario.nombres} ${usuario.apellidos || ''}`.trim() : 'SISTEMA'}
        </Text>
      </View>
      <View style={ticketStyles.rowAuditoria}>
        <Text style={ticketStyles.labelAuditoria}>Fecha de emisión:</Text>
        <Text style={ticketStyles.valorAuditoria}>{fecha || ''}</Text>
      </View>

      {/* SECCION 7 y 8: Mensajes finales */}
      {(config?.msj_sec_7 || config?.msj_sec_8) && (
        <Text style={ticketStyles.separadorLines}>=======================================</Text>
      )}

      {config?.msj_sec_7 && (
        <View style={ticketStyles.section7_Mensaje}>
          <Text>{config.msj_sec_7}</Text>
        </View>
      )}
      {config?.msj_sec_8 && (
        <View style={ticketStyles.section8_Mensaje}>
          <Text>{config.msj_sec_8}</Text>
        </View>
      )}
    </>
  );
};
