const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dplrcyictawagreaubjq.supabase.co';
const supabaseAnonKey = 'sb_publishable_hD03cT4SeWAthPUOA-m4pg_RLMeI8Vb';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const token = '30000000-0000-0000-0000-000000000001'; // Let's use the first seed admin UUID as token

async function run() {
  const { data, error } = await supabase.rpc('fn_listar_empleados_por_token', {
    p_token: token
  });
  console.log('Employees:', data);
  console.log('Error:', error);
}

run();
