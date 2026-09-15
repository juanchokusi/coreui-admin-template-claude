import re

with open(r'd:\Juancho\proy\coreui\coreui-admin-template-antigravity\src\database\schema_RH.sql', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Primary keys
content = re.sub(r'uuid\s+primary\s+key\s+default\s+gen_random_uuid\(\)', 'bigserial primary key', content, flags=re.IGNORECASE)

# 2. Specific ID columns from uuid to bigint
# We'll target patterns like 'id_xxx uuid' or 'uuid references' or 'created_by uuid'
# First, change references
content = re.sub(r'uuid\s+not\s+null\s+references', 'bigint not null references', content, flags=re.IGNORECASE)
content = re.sub(r'uuid\s+references', 'bigint references', content, flags=re.IGNORECASE)

# Replace remaining 'uuid' in table definitions specifically for id_ columns and created_by / updated_by
content = re.sub(r'(id_\w+)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(created_by)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(updated_by)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(aprobado_por)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(sucursal_actual_id)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)

# Function parameters and return types
content = re.sub(r'(p_id_\w+)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(\w+)\s+uuid\[\]', r'\1 bigint[]', content, flags=re.IGNORECASE)
content = re.sub(r'(v_empleado(?:_caller)?)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(v_sucursal(?:_id)?)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(v_empresa(?:_caller)?)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'(v_id_retorno)\s+uuid', r'\1 bigint', content, flags=re.IGNORECASE)
content = re.sub(r'returns\s+uuid', 'returns bigint', content, flags=re.IGNORECASE)

# Data insertions for the new menu options and passwords (which used UUIDs)
# E.g. '80000000-0000-0000-0000-000000000001' -> 1
content = re.sub(r"'80000000-0000-0000-0000-00000000000(\w)'", lambda m: str(int(m.group(1), 16)), content)
content = re.sub(r"'90000000-0000-0000-0000-00000000000(\w)'", lambda m: str(int(m.group(1), 16) + 20), content)
content = re.sub(r"'30000000-0000-0000-0000-00000000000(\w)'", lambda m: str(int(m.group(1), 16)), content)

# Some function signatures have uuid types
content = re.sub(r'\(uuid,\s*uuid', '(bigint, bigint', content, flags=re.IGNORECASE)
content = re.sub(r'\(uuid,\s*varchar', '(bigint, varchar', content, flags=re.IGNORECASE)
content = re.sub(r'\(uuid,\s*tipo_marcacion', '(bigint, tipo_marcacion', content, flags=re.IGNORECASE)
content = re.sub(r'\(uuid\)', '(bigint)', content, flags=re.IGNORECASE)
content = re.sub(r'\(uuid,', '(bigint,', content, flags=re.IGNORECASE)
content = re.sub(r'\(uuid\[\]', '(bigint[]', content, flags=re.IGNORECASE)
content = re.sub(r',\s*uuid', ', bigint', content, flags=re.IGNORECASE)

# We want to KEEP `p_token uuid` as UUID because tokens should not be sequential integers!
content = re.sub(r'(p_token)\s+bigint', r'\1 uuid', content, flags=re.IGNORECASE)
content = re.sub(r'(token)\s+bigint', r'\1 uuid', content, flags=re.IGNORECASE)
content = re.sub(r'(v_token)\s+bigint', r'\1 uuid', content, flags=re.IGNORECASE)

# Fix fn_validar_token(uuid) instead of fn_validar_token(bigint)
content = content.replace('fn_validar_token(bigint)', 'fn_validar_token(uuid)')
content = content.replace('fn_menu_por_token(bigint)', 'fn_menu_por_token(uuid)')
content = content.replace('fn_sesion_actual(bigint)', 'fn_sesion_actual(uuid)')
content = content.replace('fn_sucursales_por_token(bigint)', 'fn_sucursales_por_token(uuid)')
content = content.replace('fn_tiene_permiso(bigint,', 'fn_tiene_permiso(uuid,')
content = content.replace('fn_listar_empleados_por_token(bigint)', 'fn_listar_empleados_por_token(uuid)')
content = content.replace('fn_listar_todas_opciones_menu(bigint)', 'fn_listar_todas_opciones_menu(uuid)')
content = content.replace('fn_listar_sucursales_empleado(bigint,', 'fn_listar_sucursales_empleado(uuid,')

content = content.replace('sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar)', 'sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar)')
content = content.replace('sp_logout_empleado(bigint)', 'sp_logout_empleado(uuid)')
content = content.replace('sp_marcar_asistencia_app(bigint,', 'sp_marcar_asistencia_app(uuid,')
content = content.replace('sp_seleccionar_sucursal(bigint, bigint)', 'sp_seleccionar_sucursal(uuid, bigint)')
content = content.replace('sp_aprobar_permiso(bigint, bigint, estado_permiso)', 'sp_aprobar_permiso(uuid, bigint, estado_permiso)')

# Re-fix the token column definition since the regex replaced the type
content = re.sub(r'token\s+bigint\s+not\s+null\s+default\s+gen_random_uuid\(\)', 'token uuid not null default gen_random_uuid()', content, flags=re.IGNORECASE)
content = re.sub(r'token\s+bigint', 'token uuid', content, flags=re.IGNORECASE)

with open(r'd:\Juancho\proy\coreui\coreui-admin-template-antigravity\src\database\schema_RH_bigint.sql', 'w', encoding='utf-8') as f:
    f.write(content)
