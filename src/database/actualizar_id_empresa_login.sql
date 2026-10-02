-- Actualización para devolver id_empresa en el login
drop function if exists sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar);
create or replace function sp_login_empleado(
    p_identificador   varchar,          
    p_metodo          metodo_marcacion, 
    p_ip              varchar,
    p_pc              varchar,
    p_password        varchar default null  
) returns table (
    id_sesion     bigint,
    token         uuid,
    id_empleado bigint,
    nombres       varchar,
    apellidos     varchar,
    rol           rol_empleado,
    id_empresa    bigint,        -- <-- CAMBIO AQUI
    nombre_empresa varchar,
    foto_url       text
) as $$
declare
    v_empleado   empleados%rowtype;
    v_id_sesion  bigint;
    v_token      uuid;
    v_empresa    varchar(150);
begin
    if p_metodo = 'CODIGO' then
        select * into v_empleado from empleados
        where codigo_empleado = p_identificador and activo = true;
    elsif p_metodo = 'DNI' then
        select * into v_empleado from empleados
        where numero_documento = p_identificador and activo = true;
    elsif p_metodo = 'HUELLA' then
        select * into v_empleado from empleados
        where huella_id = p_identificador and activo = true;
    end if;

    if v_empleado.id_empleado is null then
        raise exception 'Credenciales invalidas o empleado inactivo';
    end if;

    if p_metodo in ('CODIGO','DNI') then
        if v_empleado.password_hash is null
           or p_password is null
           or v_empleado.password_hash <> crypt(p_password, v_empleado.password_hash) then
            raise exception 'Contraseña incorrecta';
        end if;
    end if;

    select razon_social into v_empresa from empresas where empresas.id_empresa = v_empleado.id_empresa;

    insert into sesiones (id_empleado, id_sucursal, ip_address, nombre_pc)
    values (v_empleado.id_empleado, null, p_ip, p_pc)
    returning sesiones.id_sesion, sesiones.token into v_id_sesion, v_token;

    return query
        select v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
               v_empleado.apellidos, v_empleado.rol, v_empleado.id_empresa, v_empresa, v_empleado.foto_url;
end;
$$ language plpgsql security definer;


-- Actualización para devolver id_empresa en fn_sesion_actual
drop function if exists fn_sesion_actual(uuid);
create or replace function fn_sesion_actual(p_token uuid)
returns table (
    id_sesion bigint,
    id_empleado bigint,
    nombres varchar,
    apellidos varchar,
    rol rol_empleado,
    id_sucursal bigint,
    nombre_sucursal varchar,
    id_empresa bigint,       -- <-- CAMBIO AQUI
    nombre_empresa varchar,
    foto_url text,
    theme_slug varchar
) as $$
begin
    return query
    select s.id_sesion, e.id_empleado, e.nombres, e.apellidos, e.rol,
           s.id_sucursal, su.nombre, e.id_empresa, em.razon_social, e.foto_url,
           st.theme_slug
    from sesiones s
    join empleados e on e.id_empleado = s.id_empleado
    join empresas em on em.id_empresa = e.id_empresa
    left join sucursales su on su.id_sucursal = s.id_sucursal
    left join sucursal_thema st on st.sucursal_id = s.id_sucursal
    where s.token = p_token
      and s.activa = true;
end;
$$ language plpgsql security definer;

-- Dar permisos y recargar esquema postgREST
grant execute on function sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar) to anon;
grant execute on function fn_sesion_actual(uuid) to anon;
NOTIFY pgrst, 'reload schema';
