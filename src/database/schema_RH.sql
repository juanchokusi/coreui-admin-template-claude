-- ============================================================================
-- 01_schema.sql
-- Control de Personal PYME - Multiempresa / Multisucursal
-- Motor: PostgreSQL (Supabase)
-- ============================================================================
-- Este script crea:
--   1) Tipos ENUM (catálogos fijos, para no crear tablas extra de "catálogo")
--   2) 9 tablas principales
--   3) Índices y llaves foráneas
--
-- Orden de creación importa: primero las tablas "padre" (empresas, sucursales,
-- empleados) y luego las que dependen de ellas.
-- ============================================================================

-- Extensión necesaria para generar UUID (gen_random_uuid). Supabase ya la trae,
-- pero la dejamos por si el proyecto es nuevo.
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1) TIPOS ENUM
-- ----------------------------------------------------------------------------
-- Un ENUM es una lista fija de valores válidos. Usamos ENUM en vez de tablas
-- de catálogo (ej. "tipos_marcacion") porque son valores que casi nunca
-- cambian y así reducimos el número de tablas a mantener.

create type tipo_documento    as enum ('DNI','CE','PASAPORTE');
create type rol_empleado      as enum ('ADMIN','SUPERVISOR','EMPLEADO');
create type tipo_marcacion    as enum ('ENTRADA','SALIDA','INICIO_REFRIGERIO','FIN_REFRIGERIO');
create type metodo_marcacion  as enum ('HUELLA','CODIGO','DNI');
create type tipo_permiso      as enum ('VACACIONES','ENFERMEDAD','PERSONAL','OTRO');
create type estado_permiso    as enum ('PENDIENTE','APROBADO','RECHAZADO');
create type tipo_pago         as enum ('HONORARIO','ADELANTO');
create type estado_pago       as enum ('PENDIENTE','PAGADO','ANULADO');

-- ----------------------------------------------------------------------------
-- 2) EMPRESAS  (soporte multiempresa)
-- ----------------------------------------------------------------------------
create table empresas (
    id_empresa      uuid primary key default gen_random_uuid(),
    razon_social    varchar(150) not null,
    ruc             varchar(20)  not null unique,
    direccion       varchar(200),
    telefono        varchar(20),
    email           varchar(100),
    activo          boolean not null default true,
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table empresas is 'Cada fila es una empresa del grupo (multiempresa).';

-- ----------------------------------------------------------------------------
-- 3) SUCURSALES (soporte multisucursal, cada sucursal pertenece a 1 empresa)
-- ----------------------------------------------------------------------------
create table sucursales (
    id_sucursal     uuid primary key default gen_random_uuid(),
    id_empresa      uuid not null references empresas(id_empresa) on delete cascade,
    codigo          varchar(10),
    nombre          varchar(100) not null,
    direccion       varchar(200),
    telefono        varchar(20),
    activo          boolean not null default true,
    created_by      uuid,
    updated_by      uuid,
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    unique (id_empresa, nombre),
    unique (id_empresa, codigo)
);
comment on table sucursales is 'Sucursales/locales físicos de cada empresa.';

-- ----------------------------------------------------------------------------
-- 4) EMPLEADOS (tabla de datos generales Y de login)
-- ----------------------------------------------------------------------------
-- Esta tabla hace dos trabajos:
--   a) Guarda los datos generales del trabajador.
--   b) Sirve como "tabla de login": codigo_empleado, numero_documento y
--      huella_id son las 3 formas de identificarse. password_hash es opcional
--      (por si además quieres exigir clave).
create table empleados (
    id_empleado         uuid primary key default gen_random_uuid(),
    id_empresa          uuid not null references empresas(id_empresa) on delete restrict,

    -- credenciales / identificadores de login
    codigo_empleado     varchar(20)  not null unique,      -- login por código
    tipo_documento       tipo_documento not null default 'DNI',
    numero_documento     varchar(20)  not null unique,      -- login por DNI
    huella_template      text,                              -- plantilla binaria/base64 del lector
    huella_id            varchar(50)  unique,               -- login por huella (id que entrega el lector)
    password_hash        text,                              -- opcional, si se agrega clave

    -- datos generales
    nombres             varchar(100) not null,
    apellidos           varchar(100) not null,
    fecha_nacimiento    date,
    genero              char(1),
    direccion           varchar(200),
    telefono            varchar(20),
    email               varchar(100),
    cargo               varchar(80),
    fecha_ingreso       date not null default current_date,
    fecha_cese          date,
    salario             numeric(10,2) default 0,
    rol                 rol_empleado not null default 'EMPLEADO',
    foto_url             text,

    -- control de sesión única (se actualiza por triggers, no manualmente)
    sesion_activa        boolean not null default false,
    sucursal_actual_id   uuid references sucursales(id_sucursal),

    activo               boolean not null default true,
    created_by           uuid references empleados(id_empleado),
    updated_by           uuid references empleados(id_empleado),
    created_at           timestamp not null default now(),
    updated_at           timestamp not null default now(),

    check (fecha_cese is null or fecha_cese >= fecha_ingreso)
);

alter table sucursales
    add constraint fk_sucursales_created_by foreign key (created_by) references empleados(id_empleado),
    add constraint fk_sucursales_updated_by foreign key (updated_by) references empleados(id_empleado);
comment on table empleados is 'Datos generales del trabajador + credenciales de login (código, DNI, huella).';

-- ----------------------------------------------------------------------------
-- 5) EMPLEADO_SUCURSAL (tabla intermedia: qué sucursales puede usar cada empleado)
-- ----------------------------------------------------------------------------
create table empleado_sucursal (
    id_empleado_sucursal  uuid primary key default gen_random_uuid(),
    id_empleado           uuid not null references empleados(id_empleado) on delete cascade,
    id_sucursal           uuid not null references sucursales(id_sucursal) on delete cascade,
    fecha_asignacion      date not null default current_date,
    activo                boolean not null default true,
    created_at            timestamp not null default now(),
    unique (id_empleado, id_sucursal)
);
comment on table empleado_sucursal is 'Relación N a N: un empleado puede tener acceso a varias sucursales.';

-- ----------------------------------------------------------------------------
-- 6) MARCACIONES (ingreso, salida, refrigerio - control de asistencia)
-- ----------------------------------------------------------------------------
create table marcaciones (
    id_marcacion        bigserial primary key,
    id_empleado         uuid not null references empleados(id_empleado) on delete cascade,
    id_sucursal         uuid not null references sucursales(id_sucursal),
    tipo_marcacion       tipo_marcacion not null,
    metodo_marcacion     metodo_marcacion not null,
    fecha_hora           timestamp not null default now(),
    ip_dispositivo       varchar(45),
    observacion          varchar(200),
    created_at           timestamp not null default now()
);
create index idx_marcaciones_empleado_fecha on marcaciones (id_empleado, fecha_hora);
create index idx_marcaciones_sucursal_fecha on marcaciones (id_sucursal, fecha_hora);
comment on table marcaciones is 'Cada ingreso/salida/inicio-fin de refrigerio marcado con huella, código o DNI.';

-- ----------------------------------------------------------------------------
-- 7) PERMISOS (control de días no laborados por trabajador)
-- ----------------------------------------------------------------------------
create table permisos (
    id_permiso      uuid primary key default gen_random_uuid(),
    id_empleado     uuid not null references empleados(id_empleado) on delete cascade,
    tipo_permiso    tipo_permiso not null,
    fecha_inicio    date not null,
    fecha_fin       date not null,
    motivo          varchar(300),
    estado          estado_permiso not null default 'PENDIENTE',
    aprobado_por    uuid references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    check (fecha_fin >= fecha_inicio)
);
comment on table permisos is 'Solicitudes de permiso/vacaciones/licencia de cada trabajador.';

-- ----------------------------------------------------------------------------
-- 8) PAGOS (honorarios y adelantos)
-- ----------------------------------------------------------------------------
create table pagos (
    id_pago         uuid primary key default gen_random_uuid(),
    id_empleado     uuid not null references empleados(id_empleado) on delete cascade,
    tipo_pago       tipo_pago not null,
    monto           numeric(10,2) not null check (monto > 0),
    periodo         varchar(7),        -- ej '2026-07' para honorarios mensuales
    fecha_pago      date not null default current_date,
    estado          estado_pago not null default 'PENDIENTE',
    observacion     varchar(200),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table pagos is 'Pagos de honorarios mensuales y adelantos de sueldo.';

-- ----------------------------------------------------------------------------
-- 9) SESIONES (auditoría de login/logout)
-- ----------------------------------------------------------------------------
create table sesiones (
    id_sesion       bigserial primary key,
    id_empleado     uuid not null references empleados(id_empleado) on delete cascade,
    id_sucursal     uuid not null references sucursales(id_sucursal),
    ip_address      varchar(45),
    nombre_pc       varchar(100),
    fecha_login     timestamp not null default now(),
    fecha_logout    timestamp,
    activa          boolean not null default true,
    created_at      timestamp not null default now()
);
create index idx_sesiones_empleado_activa on sesiones (id_empleado, activa);
comment on table sesiones is 'Auditoría de cada login/logout: sucursal, IP, nombre de PC, fecha y hora.';

