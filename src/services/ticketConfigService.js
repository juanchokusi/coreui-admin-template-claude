import { supabase } from './supabase';

// Obtener los tipos de comprobantes activos
export const getTiposComprobante = async () => {
  try {
    const { data, error } = await supabase.rpc('sp_obtener_tipos_comprobante');
    if (error) throw error;
    return data?.datos || [];
  } catch (error) {
    console.error('Error fetching tipos comprobante:', error);
    throw error;
  }
};

// Obtener la configuración actual del ticket mediante procedimiento almacenado
export const getTicketConfig = async (token, idEmpresa, idSucursal = null, idTipoComprobante) => {
  try {
    const { data, error } = await supabase.rpc('sp_obtener_configuracion_ticket', {
      p_token: token,
      p_id_empresa: Number(idEmpresa),
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_tipo_comprobante: Number(idTipoComprobante)
    });

    if (error) throw error;
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'Error al obtener la configuración del ticket.');
    }

    return {
      globalData: data?.globalData || {},
      branchData: data?.branchData || {}
    };
  } catch (error) {
    console.error('Error fetching ticket config:', error);
    throw error;
  }
};

// Actualizar la configuración del ticket usando RPC
export const updateTicketConfig = async (token, idEmpresa, idSucursal = null, idTipoComprobante, configData) => {
  try {
    const { data, error } = await supabase.rpc('sp_guardar_configuracion_ticket', {
      p_token: token,
      p_id_empresa: Number(idEmpresa),
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_tipo_comprobante: Number(idTipoComprobante),
      p_logo_1_url: configData.logo_1_url || null,
      p_empresa_nombre: configData.empresa_nombre,
      p_empresa_mensaje: configData.empresa_mensaje,
      p_agencia_info: configData.agencia_info,
      p_msj_sec_7: configData.msj_sec_7,
      p_msj_sec_8: configData.msj_sec_8
    });

    if (error) throw error;
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'Error al guardar configuración');
    }
    return true;
  } catch (error) {
    console.error('Error updating ticket config:', error);
    throw error;
  }
};

// Subir logo al bucket Storage
export const uploadTicketLogo = async (file, fileName) => {
  try {
    const fileExt = file.name.split('.').pop();
    const filePath = `${fileName}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('logos_ticket')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    // Obtener la URL pública
    const { data } = supabase.storage
      .from('logos_ticket')
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Error uploading logo:', error);
    throw error;
  }
};
