import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://stolgrlhxpdicejcprtk.supabase.co'
const supabaseAnonKey = 'sb_publishable_wCw3VHAmPYRB7VlbOjBvOQ_RqtXe2sh'

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function getMenuOpciones() {
  const { data, error } = await supabase
    .from('menu_opciones')
    .select('*')

  if (error) {
    console.error('Error fetching data:', error)
  } else {
    console.log(JSON.stringify(data, null, 2))
  }
}

getMenuOpciones()