-- ----------------------------------------------------------------------------
-- 10) DIAS_NO_LABORADOS (feriados / días no laborables de la empresa)
-- ----------------------------------------------------------------------------
create table dias_no_laborados (
    id_dia_no_laborado  uuid primary key default gen_random_uuid(),
    id_empresa          uuid references empresas(id_empresa) on delete cascade, -- null = aplica a todas
    fecha               date not null,
    motivo              varchar(150) not null,
    created_at          timestamp not null default now(),
    unique (id_empresa, fecha)
);
comment on table dias_no_laborados is 'Feriados/días no laborables. Si id_empresa es NULL aplica a todas las empresas.';

-- ============================================================================
-- 02_triggers_funciones.sql
-- Triggers y Stored Procedures
-- ============================================================================
-- Ejecutar DESPUÉS de 01_schema.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- A) TRIGGER GENÉRICO: actualizar updated_at automáticamente
-- ----------------------------------------------------------------------------
create or replace function fn_set_updated_at()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

create trigger trg_updated_at_empresas
    before update on empresas
    for each row execute function fn_set_updated_at();

create trigger trg_updated_at_sucursales
    before update on sucursales
    for each row execute function fn_set_updated_at();

create trigger trg_updated_at_empleados
    before update on empleados
    for each row execute function fn_set_updated_at();

create trigger trg_updated_at_permisos
    before update on permisos
    for each row execute function fn_set_updated_at();

create trigger trg_updated_at_pagos
    before update on pagos
    for each row execute function fn_set_updated_at();


-- ----------------------------------------------------------------------------
-- B) VALIDAR QUE EL EMPLEADO TENGA ACCESO A LA SUCURSAL
-- ----------------------------------------------------------------------------
-- Se usa tanto en SESIONES (login) como en MARCACIONES (asistencia), porque
-- en ambos casos un empleado solo puede operar en las sucursales asignadas
-- en la tabla empleado_sucursal.
create or replace function fn_validar_acceso_sucursal()
returns trigger as $$
begin
    -- La sucursal se elige después del login. Mientras sea NULL, todavía no
    -- hay una sucursal que validar y dejamos continuar la creación de sesión.
    if new.id_sucursal is null then
        return new;
    end if;

    if not exists (
        select 1 from empleado_sucursal es
        where es.id_empleado = new.id_empleado
          and es.id_sucursal = new.id_sucursal
          and es.activo = true
    ) then
        raise exception 'El empleado % no tiene acceso asignado a la sucursal %',
            new.id_empleado, new.id_sucursal;
    end if;
    return new;
end;
$$ language plpgsql;

create trigger trg_01_validar_acceso_sesion
    before insert on sesiones
    for each row execute function fn_validar_acceso_sucursal();

create trigger trg_validar_acceso_marcacion
    before insert on marcaciones
    for each row execute function fn_validar_acceso_sucursal();


-- ----------------------------------------------------------------------------
-- C) IMPEDIR QUE UN EMPLEADO INICIE SESIÓN EN 2 SUCURSALES A LA VEZ
-- ----------------------------------------------------------------------------
create or replace function fn_validar_sesion_unica()
returns trigger as $$
declare
    v_sesiones_otra_ip int;
begin
    -- Contar si hay sesiones activas para este empleado con una IP diferente
    select count(*)
    into v_sesiones_otra_ip
    from sesiones
    where id_empleado = new.id_empleado
      and activa = true
      and ip_address != new.ip_address;

    -- Si hay alguna sesión activa con otra IP, lanzamos el error
    if v_sesiones_otra_ip > 0 then
        raise exception 'El empleado ya tiene una sesion activa en otra PC. Debe cerrar sesion primero.';
    end if;

    return new;
end;
$$ language plpgsql;

create trigger trg_02_validar_sesion_unica
    before insert on sesiones
    for each row execute function fn_validar_sesion_unica();


-- ----------------------------------------------------------------------------
-- D) AL ABRIR SESIÓN: marcar al empleado como "con sesión activa"
-- ----------------------------------------------------------------------------
create or replace function fn_marcar_sesion_activa()
returns trigger as $$
begin
    update empleados
    set sesion_activa = true,
        sucursal_actual_id = new.id_sucursal
    where id_empleado = new.id_empleado;

    return new;
end;
$$ language plpgsql;

create trigger trg_03_marcar_sesion_activa
    after insert on sesiones
    for each row execute function fn_marcar_sesion_activa();


-- ----------------------------------------------------------------------------
-- E) AL CERRAR SESIÓN (logout): liberar al empleado
-- ----------------------------------------------------------------------------
create or replace function fn_marcar_sesion_inactiva()
returns trigger as $$
declare
    v_otras_sesiones_activas int;
begin
    if new.activa = false and old.activa = true then
        -- Contar si quedan otras sesiones activas para este empleado
        select count(*)
        into v_otras_sesiones_activas
        from sesiones
        where id_empleado = new.id_empleado
          and activa = true
          and id_sesion != new.id_sesion;

        -- Si no quedan otras sesiones activas, marcamos al empleado como inactivo
        if v_otras_sesiones_activas = 0 then
            update empleados
            set sesion_activa = false,
                sucursal_actual_id = null
            where id_empleado = new.id_empleado;
        end if;
    end if;
    return new;
end;
$$ language plpgsql;

create trigger trg_marcar_sesion_inactiva
    after update on sesiones
    for each row execute function fn_marcar_sesion_inactiva();


-- ============================================================================
-- STORED PROCEDURES (funciones que la app / front-end llamará por RPC)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) LOGIN: valida credencial (código, DNI o huella) y abre sesión
-- ----------------------------------------------------------------------------
create or replace function sp_login_empleado(
    p_identificador   varchar,        -- valor del código, DNI o huella_id
    p_metodo          metodo_marcacion,
    p_id_sucursal     uuid,
    p_ip              varchar,
    p_pc              varchar
) returns table (
    id_sesion     bigint,
    id_empleado   uuid,
    nombres       varchar,
    apellidos     varchar,
    rol           rol_empleado
) as $$
declare
    v_empleado   empleados%rowtype;
    v_id_sesion  bigint;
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

    insert into sesiones (id_empleado, id_sucursal, ip_address, nombre_pc)
    values (v_empleado.id_empleado, p_id_sucursal, p_ip, p_pc)
    returning sesiones.id_sesion into v_id_sesion;

    return query
        select v_id_sesion, v_empleado.id_empleado, v_empleado.nombres,
               v_empleado.apellidos, v_empleado.rol;
end;
$$ language plpgsql security definer;

comment on function sp_login_empleado is
'Login por código/DNI/huella. Valida acceso a sucursal y sesión única mediante triggers.';

-- ----------------------------------------------------------------------------
-- 2) LOGOUT: cierra la sesión
-- ----------------------------------------------------------------------------
create or replace function sp_logout_empleado(p_id_sesion bigint)
returns void as $$
begin
    update sesiones
    set fecha_logout = now(),
        activa = false
    where id_sesion = p_id_sesion
      and activa = true;

    if not found then
        raise exception 'Sesion % no encontrada o ya cerrada', p_id_sesion;
    end if;
end;
$$ language plpgsql security definer;

-- ----------------------------------------------------------------------------
-- 3) REGISTRAR MARCACIÓN (ingreso / salida / refrigerio)
-- ----------------------------------------------------------------------------
create or replace function sp_registrar_marcacion(
    p_id_empleado    uuid,
    p_id_sucursal    uuid,
    p_tipo           tipo_marcacion,
    p_metodo         metodo_marcacion,
    p_ip             varchar default null
) returns bigint as $$
declare
    v_id_marcacion bigint;
begin
    insert into marcaciones (id_empleado, id_sucursal, tipo_marcacion, metodo_marcacion, ip_dispositivo)
    values (p_id_empleado, p_id_sucursal, p_tipo, p_metodo, p_ip)
    returning id_marcacion into v_id_marcacion;

    return v_id_marcacion;
end;
$$ language plpgsql security definer;

-- ----------------------------------------------------------------------------
-- 4) DÍAS LABORADOS en un rango de fechas
-- ----------------------------------------------------------------------------
create or replace function fn_dias_laborados(
    p_id_empleado    uuid,
    p_fecha_inicio   date,
    p_fecha_fin      date
) returns integer as $$
declare
    v_dias integer;
begin
    select count(distinct date(fecha_hora)) into v_dias
    from marcaciones
    where id_empleado = p_id_empleado
      and tipo_marcacion = 'ENTRADA'
      and date(fecha_hora) between p_fecha_inicio and p_fecha_fin;

    return coalesce(v_dias, 0);
end;
$$ language plpgsql;

-- ----------------------------------------------------------------------------
-- 5) DÍAS NO LABORADOS (feriados + permisos aprobados) en un rango
-- ----------------------------------------------------------------------------
create or replace function fn_dias_no_laborados(
    p_id_empleado    uuid,
    p_fecha_inicio   date,
    p_fecha_fin      date
) returns integer as $$
declare
    v_id_empresa uuid;
    v_feriados   integer;
    v_permisos   integer;
