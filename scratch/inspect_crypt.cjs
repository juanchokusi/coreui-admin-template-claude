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

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function inspectCrypt() {
  console.log('Testing sp_login_empleado with an existing employee...');
  // Let's first query an employee to see what's in the DB
  const { data: emps, error: empErr } = await supabase.from('empleados').select('id_empleado, id_empresa, codigo_empleado, numero_documento, rol, activo, password_hash').limit(5);
  if (empErr) {
    console.error('Error querying empleados:', empErr);
  } else {
    console.log('Found empleados:', emps);
    if (emps && emps.length > 0) {
      const emp = emps[0];
      console.log('Testing login with employee:', emp.codigo_empleado, 'empresa:', emp.id_empresa);
      const { data, error } = await supabase.rpc('sp_login_empleado', {
        p_id_empresa: emp.id_empresa,
        p_identificador: emp.codigo_empleado,
        p_metodo: 'CODIGO',
        p_ip: '127.0.0.1',
        p_pc: 'Node Inspector',
        p_password: 'testpassword'
      });
      console.log('Result:', { data, error });
    }
  }
}

inspectCrypt();
