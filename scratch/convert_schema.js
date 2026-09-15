const fs = require('fs');

let content = fs.readFileSync('src/database/schema_RH.sql', 'utf8');

// 1. Primary keys
content = content.replace(/uuid\s+primary\s+key\s+default\s+gen_random_uuid\(\)/gi, 'bigserial primary key');

// 2. Specific ID columns from uuid to bigint
content = content.replace(/uuid\s+not\s+null\s+references/gi, 'bigint not null references');
content = content.replace(/uuid\s+references/gi, 'bigint references');

// id_, created_by, etc.
content = content.replace(/(id_\w+)\s+uuid/gi, '$1 bigint');
content = content.replace(/(created_by)\s+uuid/gi, '$1 bigint');
content = content.replace(/(updated_by)\s+uuid/gi, '$1 bigint');
content = content.replace(/(aprobado_por)\s+uuid/gi, '$1 bigint');
content = content.replace(/(sucursal_actual_id)\s+uuid/gi, '$1 bigint');

// Functions
content = content.replace(/(p_id_\w+)\s+uuid/gi, '$1 bigint');
content = content.replace(/(\w+)\s+uuid\[\]/gi, '$1 bigint[]');
content = content.replace(/(v_empleado(?:_caller)?)\s+uuid/gi, '$1 bigint');
content = content.replace(/(v_sucursal(?:_id)?)\s+uuid/gi, '$1 bigint');
content = content.replace(/(v_empresa(?:_caller)?)\s+uuid/gi, '$1 bigint');
content = content.replace(/(v_id_retorno)\s+uuid/gi, '$1 bigint');
content = content.replace(/returns\s+uuid/gi, 'returns bigint');

// Seed data
content = content.replace(/'80000000-0000-0000-0000-00000000000(\w)'/gi, (match, p1) => parseInt(p1, 16).toString());
content = content.replace(/'90000000-0000-0000-0000-00000000000(\w)'/gi, (match, p1) => (parseInt(p1, 16) + 20).toString());
content = content.replace(/'30000000-0000-0000-0000-00000000000(\w)'/gi, (match, p1) => parseInt(p1, 16).toString());

// Function signatures
content = content.replace(/\(uuid,\s*uuid/gi, '(bigint, bigint');
content = content.replace(/\(uuid,\s*varchar/gi, '(bigint, varchar');
content = content.replace(/\(uuid,\s*tipo_marcacion/gi, '(bigint, tipo_marcacion');
content = content.replace(/\(uuid\)/gi, '(bigint)');
content = content.replace(/\(uuid,/gi, '(bigint,');
content = content.replace(/\(uuid\[\]/gi, '(bigint[]');
content = content.replace(/,\s*uuid/gi, ', bigint');

// Fix tokens to stay UUID
content = content.replace(/(p_token)\s+bigint/gi, '$1 uuid');
content = content.replace(/(token)\s+bigint/gi, '$1 uuid');
content = content.replace(/(v_token)\s+bigint/gi, '$1 uuid');

// Restore some specific functions
content = content.replace(/fn_validar_token\(bigint\)/g, 'fn_validar_token(uuid)');
content = content.replace(/fn_menu_por_token\(bigint\)/g, 'fn_menu_por_token(uuid)');
content = content.replace(/fn_sesion_actual\(bigint\)/g, 'fn_sesion_actual(uuid)');
content = content.replace(/fn_sucursales_por_token\(bigint\)/g, 'fn_sucursales_por_token(uuid)');
content = content.replace(/fn_tiene_permiso\(bigint,/g, 'fn_tiene_permiso(uuid,');
content = content.replace(/fn_listar_empleados_por_token\(bigint\)/g, 'fn_listar_empleados_por_token(uuid)');
content = content.replace(/fn_listar_todas_opciones_menu\(bigint\)/g, 'fn_listar_todas_opciones_menu(uuid)');
content = content.replace(/fn_listar_sucursales_empleado\(bigint,/g, 'fn_listar_sucursales_empleado(uuid,');

content = content.replace(/sp_logout_empleado\(bigint\)/g, 'sp_logout_empleado(uuid)');
content = content.replace(/sp_marcar_asistencia_app\(bigint,/g, 'sp_marcar_asistencia_app(uuid,');
content = content.replace(/sp_seleccionar_sucursal\(bigint, bigint\)/g, 'sp_seleccionar_sucursal(uuid, bigint)');
content = content.replace(/sp_aprobar_permiso\(bigint, bigint, estado_permiso\)/g, 'sp_aprobar_permiso(uuid, bigint, estado_permiso)');

// Fix token column
content = content.replace(/token\s+bigint\s+not\s+null\s+default\s+gen_random_uuid\(\)/gi, 'token uuid not null default gen_random_uuid()');
content = content.replace(/token\s+bigint/gi, 'token uuid');

fs.writeFileSync('src/database/schema_RH_bigint.sql', content, 'utf8');
console.log('Done!');