begin
    select id_empresa into v_id_empresa from empleados where id_empleado = p_id_empleado;

    select count(*) into v_feriados
    from dias_no_laborados
    where (id_empresa = v_id_empresa or id_empresa is null)
      and fecha between p_fecha_inicio and p_fecha_fin;

    select coalesce(sum((least(fecha_fin,p_fecha_fin) - greatest(fecha_inicio,p_fecha_inicio)) + 1),0)
    into v_permisos
    from permisos
    where id_empleado = p_id_empleado
      and estado = 'APROBADO'
      and fecha_inicio <= p_fecha_fin
      and fecha_fin >= p_fecha_inicio;

    return v_feriados + v_permisos;
end;
$$ language plpgsql;

-- ----------------------------------------------------------------------------
-- 6) REPORTE DE ASISTENCIA DE UN DÍA (entrada/salida/refrigerio en columnas)
-- ----------------------------------------------------------------------------
create or replace function fn_reporte_asistencia_dia(
    p_id_empleado  uuid,
    p_fecha        date
) returns table (
    entrada             timestamp,
    salida              timestamp,
    inicio_refrigerio   timestamp,
    fin_refrigerio      timestamp
) as $$
begin
    return query
    select
        max(fecha_hora) filter (where tipo_marcacion = 'ENTRADA'),
        max(fecha_hora) filter (where tipo_marcacion = 'SALIDA'),
        max(fecha_hora) filter (where tipo_marcacion = 'INICIO_REFRIGERIO'),
        max(fecha_hora) filter (where tipo_marcacion = 'FIN_REFRIGERIO')
    from marcaciones
    where id_empleado = p_id_empleado
      and date(fecha_hora) = p_fecha;
end;
$$ language plpgsql;

-- ----------------------------------------------------------------------------
-- 7) VISTA: cumpleaños del mes actual
-- ----------------------------------------------------------------------------
create or replace view vw_cumpleanos_mes as
select
    id_empleado,
    nombres,
    apellidos,
    fecha_nacimiento,
    extract(day from fecha_nacimiento)::int as dia_cumple
from empleados
where extract(month from fecha_nacimiento) = extract(month from current_date)
  and activo = true
order by dia_cumple;

-- ============================================================================
-- 04_refactor_login_react.sql
-- Refactor para permitir login seguro desde una app React (via supabase-js)
-- ============================================================================
-- Ejecutar DESPUÉS de 01, 02 y 03.
--
-- QUÉ CAMBIA Y POR QUÉ (resumen para principiantes):
--
--  1) CONTRASEÑA REAL: agregamos una función para guardar contraseñas
--     encriptadas (nunca en texto plano) y modificamos el login para
--     verificarlas.
--
--  2) TOKEN DE SESIÓN: cuando el login es correcto, generamos un "token"
--     (un código secreto único). React lo guarda y lo manda en cada
--     petición siguiente en vez de volver a mandar usuario/clave. Es como
--     una pulsera de acceso que te dan al entrar a un evento.
--
--  3) RLS (Row Level Security) + GRANT/REVOKE: bloqueamos el acceso DIRECTO
--     a las tablas desde el navegador. React solo puede "hablar" con la
--     base de datos a través de funciones (RPC) que nosotros permitimos
--     explícitamente. Así, aunque alguien vea tu anon key en el código del
--     navegador (siempre es visible, es normal), no podrá leer ni modificar
--     las tablas directamente.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1) TOKEN DE SESIÓN: nueva columna en sesiones
-- ----------------------------------------------------------------------------
alter table sesiones
    add column if not exists token uuid not null default gen_random_uuid() unique;

comment on column sesiones.token is
'Código secreto que se entrega a React al hacer login. Se usa en vez de reenviar usuario/clave.';


-- ----------------------------------------------------------------------------
-- 2) GUARDAR CONTRASEÑAS ENCRIPTADAS
-- ----------------------------------------------------------------------------
-- pgcrypto (ya viene activado en 01_schema.sql) nos da crypt() y gen_salt(),
-- que implementan bcrypt: la contraseña NUNCA se guarda como texto plano,
-- se guarda un "hash" imposible de revertir.
create or replace function sp_set_password(
    p_id_empleado  uuid,
    p_password     varchar
) returns void as $$
begin
    update empleados
    set password_hash = crypt(p_password, gen_salt('bf'))
    where id_empleado = p_id_empleado;
end;
$$ language plpgsql security definer;

comment on function sp_set_password is
'Usar SIEMPRE esta función para poner/cambiar contraseñas. Nunca hacer UPDATE directo a password_hash.';


-- ----------------------------------------------------------------------------
-- 3) LOGIN: ahora valida contraseña (si aplica) y devuelve un token
-- ----------------------------------------------------------------------------
-- Borramos la versión anterior porque cambia lo que devuelve (RETURNS TABLE).
drop function if exists sp_login_empleado(varchar, metodo_marcacion, uuid, varchar, varchar);
-- También retiramos la versión anterior de seis parámetros antes de crear la
-- nueva. PostgreSQL permite funciones con el mismo nombre, pero aquí queremos
-- una sola versión para evitar que React llame a la equivocada.
drop function if exists sp_login_empleado(varchar, metodo_marcacion, uuid, varchar, varchar, varchar);

drop function if exists sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar);
create or replace function sp_login_empleado(
    p_identificador   varchar,          -- codigo_empleado, numero_documento o huella_id
    p_metodo          metodo_marcacion, -- 'CODIGO' | 'DNI' | 'HUELLA'
    p_ip              varchar,
    p_pc              varchar,
    p_password        varchar default null  -- obligatorio solo para CODIGO/DNI
) returns table (
    id_sesion     bigint,
    token         uuid,
    id_empleado   uuid,
    nombres       varchar,
    apellidos     varchar,
    rol           rol_empleado,
    nombre_empresa varchar,
    foto_url       text
) as $$
declare
    v_empleado   empleados%rowtype;
    v_id_sesion  bigint;
    v_token      uuid;
    v_empresa    varchar(150);
begin
    -- 3.1) Buscar al empleado según el método de login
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

    -- 3.2) Si el login es por CODIGO o DNI, exigir contraseña.
    --      Si es por HUELLA, la huella ya es la prueba de identidad
    --      (el lector biométrico ya confirmó que es esa persona).
    if p_metodo in ('CODIGO','DNI') then
        if v_empleado.password_hash is null
           or p_password is null
           or v_empleado.password_hash <> crypt(p_password, v_empleado.password_hash) then
            raise exception 'Contraseña incorrecta';
        end if;
    end if;

    -- Obtenemos el nombre de la empresa del empleado
    select razon_social into v_empresa from empresas where id_empresa = v_empleado.id_empresa;

    -- 3.3) La sesión inicia sin sucursal. El empleado la selecciona después
    --      de entrar a la aplicación mediante sp_seleccionar_sucursal.
    --      El trigger de sesión única sigue evitando dos logins simultáneos.
    insert into sesiones (id_empleado, id_sucursal, ip_address, nombre_pc)
    values (v_empleado.id_empleado, null, p_ip, p_pc)
    returning sesiones.id_sesion, sesiones.token into v_id_sesion, v_token;

    return query
        select v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
               v_empleado.apellidos, v_empleado.rol, v_empresa, v_empleado.foto_url;
end;
$$ language plpgsql security definer;


-- ----------------------------------------------------------------------------
-- 3.4) CONTEXTO DE SUCURSAL: se elige después del login
-- ----------------------------------------------------------------------------
-- Una sesión recién creada no tiene sucursal. Por ello esta columna debe
-- permitir NULL hasta que React llame a sp_seleccionar_sucursal.
alter table sesiones alter column id_sucursal drop not null;

-- Esta función es la puerta segura que usa React al recargar la página.
-- Devuelve solo datos necesarios para la interfaz; nunca datos sensibles.
drop function if exists fn_sesion_actual(uuid);
create or replace function fn_sesion_actual(p_token uuid)
returns table (
    id_sesion bigint,
    id_empleado uuid,
    nombres varchar,
    apellidos varchar,
    rol rol_empleado,
    id_sucursal uuid,
    nombre_sucursal varchar,
    nombre_empresa varchar,
    foto_url text
) as $$
begin
    return query
    select s.id_sesion, e.id_empleado, e.nombres, e.apellidos, e.rol,
           s.id_sucursal, su.nombre, em.razon_social, e.foto_url
    from sesiones s
    join empleados e on e.id_empleado = s.id_empleado
    join empresas em on em.id_empresa = e.id_empresa -- <-- Join con empresas
    left join sucursales su on su.id_sucursal = s.id_sucursal
    where s.token = p_token
      and s.activa = true
      and e.activo = true;

    if not found then
        raise exception 'Token invalido, sesion cerrada o empleado inactivo.';
    end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Devuelve solamente las sucursales asignadas al empleado que posee el token.
