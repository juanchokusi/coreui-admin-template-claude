import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://tu-proyecto.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'tu-anon-key-de-supabase'

if (
  supabaseUrl.includes('tu-proyecto') || 
  supabaseAnonKey.includes('tu-anon-key-de-supabase') || 
  !import.meta.env.VITE_SUPABASE_URL || 
  !import.meta.env.VITE_SUPABASE_ANON_KEY
) {
  console.warn(
    'Supabase: Las credenciales de Supabase no están configuradas en el archivo .env o tienen valores de marcador de posición.'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
