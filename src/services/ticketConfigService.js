import { supabase } from './supabase';

// Obtener la configuración actual del ticket usando RPC
export const getTicketConfig = async (token, idSucursal = null) => {
  try {
    const { data, error } = await supabase.rpc('sp_obtener_ticket_config', {
      p_token: token,
      p_id_sucursal: idSucursal
    });

    if (error) throw error;
    
    // Data contiene: { globalData: {...}, branchData: {...}, result: {...} }
    return data;
  } catch (error) {
    console.error('Error fetching ticket config:', error);
    throw error;
  }
};

// Actualizar la configuración del ticket usando RPC
export const updateTicketConfig = async (token, configData, idSucursal = null) => {
  try {
    const { error } = await supabase.rpc('sp_guardar_ticket_config', {
      p_token: token,
      p_id_sucursal: idSucursal,
      p_logo_1_url: configData.logo_1_url || null,
      p_empresa_nombre: configData.empresa_nombre,
      p_empresa_mensaje: configData.empresa_mensaje,
      p_agencia_info: configData.agencia_info,
      p_msj_sec_7: configData.msj_sec_7,
      p_msj_sec_8: configData.msj_sec_8
    });

    if (error) throw error;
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