create or replace function fn_sucursales_por_token(p_token uuid)
returns table (id_sucursal uuid, nombre varchar, direccion varchar) as $$
declare
    v_empleado uuid;
begin
    select id_empleado into v_empleado from fn_validar_token(p_token);

    return query
    select su.id_sucursal, su.nombre, su.direccion
    from empleado_sucursal es
    join sucursales su on su.id_sucursal = es.id_sucursal
    where es.id_empleado = v_empleado
      and es.activo = true
      and su.activo = true
    order by su.nombre;
end;
$$ language plpgsql security definer set search_path = public;

-- Guarda la sucursal elegida solo si pertenece a las asignadas al empleado.
create or replace function sp_seleccionar_sucursal(
    p_token uuid,
    p_id_sucursal uuid
) returns void as $$
declare
    v_empleado uuid;
begin
    select id_empleado into v_empleado from fn_validar_token(p_token);

    if not exists (
        select 1
        from empleado_sucursal
        where id_empleado = v_empleado
          and id_sucursal = p_id_sucursal
          and activo = true
    ) then
        raise exception 'No tiene acceso a la sucursal seleccionada.';
    end if;

    update sesiones
    set id_sucursal = p_id_sucursal
    where token = p_token
      and activa = true;

    -- También guardamos el contexto actual en el perfil del empleado.
    update empleados
    set sucursal_actual_id = p_id_sucursal
    where id_empleado = v_empleado;
end;
$$ language plpgsql security definer set search_path = public;


-- ----------------------------------------------------------------------------
-- 4) VALIDAR TOKEN: función "guardia" que usan las demás funciones
-- ----------------------------------------------------------------------------
create or replace function fn_validar_token(p_token uuid)
returns table (id_empleado uuid, id_sucursal uuid, id_sesion bigint) as $$
declare
    v_empleado uuid;
    v_sucursal uuid;
    v_sesion   bigint;
begin
    select s.id_empleado, s.id_sucursal, s.id_sesion
    into v_empleado, v_sucursal, v_sesion
    from sesiones s
    where s.token = p_token and s.activa = true;

    if v_empleado is null then
        raise exception 'Token invalido o sesion cerrada. Vuelva a iniciar sesion.';
    end if;

    return query select v_empleado, v_sucursal, v_sesion;
end;
$$ language plpgsql security definer;


-- ----------------------------------------------------------------------------
-- 5) LOGOUT usando el token (más simple para el frontend que usar id_sesion)
-- ----------------------------------------------------------------------------
create or replace function sp_logout_empleado(p_token uuid)
returns void as $$
begin
    update sesiones
    set fecha_logout = now(),
        activa = false
    where token = p_token
      and activa = true;

    if not found then
        raise exception 'Sesion no encontrada o ya cerrada';
    end if;
end;
$$ language plpgsql security definer;
-- Nota: como PostgreSQL permite "sobrecargar" funciones (mismo nombre, distintos
-- parámetros), esta convive con sp_logout_empleado(bigint) creada en el script 02.


-- ----------------------------------------------------------------------------
-- 6) MARCAR ASISTENCIA DESDE LA APP, usando solo el token
-- ----------------------------------------------------------------------------
-- Importante: React NUNCA envía id_empleado ni id_sucursal directamente para
-- marcar asistencia. Si lo hiciera, cualquiera podría editar el código del
-- navegador y marcar asistencia "a nombre de otro empleado". En vez de eso,
-- el token ya identifica al empleado Y a la sucursal donde inició sesión.
create or replace function sp_marcar_asistencia_app(
    p_token   uuid,
    p_tipo    tipo_marcacion,
    p_metodo  metodo_marcacion default 'CODIGO'
) returns bigint as $$
declare
    v_empleado      uuid;
    v_sucursal      uuid;
    v_sesion        bigint;
    v_id_marcacion  bigint;
begin
    select f.id_empleado, f.id_sucursal, f.id_sesion
    into v_empleado, v_sucursal, v_sesion
    from fn_validar_token(p_token) f;

    insert into marcaciones (id_empleado, id_sucursal, tipo_marcacion, metodo_marcacion)
    values (v_empleado, v_sucursal, p_tipo, p_metodo)
    returning id_marcacion into v_id_marcacion;

    return v_id_marcacion;
end;
$$ language plpgsql security definer;


-- ============================================================================
-- 7) SEGURIDAD: Row Level Security + permisos
-- ============================================================================
-- Idea clave: React usa la "anon key" de Supabase, que es pública (se ve en
-- el navegador). Por eso las TABLAS deben quedar cerradas y solo abrimos
-- "puertas" puntuales: las funciones RPC de arriba.

-- 7.1) Activar RLS en todas las tablas. Sin políticas (policy) definidas,
--      esto BLOQUEA todo select/insert/update/delete para roles normales.
alter table empresas            enable row level security;
alter table sucursales          enable row level security;
alter table empleados           enable row level security;
alter table empleado_sucursal   enable row level security;
alter table marcaciones         enable row level security;
alter table permisos            enable row level security;
alter table pagos               enable row level security;
alter table sesiones            enable row level security;
alter table dias_no_laborados   enable row level security;

-- 7.2) Quitar cualquier permiso directo sobre tablas a los roles públicos
--      de Supabase (anon = navegador sin login de Supabase Auth,
--      authenticated = si más adelante usas Supabase Auth también).
revoke all on all tables in schema public from anon, authenticated;

-- 7.3) Las funciones marcadas "security definer" corren con permisos del
--      dueño (el rol admin del proyecto), por eso SÍ pueden leer/escribir
--      las tablas aunque RLS esté activo. Nosotros solo necesitamos
--      autorizar a "anon" a EJECUTAR esas funciones puntuales:
grant execute on function sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar) to anon;

grant execute on function sp_logout_empleado(uuid) to anon;
grant execute on function sp_marcar_asistencia_app(uuid, tipo_marcacion, metodo_marcacion) to anon;
grant execute on function fn_sesion_actual(uuid) to anon;
grant execute on function fn_sucursales_por_token(uuid) to anon;
grant execute on function sp_seleccionar_sucursal(uuid, uuid) to anon;

-- Funciones que NO se otorgan a "anon" a propósito (quedan solo para uso
-- interno/administrativo, por ejemplo desde un panel con más privilegios):
--   sp_set_password, sp_registrar_marcacion, sp_logout_empleado(bigint),
--   fn_validar_token, cualquier función que reciba id_empleado "a mano".


-- ----------------------------------------------------------------------------
-- 8) Asignar contraseña de prueba a los 10 empleados sembrados en el script 03
-- ----------------------------------------------------------------------------
select sp_set_password('30000000-0000-0000-0000-000000000001','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000002','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000003','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000004','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000005','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000006','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000007','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000008','Password123');
select sp_set_password('30000000-0000-0000-0000-000000000009','Password123');
select sp_set_password('30000000-0000-0000-0000-00000000000a','Password123');

-- ============================================================================
-- 05_roles_menu.sql
-- Control de acceso a menú/opciones según el rol del empleado
-- ============================================================================
-- Ejecutar DESPUÉS de 01, 02, 03 y 04.
--
-- IDEA CENTRAL (para principiantes):
-- Ya existe el concepto de "tabla intermedia" en empleado_sucursal, que
-- responde: ¿a qué sucursales tiene acceso este empleado?
--
-- Aquí aplicamos EXACTAMENTE la misma idea pero para el menú:
-- rol_menu_opcion responde: ¿qué opciones de menú puede ver este ROL?
--
-- Como el rol es un dato fijo (ADMIN, SUPERVISOR, OPERADOR) usamos el ENUM
-- rol_empleado que ya existe, en vez de crear una tabla "roles" aparte.
-- Menos tablas = más fácil de mantener.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1) RENOMBRAR EL ROL 'EMPLEADO' A 'OPERADOR'
-- ----------------------------------------------------------------------------
-- Esto NO borra datos: los empleados que ya tenían rol = 'EMPLEADO' pasan a
-- verse como 'OPERADOR' automáticamente (PostgreSQL solo cambia la etiqueta).
alter type rol_empleado rename value 'EMPLEADO' to 'OPERADOR';

-- El ENUM queda así: 'ADMIN', 'SUPERVISOR', 'OPERADOR'


-- ----------------------------------------------------------------------------
-- 2) MENU_OPCIONES: catálogo de pantallas/opciones de la aplicación
-- ----------------------------------------------------------------------------
create table menu_opciones (
    id_opcion   uuid primary key default gen_random_uuid(),
    codigo      varchar(40)  not null unique,  -- identificador usado en el código (ej. 'EMPLEADOS')
    nombre      varchar(80)  not null,          -- texto que se muestra en el menú
    ruta        varchar(100) not null,          -- ruta de React (ej. '/empleados')
    icono       varchar(40),                    -- nombre de icono (ej. lucide-react 'Users')
    orden       int not null default 0,
    activo      boolean not null default true,
    created_at  timestamp not null default now()
);
comment on table menu_opciones is 'Catálogo de pantallas/opciones disponibles en la app (independiente del rol).';

