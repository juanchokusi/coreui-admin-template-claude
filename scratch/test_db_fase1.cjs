const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../.env');
const envContent = fs.readFileSync(envPath, 'utf-8');

let supabaseUrl = '';
let supabaseAnonKey = '';

envContent.split('\n').forEach(line => {
  if (line.startsWith('VITE_SUPABASE_URL=')) {
    supabaseUrl = line.replace('VITE_SUPABASE_URL=', '').trim();
  }
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) {
    supabaseAnonKey = line.replace('VITE_SUPABASE_ANON_KEY=', '').trim();
  }
});

console.log('Connecting to Supabase at:', supabaseUrl);
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function test() {
  try {
    const { data: empresas, error: errEmp } = await supabase.rpc('fn_empresas_login');
    console.log('fn_empresas_login result:');
    if (errEmp) {
      console.log('  RPC Error (esperado antes de correr el SQL en Supabase):', errEmp.message);
    } else {
      console.log('  Success! Empresas:', empresas);
    }
  } catch (err) {
    console.error('Catch error:', err.message);
  }
}

test();