-- ----------------------------------------------------------------------------
-- 3) ROL_MENU_OPCION: tabla intermedia rol <-> opción de menú
-- ----------------------------------------------------------------------------
create table rol_menu_opcion (
    id_rol_menu_opcion  uuid primary key default gen_random_uuid(),
    rol                 rol_empleado not null,
    id_opcion           uuid not null references menu_opciones(id_opcion) on delete cascade,
    puede_editar        boolean not null default false, -- ver vs. ver+editar
    created_at          timestamp not null default now(),
    unique (rol, id_opcion)
);
comment on table rol_menu_opcion is 'Qué opciones de menú puede ver (y editar) cada rol. Es el "empleado_sucursal" pero para roles.';


-- ----------------------------------------------------------------------------
-- 4) DATOS DE EJEMPLO: opciones de menú típicas de este sistema
-- ----------------------------------------------------------------------------
insert into menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden) values
('80000000-0000-0000-0000-000000000001','DASHBOARD',      'Panel Principal',      '/dashboard',     'LayoutDashboard', 1),
('80000000-0000-0000-0000-000000000002','EMPRESAS',       'Empresas',             '/empresas',      'Building2',        2),
('80000000-0000-0000-0000-000000000003','SUCURSALES',     'Sucursales',           '/sucursales',    'Store',            3),
('80000000-0000-0000-0000-000000000004','EMPLEADOS',      'Empleados',            '/empleados',     'Users',            4),
('80000000-0000-0000-0000-000000000005','ASISTENCIA',     'Marcar Asistencia',    '/asistencia',    'Fingerprint',      5),
('80000000-0000-0000-0000-000000000006','PERMISOS',       'Permisos',             '/permisos',      'CalendarOff',      6),
('80000000-0000-0000-0000-000000000007','PAGOS',          'Pagos',                '/pagos',         'Wallet',           7),
('80000000-0000-0000-0000-000000000008','REPORTES',       'Reportes',             '/reportes',      'BarChart3',        8),
('80000000-0000-0000-0000-000000000009','USUARIOS_ROLES', 'Usuarios y Roles',     '/usuarios',      'ShieldCheck',      9),
('80000000-0000-0000-0000-00000000000a','CONFIGURACION',  'Configuracion',        '/configuracion', 'Settings',         10);

-- ----------------------------------------------------------------------------
-- 5) DATOS DE EJEMPLO: qué ve cada rol
-- ----------------------------------------------------------------------------
-- ADMIN: ve y edita TODO
insert into rol_menu_opcion (rol, id_opcion, puede_editar)
select 'ADMIN', id_opcion, true from menu_opciones;

-- SUPERVISOR: ve su operación diaria (empleados, asistencia, permisos, pagos,
-- reportes) pero NO administra empresas/sucursales/usuarios/config.
insert into rol_menu_opcion (rol, id_opcion, puede_editar) values
('SUPERVISOR','80000000-0000-0000-0000-000000000001', false), -- Dashboard
('SUPERVISOR','80000000-0000-0000-0000-000000000004', true),  -- Empleados (puede editar)
('SUPERVISOR','80000000-0000-0000-0000-000000000005', true),  -- Asistencia
('SUPERVISOR','80000000-0000-0000-0000-000000000006', true),  -- Permisos (puede aprobar)
('SUPERVISOR','80000000-0000-0000-0000-000000000007', false), -- Pagos (solo ver)
('SUPERVISOR','80000000-0000-0000-0000-000000000008', false); -- Reportes

-- OPERADOR: solo su panel personal y marcar su propia asistencia/permisos.
insert into rol_menu_opcion (rol, id_opcion, puede_editar) values
('OPERADOR','80000000-0000-0000-0000-000000000001', false), -- Dashboard (su resumen)
('OPERADOR','80000000-0000-0000-0000-000000000005', true),  -- Asistencia (marcar la suya)
('OPERADOR','80000000-0000-0000-0000-000000000006', true);  -- Permisos (solicitar los suyos)


-- ============================================================================
-- 6) FUNCIONES PARA QUE REACT ARME EL MENÚ Y VALIDE ACCIONES
-- ============================================================================

-- 6.1) Menú de un rol específico (uso interno / pruebas)
create or replace function fn_menu_por_rol(p_rol rol_empleado)
returns table (codigo varchar, nombre varchar, ruta varchar, icono varchar,
               orden int, puede_editar boolean) as $$
begin
    return query
    select mo.codigo, mo.nombre, mo.ruta, mo.icono, mo.orden, rmo.puede_editar
    from rol_menu_opcion rmo
    join menu_opciones mo on mo.id_opcion = rmo.id_opcion
    where rmo.rol = p_rol
      and mo.activo = true
    order by mo.orden;
end;
$$ language plpgsql;

-- 6.2) Menú a partir del TOKEN de sesión (esta es la que llama React
--      justo después del login, para pintar el sidebar dinámicamente)
create or replace function fn_menu_por_token(p_token uuid)
returns table (codigo varchar, nombre varchar, ruta varchar, icono varchar,
               orden int, puede_editar boolean) as $$
declare
    v_empleado uuid;
    v_rol      rol_empleado;
begin
    select f.id_empleado into v_empleado from fn_validar_token(p_token) f;
    select rol into v_rol from empleados where id_empleado = v_empleado;

    return query select * from fn_menu_por_rol(v_rol);
end;
$$ language plpgsql security definer;

-- 6.3) ¿Este token tiene acceso a determinada opción?
--      Útil para proteger una ruta específica en React (o para decidir si
--      mostrar un botón "Aprobar" dentro de una pantalla).
create or replace function fn_tiene_permiso(p_token uuid, p_codigo_opcion varchar)
returns boolean as $$
declare
    v_empleado uuid;
    v_rol      rol_empleado;
    v_existe   boolean;
begin
    select f.id_empleado into v_empleado from fn_validar_token(p_token) f;
    select rol into v_rol from empleados where id_empleado = v_empleado;

    select exists (
        select 1
        from rol_menu_opcion rmo
        join menu_opciones mo on mo.id_opcion = rmo.id_opcion
        where rmo.rol = v_rol
          and mo.codigo = p_codigo_opcion
          and mo.activo = true
    ) into v_existe;

    return coalesce(v_existe, false);
end;
$$ language plpgsql security definer;

-- 6.4) EJEMPLO DE USO REAL: aprobar/rechazar un permiso, verificando el rol
--      DENTRO de la base de datos (no solo escondiendo un botón en React).
--      Esto es importante: ocultar un botón en el frontend es solo estética;
--      la seguridad real siempre debe validarse también en el backend/BD.
create or replace function sp_aprobar_permiso(
    p_token       uuid,
    p_id_permiso  uuid,
    p_estado      estado_permiso   -- 'APROBADO' o 'RECHAZADO'
) returns void as $$
declare
    v_empleado uuid;
    v_rol      rol_empleado;
begin
    select f.id_empleado into v_empleado from fn_validar_token(p_token) f;
    select rol into v_rol from empleados where id_empleado = v_empleado;

    if v_rol not in ('ADMIN','SUPERVISOR') then
        raise exception 'Su rol (%) no tiene permiso para aprobar/rechazar permisos', v_rol;
    end if;

    update permisos
    set estado = p_estado,
        aprobado_por = v_empleado,
        updated_at = now()
    where id_permiso = p_id_permiso;

    if not found then
        raise exception 'Permiso % no encontrado', p_id_permiso;
    end if;
end;
$$ language plpgsql security definer;


-- ============================================================================
-- 7) SEGURIDAD: RLS para las tablas nuevas + permisos de ejecución
-- ============================================================================
alter table menu_opciones    enable row level security;
alter table rol_menu_opcion  enable row level security;
revoke all on menu_opciones, rol_menu_opcion from anon, authenticated;

-- Exponemos solo las funciones que React necesita llamar directamente:
grant execute on function fn_menu_por_token(uuid) to anon;
grant execute on function fn_tiene_permiso(uuid, varchar) to anon;
grant execute on function sp_aprobar_permiso(uuid, uuid, estado_permiso) to anon;

-- fn_menu_por_rol NO se otorga a anon: es una función interna que usa
-- fn_menu_por_token; no necesita ser llamada directamente desde el navegador.


-- ============================================================================
-- 8) FUNCIONES PARA EL MÓDULO CRUD DE EMPLEADOS (Seguridad RLS activa)
-- ============================================================================

-- 8.1) Listar empleados de la empresa del llamante (con todos sus campos)
drop function if exists fn_listar_empleados_por_token(uuid);
create or replace function fn_listar_empleados_por_token(p_token uuid)
returns table (
    id_empleado       uuid,
    nombres           varchar,
    apellidos         varchar,
    tipo_documento    tipo_documento,
    numero_documento  varchar,
    codigo_empleado   varchar,
    rol               rol_empleado,
    activo            boolean,
    sesion_activa     boolean,
    fecha_nacimiento  date,
    genero            char(1),
    direccion         varchar,
    telefono          varchar,
    email             varchar,
    cargo             varchar,
    fecha_ingreso     date,
    fecha_cese        date,
    salario           numeric,
    foto_url          text,
    huella_id         varchar,
    creado_por        varchar,
    actualizado_por   varchar
) as $$
declare
    v_empleado_caller uuid;
    v_empresa_caller  uuid;
    v_rol_caller      rol_empleado;
begin
    -- Validamos sesión del llamante
    select f.id_empleado into v_empleado_caller from fn_validar_token(p_token) f;
    select e.id_empresa, e.rol into v_empresa_caller, v_rol_caller from empleados e where e.id_empleado = v_empleado_caller;

    -- Validamos rol de administrador/supervisor
    if v_rol_caller not in ('ADMIN', 'SUPERVISOR') then
        raise exception 'No tiene permisos para ver el listado de empleados';
    end if;

    return query
    select e.id_empleado, e.nombres, e.apellidos, e.tipo_documento,
           e.numero_documento, e.codigo_empleado, e.rol, e.activo, e.sesion_activa,
           e.fecha_nacimiento, e.genero, e.direccion, e.telefono, e.email,
           e.cargo, e.fecha_ingreso, e.fecha_cese, e.salario, e.foto_url, e.huella_id,
           (c.codigo_empleado)::VARCHAR AS creado_por,
           (u.codigo_empleado)::VARCHAR AS actualizado_por
    from empleados e
    left join empleados c on e.created_by = c.id_empleado
    left join empleados u on e.updated_by = u.id_empleado
    where e.id_empresa = v_empresa_caller
    order by e.apellidos, e.nombres;
end;
$$ language plpgsql security definer set search_path = public;

-- 8.2) Guardar (Insert/Update) empleado seguro (con todos sus campos)
drop function if exists sp_guardar_empleado;
create or replace function sp_guardar_empleado(
    p_token             uuid,
    p_id_empleado       uuid, -- Si es NULL, se genera uno nuevo (INSERT)
    p_nombres           varchar,
    p_apellidos         varchar,
    p_tipo_doc          tipo_documento,
    p_num_doc           varchar,
    p_codigo            varchar,
    p_rol               rol_empleado,
    p_activo            boolean,
    p_huella_id         varchar default null,
    p_fecha_nacimiento  date default null,
    p_genero            char(1) default null,
    p_direccion         varchar default null,
    p_telefono          varchar default null,
    p_email             varchar default null,
    p_cargo             varchar default null,
    p_fecha_ingreso     date default current_date,
    p_fecha_cese        date default null,
    p_salario           numeric default 0,
    p_foto_url          text default null
) returns uuid as $$
declare
    v_empleado_caller uuid;
    v_empresa_caller  uuid;
    v_rol_caller      rol_empleado;
    v_id_retorno      uuid;
begin
    -- Validamos sesión del llamante
    select f.id_empleado into v_empleado_caller from fn_validar_token(p_token) f;
    select e.id_empresa, e.rol into v_empresa_caller, v_rol_caller from empleados e where e.id_empleado = v_empleado_caller;

    -- Validamos permisos
    if v_rol_caller not in ('ADMIN', 'SUPERVISOR') then
        raise exception 'No tiene permisos para registrar o modificar empleados';
    end if;

    if p_id_empleado is null then
        -- INSERT
        insert into empleados (
            id_empresa, nombres, apellidos, tipo_documento, numero_documento, codigo_empleado, rol, activo, huella_id,
            fecha_nacimiento, genero, direccion, telefono, email, cargo, fecha_ingreso, fecha_cese, salario, foto_url, created_by
        )
        values (
            v_empresa_caller, p_nombres, p_apellidos, p_tipo_doc, p_num_doc, p_codigo, p_rol, p_activo, p_huella_id,
            p_fecha_nacimiento, p_genero, p_direccion, p_telefono, p_email, p_cargo, p_fecha_ingreso, p_fecha_cese, p_salario, p_foto_url, v_empleado_caller
        )
        returning empleados.id_empleado into v_id_retorno;
    else
        -- UPDATE
        update empleados
        set nombres = p_nombres,
            apellidos = p_apellidos,
            tipo_documento = p_tipo_doc,
            numero_documento = p_num_doc,
            codigo_empleado = p_codigo,
            rol = p_rol,
            activo = p_activo,
            huella_id = p_huella_id,
            fecha_nacimiento = p_fecha_nacimiento,
            genero = p_genero,
            direccion = p_direccion,
            telefono = p_telefono,
            email = p_email,
            cargo = p_cargo,
            fecha_ingreso = p_fecha_ingreso,
            fecha_cese = p_fecha_cese,
            salario = p_salario,
            foto_url = p_foto_url,
            updated_by = v_empleado_caller,
            updated_at = now()
        where id_empleado = p_id_empleado
          and id_empresa = v_empresa_caller;

        if not found then
            raise exception 'Empleado no encontrado o no pertenece a su empresa';
        end if;

        v_id_retorno := p_id_empleado;
    end if;

    return v_id_retorno;
end;
$$ language plpgsql security definer set search_path = public;


-- 8.3) Desactivar empleado
create or replace function sp_desactivar_empleado(
    p_token         uuid,
    p_id_empleado   uuid
) returns void as $$
declare
    v_empleado_caller uuid;
    v_empresa_caller  uuid;
    v_rol_caller      rol_empleado;
begin
    -- Validamos sesión del llamante
    select f.id_empleado into v_empleado_caller from fn_validar_token(p_token) f;
    select e.id_empresa, e.rol into v_empresa_caller, v_rol_caller from empleados e where e.id_empleado = v_empleado_caller;

    -- Validamos permisos
    if v_rol_caller not in ('ADMIN', 'SUPERVISOR') then
        raise exception 'No tiene permisos para desactivar empleados';
    end if;

    update empleados
    set activo = false,
        updated_at = now()
    where id_empleado = p_id_empleado
      and id_empresa = v_empresa_caller;

    if not found then
        raise exception 'Empleado no encontrado o no pertenece a su empresa';
    end if;
end;
$$ language plpgsql security definer set search_path = public;

-- 8.3b) Asignar sucursales a empleado
create or replace function sp_asignar_sucursales_empleado(
    p_token         uuid,
    p_id_empleado   uuid,
    p_sucursales    uuid[]
) returns void as $$
declare
    v_empleado_caller uuid;
    v_empresa_caller  uuid;
    v_rol_caller      rol_empleado;
    v_sucursal_id     uuid;
begin
    -- Validamos llamante
    select f.id_empleado into v_empleado_caller from fn_validar_token(p_token) f;
    select e.id_empresa, e.rol into v_empresa_caller, v_rol_caller from empleados e where e.id_empleado = v_empleado_caller;

    if v_rol_caller not in ('ADMIN', 'SUPERVISOR') then
        raise exception 'No tiene permisos para asignar sucursales';
    end if;

    -- Desactivamos asignaciones anteriores que no estén en la nueva lista
    update empleado_sucursal
    set activo = false
    where id_empleado = p_id_empleado
      and id_sucursal <> all(p_sucursales);

    -- Insertamos o activamos las nuevas
    foreach v_sucursal_id in array p_sucursales loop
        insert into empleado_sucursal (id_empleado, id_sucursal, activo)
        values (p_id_empleado, v_sucursal_id, true)
        on conflict (id_empleado, id_sucursal) 
        do update set activo = true;
    end loop;
end;
$$ language plpgsql security definer set search_path = public;

-- 8.3c) Listar sucursales asignadas a un empleado
create or replace function fn_listar_sucursales_empleado(p_token uuid, p_id_empleado uuid)
returns table (id_sucursal uuid) as $$
declare
    v_empleado_caller uuid;
    v_empresa_caller  uuid;
    v_rol_caller      rol_empleado;
begin
    select f.id_empleado into v_empleado_caller from fn_validar_token(p_token) f;
    select e.id_empresa, e.rol into v_empresa_caller, v_rol_caller from empleados e where e.id_empleado = v_empleado_caller;

    if v_rol_caller not in ('ADMIN', 'SUPERVISOR') then
        raise exception 'No tiene permisos para ver las asignaciones';
    end if;

    return query
    select es.id_sucursal
    from empleado_sucursal es
    join sucursales su on su.id_sucursal = es.id_sucursal
    where es.id_empleado = p_id_empleado
      and es.activo = true
      and su.id_empresa = v_empresa_caller;
end;
$$ language plpgsql security definer set search_path = public;

-- 8.4) Conceder permisos de ejecución
grant execute on function fn_listar_empleados_por_token(uuid) to anon;
grant execute on function sp_guardar_empleado(uuid, uuid, varchar, varchar, tipo_documento, varchar, varchar, rol_empleado, boolean, varchar, date, character, varchar, varchar, varchar, varchar, date, date, numeric, text) to anon;
grant execute on function sp_desactivar_empleado(uuid, uuid) to anon;
grant execute on function sp_asignar_sucursales_empleado(uuid, uuid, uuid[]) to anon;
grant execute on function fn_listar_sucursales_empleado(uuid, uuid) to anon;

-- Agrupamiento de Opciones en el Sidebar
-- Para organizar el menú en grupos, necesitamos agregar una relación de parentesco (Padre-Hijo). 
-- 
-- 1. Agregar columna id_padre
ALTER TABLE menu_opciones ADD COLUMN id_padre UUID REFERENCES menu_opciones(id_opcion) ON DELETE SET NULL;

-- 2. Insertar grupos cabecera (orden 10 y 20 respectivamente)
INSERT INTO menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden) VALUES
('90000000-0000-0000-0000-000000000001', 'GRUPO_ADMIN', 'Administración', '', 'Building2', 10),
('90000000-0000-0000-0000-000000000002', 'GRUPO_OPER',  'Operaciones',    '', 'Fingerprint', 20);

-- 3. Asignar los hijos a sus respectivos grupos
-- Hijos de Administración: Empresas, Sucursales, Empleados, Usuarios y Roles
UPDATE menu_opciones SET id_padre = '90000000-0000-0000-0000-000000000001' 
WHERE codigo IN ('EMPRESAS', 'SUCURSALES', 'EMPLEADOS', 'USUARIOS_ROLES');

-- Hijos de Operaciones: Asistencia, Permisos, Pagos, Reportes
UPDATE menu_opciones SET id_padre = '90000000-0000-0000-0000-000000000002' 
WHERE codigo IN ('ASISTENCIA', 'PERMISOS', 'PAGOS', 'REPORTES');

-- 4. Dar permisos a los roles sobre los grupos cabecera
-- ADMIN ve ambos grupos
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('ADMIN', '90000000-0000-0000-0000-000000000001', false),
('ADMIN', '90000000-0000-0000-0000-000000000002', false);

-- SUPERVISOR ve el grupo Operaciones y el grupo Administración (ya que tiene empleados)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('SUPERVISOR', '90000000-0000-0000-0000-000000000001', false),
('SUPERVISOR', '90000000-0000-0000-0000-000000000002', false);

-- OPERADOR ve el grupo Operaciones (donde tiene asistencia y permisos)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('OPERADOR', '90000000-0000-0000-0000-000000000002', false);


-- 5. Actualizar funciones RPC para retornar id_opcion e id_padre
DROP FUNCTION IF EXISTS fn_menu_por_rol(rol_empleado);
CREATE OR REPLACE FUNCTION fn_menu_por_rol(p_rol rol_empleado)
RETURNS TABLE (
    id_opcion UUID,
    id_padre UUID,
    codigo VARCHAR,
    nombre VARCHAR,
    ruta VARCHAR,
    icono VARCHAR,
    orden INT,
    puede_editar BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT mo.id_opcion, mo.id_padre, mo.codigo, mo.nombre, mo.ruta, mo.icono, mo.orden, rmo.puede_editar
    FROM rol_menu_opcion rmo
    JOIN menu_opciones mo ON mo.id_opcion = rmo.id_opcion
    WHERE rmo.rol = p_rol
      AND mo.activo = true
    ORDER BY mo.orden;
END;
$$ LANGUAGE plpgsql;

DROP FUNCTION IF EXISTS fn_menu_por_token(uuid);
CREATE OR REPLACE FUNCTION fn_menu_por_token(p_token uuid)
RETURNS TABLE (
    id_opcion UUID,
    id_padre UUID,
    codigo VARCHAR,
    nombre VARCHAR,
    ruta VARCHAR,
    icono VARCHAR,
    orden INT,
    puede_editar BOOLEAN
) AS $$
DECLARE
    v_empleado UUID;
    v_rol      rol_empleado;
BEGIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT rol INTO v_rol FROM empleados WHERE id_empleado = v_empleado;

    RETURN QUERY SELECT * FROM fn_menu_por_rol(v_rol);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_menu_por_token(uuid) TO anon;


-- ============================================================================
-- 9) FUNCIONES PARA EL CRUD DE MENUS Y SUBMENUS (ADMIN ONLY)
-- ============================================================================

-- 9.1) Listar todos los menús y submenús (incluyendo roles asignados)
CREATE OR REPLACE FUNCTION fn_listar_todas_opciones_menu(p_token UUID)
RETURNS TABLE (
    id_opcion UUID,
    id_padre UUID,
    codigo VARCHAR,
    nombre VARCHAR,
    ruta VARCHAR,
    icono VARCHAR,
    orden INT,
    activo BOOLEAN,
    roles TEXT[]
) AS $$
DECLARE
    v_empleado UUID;
    v_rol      rol_empleado;
BEGIN
    -- Validamos token y obtenemos el rol del usuario que llama
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT rol INTO v_rol FROM empleados WHERE id_empleado = v_empleado;
    
    -- Validamos que el rol sea ADMIN
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No autorizado. Solo los administradores pueden gestionar el menú.';
    END IF;

    RETURN QUERY
    SELECT 
        mo.id_opcion, 
        mo.id_padre, 
        mo.codigo, 
        mo.nombre, 
        mo.ruta, 
        mo.icono, 
        mo.orden, 
        mo.activo,
        COALESCE(ARRAY_AGG(rmo.rol::TEXT) FILTER (WHERE rmo.rol IS NOT NULL), '{}'::TEXT[]) AS roles
    FROM menu_opciones mo
    LEFT JOIN rol_menu_opcion rmo ON mo.id_opcion = rmo.id_opcion
    GROUP BY mo.id_opcion, mo.id_padre, mo.codigo, mo.nombre, mo.ruta, mo.icono, mo.orden, mo.activo
    ORDER BY mo.orden;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_todas_opciones_menu(UUID) TO anon;

-- 9.2) Guardar (Insert/Update) opción de menú y sincronizar roles
CREATE OR REPLACE FUNCTION sp_guardar_opcion_menu(
    p_token         UUID,
    p_id_opcion     UUID, -- Si es NULL crea una nueva opción
    p_codigo        VARCHAR,
    p_nombre        VARCHAR,
    p_ruta          VARCHAR,
    p_icono         VARCHAR,
    p_orden         INT,
    p_activo        BOOLEAN,
    p_id_padre      UUID,
    p_roles         TEXT[] -- Array de roles a asociar
) RETURNS UUID AS $$
DECLARE
    v_empleado    UUID;
    v_rol         rol_empleado;
    v_id_retorno  UUID;
    r_rol_str     TEXT;
BEGIN
    -- 1. Validar sesión del llamante y rol ADMIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT rol INTO v_rol FROM empleados WHERE id_empleado = v_empleado;
    
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No autorizado. Solo los administradores pueden gestionar el menú.';
    END IF;

    -- 2. Insertar o actualizar en menu_opciones (UPSERT)
    IF p_id_opcion IS NULL THEN
        -- Crear nueva opción de menú
        INSERT INTO menu_opciones (codigo, nombre, ruta, icono, orden, activo, id_padre)
        VALUES (p_codigo, p_nombre, p_ruta, p_icono, p_orden, p_activo, p_id_padre)
        RETURNING id_opcion INTO v_id_retorno;
    ELSE
        -- Actualizar opción existente
        -- COMPLETA AQUÍ: Escribe la sentencia UPDATE para menu_opciones filtrando por id_opcion = p_id_opcion
        update menu_opciones 
        set codigo = p_codigo,
            nombre = p_nombre,
            ruta = p_ruta,
            icono = p_icono,
            orden = p_orden,
            activo = p_activo,
            id_padre = p_id_padre
        where id_opcion = p_id_opcion;

        v_id_retorno := p_id_opcion;
    END IF;

    -- 3. Sincronizar roles autorizados en rol_menu_opcion
    -- Primero eliminamos las relaciones anteriores para este menú
    DELETE FROM rol_menu_opcion WHERE id_opcion = v_id_retorno;

    -- Insertamos las nuevas relaciones recibidas en el array
    IF p_roles IS NOT NULL THEN
        FOREACH r_rol_str IN ARRAY p_roles LOOP
            INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar)
            VALUES (r_rol_str::rol_empleado, v_id_retorno, false);
        END LOOP;
    END IF;

    RETURN v_id_retorno;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_guardar_opcion_menu(UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT, BOOLEAN, UUID, TEXT[]) TO anon;


-- 9.3) Eliminar opción de menú de forma segura
CREATE OR REPLACE FUNCTION sp_eliminar_opcion_menu(
    p_token     UUID,
    p_id_opcion UUID
) RETURNS BOOLEAN AS $$
DECLARE
    v_empleado UUID;
    v_rol      rol_empleado;
BEGIN
    -- 1. Validar sesión del llamante y rol ADMIN
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT rol INTO v_rol FROM empleados WHERE id_empleado = v_empleado;
    
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No autorizado. Solo los administradores pueden gestionar el menú.';
    END IF;

    -- 2. Eliminar de la tabla menu_opciones (la tabla rol_menu_opcion se elimina por CASCADE)
    -- COMPLETA AQUÍ: Escribe el DELETE de menu_opciones para p_id_opcion
    delete from menu_opciones where id_opcion = p_id_opcion;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION sp_eliminar_opcion_menu(UUID, UUID) TO anon;


-- ----------------------------------------------------------------------------
-- 10) LISTAR TODAS LAS SUCURSALES DE LA EMPRESA (ADMIN / SUPERVISOR)
-- ----------------------------------------------------------------------------
-- Devuelve todas las sucursales pertenecientes a la empresa del usuario que
-- posee el token, siempre que estén activas.
CREATE OR REPLACE FUNCTION fn_listar_todas_sucursales_por_token(p_token UUID)
RETURNS TABLE (
    id_sucursal UUID,
    nombre VARCHAR,
    direccion VARCHAR
) AS $$
DECLARE
    v_empleado UUID;
    v_empresa  UUID;
BEGIN
    -- Validamos token
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    -- Obtenemos la empresa a la que pertenece el usuario llamante
    SELECT e.id_empresa INTO v_empresa FROM empleados e WHERE e.id_empleado = v_empleado;

    RETURN QUERY
    SELECT su.id_sucursal, su.nombre, su.direccion
    from sucursales su
    where su.id_empresa = v_empresa
      and su.activo = true
    order by su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION fn_listar_todas_sucursales_por_token(UUID) TO anon;


-- ----------------------------------------------------------------------------
-- 10b) FUNCIONES PARA EL MÓDULO CRUD DE SUCURSALES (ADMIN / SUPERVISOR)
-- ----------------------------------------------------------------------------

-- A) Listar todas las sucursales (activas e inactivas) de la empresa
CREATE OR REPLACE FUNCTION fn_listar_sucursales_crud(p_token UUID)
RETURNS TABLE (
    id_sucursal UUID,
    codigo VARCHAR(10),
    nombre VARCHAR,
    direccion VARCHAR,
    telefono VARCHAR,
    activo BOOLEAN,
    creado_por VARCHAR,
    actualizado_por VARCHAR
) AS $$
DECLARE
    v_empleado UUID;
    v_empresa  UUID;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos rol de administrador/supervisor
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para ver el listado de sucursales';
    END IF;

    RETURN QUERY
    SELECT su.id_sucursal, su.codigo, su.nombre, su.direccion, su.telefono, su.activo,
           (c.codigo_empleado)::VARCHAR AS creado_por,
           (u.codigo_empleado)::VARCHAR AS actualizado_por
    FROM sucursales su
    LEFT JOIN empleados c on su.created_by = c.id_empleado
    LEFT JOIN empleados u on su.updated_by = u.id_empleado
    WHERE su.id_empresa = v_empresa
    ORDER BY su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION fn_listar_sucursales_crud(UUID) TO anon;


-- B) Guardar (Insert/Update) sucursal segura
CREATE OR REPLACE FUNCTION sp_guardar_sucursal(
    p_token       UUID,
    p_id_sucursal UUID, -- Si es NULL es INSERT, sino UPDATE
    p_codigo      VARCHAR(10),
    p_nombre      VARCHAR,
    p_direccion   VARCHAR,
    p_telefono    VARCHAR,
    p_activo      BOOLEAN
) RETURNS UUID AS $$
DECLARE
    v_empleado   UUID;
    v_empresa    UUID;
    v_rol        rol_empleado;
    v_id_retorno UUID;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos permisos
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para registrar o modificar sucursales';
    END IF;

    IF p_id_sucursal IS NULL THEN
        -- INSERT
        INSERT INTO sucursales (id_empresa, codigo, nombre, direccion, telefono, activo, created_by)
        VALUES (v_empresa, p_codigo, p_nombre, p_direccion, p_telefono, p_activo, v_empleado)
        RETURNING sucursales.id_sucursal INTO v_id_retorno;
    ELSE
        -- UPDATE
        UPDATE sucursales
        SET codigo = p_codigo,
            nombre = p_nombre,
            direccion = p_direccion,
            telefono = p_telefono,
            activo = p_activo,
            updated_by = v_empleado,
            updated_at = now()
        WHERE id_sucursal = p_id_sucursal
          AND id_empresa = v_empresa;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Sucursal no encontrada o no pertenece a su empresa';
        END IF;

        v_id_retorno := p_id_sucursal;
    END IF;

    RETURN v_id_retorno;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION sp_guardar_sucursal(UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) TO anon;


-- C) Desactivar sucursal (Eliminación lógica)
CREATE OR REPLACE FUNCTION sp_desactivar_sucursal(
    p_token         UUID,
    p_id_sucursal   UUID
) RETURNS VOID AS $$
DECLARE
    v_empleado UUID;
    v_empresa  UUID;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos permisos
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para desactivar sucursales';
    END IF;

    UPDATE sucursales
    SET activo = false,
        updated_at = now()
    WHERE id_sucursal = p_id_sucursal
      AND id_empresa = v_empresa;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sucursal no encontrada o no pertenece a su empresa';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION sp_desactivar_sucursal(UUID, UUID) TO anon;


-- ============================================================================
-- 11) CONFIGURACIÓN PARA BUCKET DE AVATARES (SUPABASE STORAGE)
-- ============================================================================
-- Nota: Si tu editor de consultas no tiene permisos administrativos directos
-- para manipular el esquema 'storage', crea un bucket público llamado 'avatars'
-- desde el dashboard gráfico de Supabase en la sección "Storage".
--
-- 1. Crear el bucket 'avatars' de forma pública (si no existe)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Limpiar políticas previas para evitar conflictos
DROP POLICY IF EXISTS "Acceso publico de lectura para avatares" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida de avatares" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion de avatares" ON storage.objects;

-- 3. Crear políticas para lectura pública y subida/edición desde el cliente
CREATE POLICY "Acceso publico de lectura para avatares" 
ON storage.objects FOR SELECT 
TO public 
USING (bucket_id = 'avatars');

CREATE POLICY "Permitir subida de avatares" 
ON storage.objects FOR INSERT 
TO public 
WITH CHECK (bucket_id = 'avatars');

CREATE POLICY "Permitir actualizacion de avatares" 
ON storage.objects FOR UPDATE 
TO public 
USING (bucket_id = 'avatars');


-- ============================================================================
-- 12) FUNCIONES PARA EL MÓDULO CRUD DE EMPRESAS (ADMIN ONLY)
-- ============================================================================

-- A) Listar todas las empresas (activas e inactivas)
CREATE OR REPLACE FUNCTION fn_listar_empresas_crud(p_token UUID)
RETURNS TABLE (
    id_empresa UUID,
    razon_social VARCHAR(150),
    ruc VARCHAR(20),
    direccion VARCHAR(200),
    telefono VARCHAR(20),
    email VARCHAR(100),
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado UUID;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos que el rol sea ADMIN
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No tiene permisos para ver el listado de empresas';
    END IF;

    RETURN QUERY
    SELECT em.id_empresa, em.razon_social, em.ruc, em.direccion, em.telefono, em.email, em.activo
    FROM empresas em
    ORDER BY em.razon_social;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- B) Guardar (Insert/Update) empresa segura
CREATE OR REPLACE FUNCTION sp_guardar_empresa(
    p_token         UUID,
    p_id_empresa    UUID,
    p_razon_social  VARCHAR,
    p_ruc           VARCHAR,
    p_direccion     VARCHAR,
    p_telefono      VARCHAR,
    p_email         VARCHAR,
    p_activo        BOOLEAN
) RETURNS UUID AS $$
DECLARE
    v_empleado   UUID;
    v_rol        rol_empleado;
    v_id_retorno UUID;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos permisos
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No tiene permisos para registrar o modificar empresas';
    END IF;

    IF p_id_empresa IS NULL THEN
        -- INSERT
        INSERT INTO empresas (razon_social, ruc, direccion, telefono, email, activo)
        VALUES (p_razon_social, p_ruc, p_direccion, p_telefono, p_email, p_activo)
        RETURNING empresas.id_empresa INTO v_id_retorno;
    ELSE
        -- UPDATE
        UPDATE empresas
        SET razon_social = p_razon_social,
            ruc = p_ruc,
            direccion = p_direccion,
            telefono = p_telefono,
            email = p_email,
            activo = p_activo,
            updated_at = now()
        WHERE id_empresa = p_id_empresa;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Empresa no encontrada';
        END IF;

        v_id_retorno := p_id_empresa;
    END IF;

    RETURN v_id_retorno;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- C) Desactivar empresa (Eliminación lógica)
CREATE OR REPLACE FUNCTION sp_desactivar_empresa(
    p_token         UUID,
    p_id_empresa    UUID
) RETURNS VOID AS $$
DECLARE
    v_empleado UUID;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.rol INTO v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos permisos
    IF v_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'No tiene permisos para desactivar empresas';
    END IF;

    UPDATE empresas
    SET activo = false,
        updated_at = now()
    WHERE id_empresa = p_id_empresa;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Empresa no encontrada';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Permisos de ejecución
GRANT EXECUTE ON FUNCTION fn_listar_empresas_crud(UUID) TO anon;
GRANT EXECUTE ON FUNCTION sp_guardar_empresa(UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) TO anon;
GRANT EXECUTE ON FUNCTION sp_desactivar_empresa(UUID, UUID) TO anon;

