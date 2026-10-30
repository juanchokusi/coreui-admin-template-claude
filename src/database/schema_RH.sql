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
create extension if not exists pgcrypto with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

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
    id_empresa      bigint generated always as identity primary key,
    razon_social    varchar(150) not null,
    ruc             varchar(20)  not null unique,
    direccion       varchar(200),
    telefono        varchar(20),
    email           varchar(100),
    logo_url        text,
    tipo_afectacion_igv varchar(2) not null default '10', -- '10' Gravado, '20' Exonerado, '30' Inafecto (RN-FAC-12)
    porcentaje_igv  numeric(5,2) not null default 18.00,  -- Porcentaje IGV configurable por empresa (RN-FAC-13)
    activo          boolean not null default true,
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table empresas is 'Cada fila es una empresa del grupo (multiempresa).';

-- ----------------------------------------------------------------------------
-- 3) SUCURSALES (soporte multisucursal, cada sucursal pertenece a 1 empresa)
-- ----------------------------------------------------------------------------
create table sucursales (
    id_sucursal     bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa) on delete cascade,
    codigo          varchar(10),
    nombre          varchar(100) not null,
    direccion       varchar(200),
    telefono        varchar(20),
    activo          boolean not null default true,
    created_by bigint,
    updated_by bigint,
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
    id_empleado         bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa) on delete restrict,

    -- credenciales / identificadores de login
    codigo_empleado     varchar(20)  not null,              -- login por código
    tipo_documento       tipo_documento not null default 'DNI',
    numero_documento     varchar(20)  not null,              -- login por DNI
    huella_template      text,                              -- plantilla binaria/base64 del lector
    huella_id            varchar(50),                       -- login por huella (id que entrega el lector)
    password_hash        text,                              -- opcional, si se agrega clave

    -- control de seguridad y bloqueo temporal (RN-LOG-08)
    intentos_fallidos    int not null default 0,
    bloqueado_hasta      timestamp default null,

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
    sucursal_actual_id   bigint references sucursales(id_sucursal),

    activo               boolean not null default true,
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at           timestamp not null default now(),
    updated_at           timestamp not null default now(),

    check (fecha_cese is null or fecha_cese >= fecha_ingreso),
    unique (id_empresa, numero_documento),
    unique (id_empresa, codigo_empleado)
);

alter table sucursales
    add constraint fk_sucursales_created_by foreign key (created_by) references empleados(id_empleado),
    add constraint fk_sucursales_updated_by foreign key (updated_by) references empleados(id_empleado);
comment on table empleados is 'Datos generales del trabajador + credenciales de login (código, DNI, huella).';

-- ----------------------------------------------------------------------------
-- 5) EMPLEADO_SUCURSAL (tabla intermedia: qué sucursales puede usar cada empleado)
-- ----------------------------------------------------------------------------
create table empleado_sucursal (
    id_empleado_sucursal  bigint generated always as identity primary key,
    id_empleado bigint not null references empleados(id_empleado) on delete cascade,
    id_sucursal bigint not null references sucursales(id_sucursal) on delete cascade,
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
    id_empleado bigint not null references empleados(id_empleado) on delete cascade,
    id_sucursal bigint not null references sucursales(id_sucursal),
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
    id_permiso      bigint generated always as identity primary key,
    id_empleado bigint not null references empleados(id_empleado) on delete cascade,
    tipo_permiso    tipo_permiso not null,
    fecha_inicio    date not null,
    fecha_fin       date not null,
    motivo          varchar(300),
    estado          estado_permiso not null default 'PENDIENTE',
    aprobado_por bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    check (fecha_fin >= fecha_inicio)
);
comment on table permisos is 'Solicitudes de permiso/vacaciones/licencia de cada trabajador.';

-- ----------------------------------------------------------------------------
-- 8) PAGOS (honorarios y adelantos)
-- ----------------------------------------------------------------------------
create table pagos (
    id_pago         bigint generated always as identity primary key,
    id_empleado bigint not null references empleados(id_empleado) on delete cascade,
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
    id_empleado bigint not null references empleados(id_empleado) on delete cascade,
    id_empresa  bigint references empresas(id_empresa),
    id_sucursal bigint references sucursales(id_sucursal),
    token       uuid not null default gen_random_uuid() unique,
    ip_address      varchar(45),
    nombre_pc       varchar(100),
    fecha_login     timestamp not null default now(),
    fecha_logout    timestamp,
    activa          boolean not null default true,
    created_at      timestamp not null default now()
);
create index idx_sesiones_empleado_activa on sesiones (id_empleado, activa);
create index idx_sesiones_empresa on sesiones (id_empresa);
alter table sesiones add column if not exists updated_at timestamp default now();
comment on table sesiones is 'Auditoría de cada login/logout: empresa, sucursal, IP, nombre de PC, fecha y hora.';

-- ----------------------------------------------------------------------------
-- 9.1) AUDITORIA_SESIONES (registro inmutable de reingresos, bloqueos y login)
-- ----------------------------------------------------------------------------
create table if not exists auditoria_sesiones (
    id_auditoria   bigint generated always as identity primary key,
    id_empleado    bigint references empleados(id_empleado),
    id_empresa     bigint references empresas(id_empresa),
    evento         varchar(50) not null, -- 'LOGIN_EXITOSO', 'LOGIN_FALLIDO', 'REINGRESO_CIERRE_PREVIO', 'LOGOUT', 'BLOQUEO_INTENTOS'
    ip_address     varchar(45),
    nombre_pc      varchar(150),
    descripcion    text,
    created_at     timestamp not null default now()
);
comment on table auditoria_sesiones is 'Auditoría de seguridad y trazabilidad de eventos de sesión (RN-LOG-07, RN-LOG-08).';

-- ----------------------------------------------------------------------------
-- 10) DIAS_NO_LABORADOS (feriados / días no laborables de la empresa)
-- ----------------------------------------------------------------------------
create table dias_no_laborados (
    id_dia_no_laborado  bigint generated always as identity primary key,
    id_empresa bigint references empresas(id_empresa) on delete cascade, -- null = aplica a todas
    fecha               date not null,
    motivo              varchar(150) not null,
    created_at          timestamp not null default now(),
    unique (id_empresa, fecha)
);
comment on table dias_no_laborados is 'Feriados/días no laborables. Si id_empresa es NULL aplica a todas las empresas.';

-- ----------------------------------------------------------------------------
-- 11) SUCURSAL_THEMA (temas Bootswatch por sucursal)
-- ----------------------------------------------------------------------------
create table sucursal_thema (
    id_sucursal_thema   bigint generated always as identity primary key,
    empresa_id bigint not null references empresas(id_empresa) on delete cascade,
    sucursal_id bigint not null references sucursales(id_sucursal) on delete cascade,
    theme_slug varchar(50) not null,
    created_at timestamp not null default now(),
    updated_at timestamp not null default now(),
    unique (empresa_id, sucursal_id)
);
comment on table sucursal_thema is 'Tema de interfaz (Bootswatch) asignado a cada sucursal.';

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

create trigger trg_updated_at_sucursal_thema
    before update on sucursal_thema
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
begin
    -- Reingreso transparente (RN-LOG-07): Si existían sesiones activas previas, las cerramos
    update sesiones
    set activa = false, updated_at = now()
    where id_empleado = new.id_empleado
      and activa = true
      and id_sesion != coalesce(new.id_sesion, 0);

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
    p_id_sucursal bigint,
    p_ip              varchar,
    p_pc              varchar
) returns table (
    id_sesion     bigint,
    id_empleado bigint,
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
    p_id_empleado bigint,
    p_id_sucursal bigint,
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
    p_id_empleado bigint,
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
    p_id_empleado bigint,
    p_fecha_inicio   date,
    p_fecha_fin      date
) returns integer as $$
declare
    v_id_empresa bigint;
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
    p_id_empleado bigint,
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
    p_id_empleado bigint,
    p_password     varchar
) returns void as $$
begin
    update empleados
    set password_hash = crypt(p_password::text, gen_salt('bf'))
    where id_empleado = p_id_empleado;
end;
$$ language plpgsql security definer set search_path = public, extensions;

comment on function sp_set_password is
'Usar SIEMPRE esta función para poner/cambiar contraseñas. Nunca hacer UPDATE directo a password_hash.';


-- ----------------------------------------------------------------------------
-- 3) LOGIN: ahora valida contraseña (si aplica) y devuelve un token
-- ----------------------------------------------------------------------------
-- ----------------------------------------------------------------------------
-- 3.0) FUNCION PUBLICA: Listar empresas activas para la pantalla de Login
-- ----------------------------------------------------------------------------
create or replace function fn_empresas_login()
returns table (
    id_empresa    bigint,
    razon_social  varchar,
    ruc           varchar,
    logo_url      text
) as $$
begin
    return query
    select e.id_empresa, e.razon_social, e.ruc, e.logo_url
    from empresas e
    where e.activo = true
    order by e.razon_social asc;
end;
$$ language plpgsql security definer set search_path = public;

-- ----------------------------------------------------------------------------
-- 3) LOGIN: Multi-tenant, valida por empresa, reingreso transparente y 3 intentos
-- ----------------------------------------------------------------------------
drop function if exists sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar);
drop function if exists sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar, varchar);
drop function if exists sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar);
drop function if exists sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar);

create or replace function sp_login_empleado(
    p_id_empresa      bigint,           -- Empresa seleccionada en el login (RN-LOG-01)
    p_identificador   varchar,          -- codigo_empleado, numero_documento o huella_id
    p_metodo          metodo_marcacion, -- 'CODIGO' | 'DNI' | 'HUELLA'
    p_ip              varchar,
    p_pc              varchar,
    p_password        varchar default null  -- obligatorio solo para CODIGO/DNI
) returns table (
    id_sesion      bigint,
    token          uuid,
    id_empleado    bigint,
    nombres        varchar,
    apellidos      varchar,
    rol            rol_empleado,
    id_empresa     bigint,
    nombre_empresa varchar,
    foto_url       text,
    logo_url       text
) as $$
#variable_conflict use_column
declare
    v_empleado            empleados%rowtype;
    v_id_sesion           bigint;
    v_token               uuid;
    v_empresa_nombre      varchar(150);
    v_empresa_logo        text;
    v_intentos_actuales   int;
begin
    -- 3.1) Validar que la empresa seleccionada exista y se encuentre activa
    select razon_social, logo_url into v_empresa_nombre, v_empresa_logo
    from empresas
    where empresas.id_empresa = p_id_empresa and empresas.activo = true;

    if v_empresa_nombre is null then
        raise exception 'La empresa seleccionada no existe o no se encuentra activa.';
    end if;

    -- 3.2) Buscar al empleado en el contexto estricto de la empresa elegida
    if p_metodo = 'CODIGO' then
        select * into v_empleado from empleados
        where empleados.id_empresa = p_id_empresa
          and empleados.codigo_empleado = p_identificador
          and empleados.activo = true;
    elsif p_metodo = 'DNI' then
        select * into v_empleado from empleados
        where empleados.id_empresa = p_id_empresa
          and empleados.numero_documento = p_identificador
          and empleados.activo = true;
    elsif p_metodo = 'HUELLA' then
        select * into v_empleado from empleados
        where empleados.id_empresa = p_id_empresa
          and empleados.huella_id = p_identificador
          and empleados.activo = true;
    end if;

    -- Si no existe o no está activo en la empresa elegida (RN-NAT-05)
    if v_empleado.id_empleado is null then
        raise exception 'Credenciales inválidas o el usuario no está autorizado para operar en esta empresa.';
    end if;

    -- 3.4) Validar bloqueo temporal por 3 intentos fallidos (RN-LOG-08)
    if v_empleado.bloqueado_hasta is not null and v_empleado.bloqueado_hasta > now() then
        raise exception 'Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en % minutos.',
            greatest(1, ceil(extract(epoch from (v_empleado.bloqueado_hasta - now())) / 60));
    end if;

    -- 3.5) Validación de contraseña para DNI y CÓDIGO
    if p_metodo in ('CODIGO', 'DNI') then
        if v_empleado.password_hash is null
           or p_password is null
           or v_empleado.password_hash <> crypt(p_password::text, v_empleado.password_hash) then
            
            v_intentos_actuales := coalesce(v_empleado.intentos_fallidos, 0) + 1;

            update empleados emp
            set intentos_fallidos = v_intentos_actuales,
                bloqueado_hasta = case 
                    when v_intentos_actuales >= 3 then now() + interval '15 minutes' 
                    else null 
                end
            where emp.id_empleado = v_empleado.id_empleado;

            insert into auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
            values (v_empleado.id_empleado, p_id_empresa, 'LOGIN_FALLIDO', p_ip, p_pc, 
                    'Contraseña incorrecta. Intento ' || v_intentos_actuales || ' de 3.');

            if v_intentos_actuales >= 3 then
                raise exception 'Ha superado el límite de 3 intentos fallidos. Cuenta bloqueada por 15 minutos.';
            else
                raise exception 'Contraseña incorrecta. Intento % de 3.', v_intentos_actuales;
            end if;
        end if;
    end if;

    -- 3.6) Restablecer contador de intentos tras contraseña correcta
    update empleados emp
    set intentos_fallidos = 0,
        bloqueado_hasta = null
    where emp.id_empleado = v_empleado.id_empleado;

    -- 3.7) Reingreso transparente: cerrar sesiones previas huérfanas (RN-LOG-07)
    if exists (select 1 from sesiones s where s.id_empleado = v_empleado.id_empleado and s.activa = true) then
        update sesiones s
        set activa = false, fecha_logout = now(), updated_at = now()
        where s.id_empleado = v_empleado.id_empleado and s.activa = true;

        insert into auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
        values (v_empleado.id_empleado, p_id_empresa, 'REINGRESO_CIERRE_PREVIO', p_ip, p_pc, 
                'Sesión anterior cerrada automáticamente por nuevo ingreso.');
    end if;

    -- 3.8) Insertar nueva sesión vinculada a la empresa
    insert into sesiones (id_empleado, id_empresa, id_sucursal, ip_address, nombre_pc)
    values (v_empleado.id_empleado, p_id_empresa, null, p_ip, p_pc)
    returning sesiones.id_sesion, sesiones.token into v_id_sesion, v_token;

    -- 3.9) Auditoría de login exitoso
    insert into auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
    values (v_empleado.id_empleado, p_id_empresa, 'LOGIN_EXITOSO', p_ip, p_pc, 'Inicio de sesión completado.');

    return query
        select v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
               v_empleado.apellidos, v_empleado.rol, p_id_empresa, v_empresa_nombre, v_empleado.foto_url,
               v_empresa_logo;
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- ----------------------------------------------------------------------------
-- 3.4) CONTEXTO DE SESION Y SUCURSAL
-- ----------------------------------------------------------------------------
alter table sesiones alter column id_sucursal drop not null;

drop function if exists fn_sesion_actual(uuid);
create or replace function fn_sesion_actual(p_token uuid)
returns table (
    id_sesion       bigint,
    id_empleado     bigint,
    nombres         varchar,
    apellidos       varchar,
    rol             rol_empleado,
    id_sucursal     bigint,
    nombre_sucursal varchar,
    id_empresa      bigint,
    nombre_empresa  varchar,
    foto_url        text,
    theme_slug      varchar,
    logo_url        text
) as $$
begin
    return query
    select s.id_sesion, e.id_empleado, e.nombres, e.apellidos, e.rol,
           s.id_sucursal, su.nombre, s.id_empresa, em.razon_social, e.foto_url,
           st.theme_slug, em.logo_url
    from sesiones s
    join empleados e on e.id_empleado = s.id_empleado
    join empresas em on em.id_empresa = s.id_empresa
    left join sucursales su on su.id_sucursal = s.id_sucursal
    left join sucursal_thema st on st.sucursal_id = s.id_sucursal
    where s.token = p_token
      and s.activa = true
      and e.activo = true;

    if not found then
        raise exception 'Token invalido, sesion cerrada o empleado inactivo.';
    end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Devuelve solamente las sucursales de la empresa elegida
create or replace function fn_sucursales_por_token(p_token uuid)
returns table (id_sucursal bigint, nombre varchar, direccion varchar) as $$
declare
    v_empleado  bigint;
    v_empresa   bigint;
    v_rol       rol_empleado;
begin
    select s.id_empleado, s.id_empresa, e.rol 
    into v_empleado, v_empresa, v_rol
    from sesiones s
    join empleados e on e.id_empleado = s.id_empleado
    where s.token = p_token and s.activa = true;

    if v_empleado is null then
        raise exception 'Token inválido o sesión cerrada.';
    end if;

    if v_rol = 'ADMIN' then
        return query
        select su.id_sucursal, su.nombre, su.direccion
        from sucursales su
        where su.id_empresa = v_empresa
          and su.activo = true
        order by su.nombre asc;
    else
        return query
        select su.id_sucursal, su.nombre, su.direccion
        from empleado_sucursal es
        join sucursales su on su.id_sucursal = es.id_sucursal
        where es.id_empleado = v_empleado
          and su.id_empresa = v_empresa
          and es.activo = true
          and su.activo = true
        order by su.nombre asc;
    end if;
end;
$$ language plpgsql security definer set search_path = public;

-- Guarda la sucursal elegida validando que pertenezca a la empresa de la sesión
create or replace function sp_seleccionar_sucursal(
    p_token       uuid,
    p_id_sucursal bigint
) returns void as $$
declare
    v_empleado  bigint;
    v_empresa   bigint;
    v_rol       rol_empleado;
begin
    select s.id_empleado, s.id_empresa, e.rol 
    into v_empleado, v_empresa, v_rol
    from sesiones s
    join empleados e on e.id_empleado = s.id_empleado
    where s.token = p_token and s.activa = true;

    if v_empleado is null then
        raise exception 'Token inválido o sesión inactiva.';
    end if;

    if not exists (
        select 1 from sucursales
        where id_sucursal = p_id_sucursal
          and id_empresa = v_empresa
          and activo = true
    ) then
        raise exception 'La sucursal seleccionada no pertenece a la empresa de su sesión o se encuentra inactiva.';
    end if;

    if v_rol <> 'ADMIN' then
        if not exists (
            select 1 from empleado_sucursal
            where id_empleado = v_empleado
              and id_sucursal = p_id_sucursal
              and activo = true
        ) then
            raise exception 'No tiene autorización asignada para la sucursal seleccionada.';
        end if;
    end if;

    update sesiones
    set id_sucursal = p_id_sucursal
    where token = p_token and activa = true;

    update empleados
    set sucursal_actual_id = p_id_sucursal
    where id_empleado = v_empleado;
end;
$$ language plpgsql security definer set search_path = public;


-- ----------------------------------------------------------------------------
-- 4) VALIDAR TOKEN: función "guardia" que usan las demás funciones
-- ----------------------------------------------------------------------------
create or replace function fn_validar_token(p_token uuid)
returns table (id_empleado bigint, id_sucursal bigint, id_sesion bigint) as $$
declare
    v_empleado bigint;
    v_sucursal bigint;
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
    v_empleado bigint;
    v_sucursal bigint;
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
GRANT EXECUTE ON FUNCTION fn_empresas_login() to anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar) to anon, authenticated;

GRANT EXECUTE ON FUNCTION sp_logout_empleado(uuid) to anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_marcar_asistencia_app(uuid, tipo_marcacion, metodo_marcacion) to anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_sesion_actual(uuid) to anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_sucursales_por_token(uuid) to anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_seleccionar_sucursal(uuid, bigint) to anon, authenticated;

-- Funciones que NO se otorgan a "anon" a propósito (quedan solo para uso
-- interno/administrativo, por ejemplo desde un panel con más privilegios):
--   sp_set_password, sp_registrar_marcacion, sp_logout_empleado(bigint),
--   fn_validar_token, cualquier función que reciba id_empleado "a mano".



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
    id_opcion   bigint generated always as identity primary key,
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
    id_rol_menu_opcion  bigint generated always as identity primary key,
    rol                 rol_empleado not null,
    id_opcion bigint not null references menu_opciones(id_opcion) on delete cascade,
    puede_editar        boolean not null default false, -- ver vs. ver+editar
    created_at          timestamp not null default now(),
    unique (rol, id_opcion)
);
comment on table rol_menu_opcion is 'Qué opciones de menú puede ver (y editar) cada rol. Es el "empleado_sucursal" pero para roles.';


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
    v_empleado bigint;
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
    v_empleado bigint;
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
    p_id_permiso bigint,
    p_estado      estado_permiso   -- 'APROBADO' o 'RECHAZADO'
) returns void as $$
declare
    v_empleado bigint;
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
GRANT EXECUTE ON FUNCTION fn_menu_por_token(uuid) to anon;
GRANT EXECUTE ON FUNCTION fn_tiene_permiso(uuid, varchar) to anon;
GRANT EXECUTE ON FUNCTION sp_aprobar_permiso(uuid, bigint, estado_permiso) to anon;

-- fn_menu_por_rol NO se otorga a anon: es una función interna que usa
-- fn_menu_por_token; no necesita ser llamada directamente desde el navegador.


-- ============================================================================
-- 8) FUNCIONES PARA EL MÓDULO CRUD DE EMPLEADOS (Seguridad RLS activa)
-- ============================================================================

-- 8.1) Listar empleados de la empresa del llamante (con todos sus campos)
drop function if exists fn_listar_empleados_por_token(uuid);
create or replace function fn_listar_empleados_por_token(p_token uuid)
returns table (
    id_empleado bigint,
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
    v_empleado_caller bigint;
    v_empresa_caller bigint;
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
    p_id_empleado bigint, -- Si es NULL, se genera uno nuevo (INSERT)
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
) RETURNS BIGINT as $$
declare
    v_empleado_caller bigint;
    v_empresa_caller bigint;
    v_rol_caller      rol_empleado;
    v_id_retorno bigint;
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
    p_id_empleado bigint
) returns void as $$
declare
    v_empleado_caller bigint;
    v_empresa_caller bigint;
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
    p_id_empleado bigint,
    p_sucursales bigint[]
) returns void as $$
declare
    v_empleado_caller bigint;
    v_empresa_caller bigint;
    v_rol_caller      rol_empleado;
    v_sucursal_id bigint;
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
create or replace function fn_listar_sucursales_empleado(p_token uuid, p_id_empleado bigint)
returns table (id_sucursal bigint) as $$
declare
    v_empleado_caller bigint;
    v_empresa_caller bigint;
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
GRANT EXECUTE ON FUNCTION fn_listar_empleados_por_token(uuid) to anon;
GRANT EXECUTE ON FUNCTION sp_guardar_empleado(uuid, bigint, varchar, varchar, tipo_documento, varchar, varchar, rol_empleado, boolean, varchar, date, character, varchar, varchar, varchar, varchar, date, date, numeric, text) to anon;
GRANT EXECUTE ON FUNCTION sp_desactivar_empleado(uuid, bigint) to anon;
GRANT EXECUTE ON FUNCTION sp_asignar_sucursales_empleado(uuid, bigint, bigint[]) to anon;
GRANT EXECUTE ON FUNCTION fn_listar_sucursales_empleado(uuid, bigint) to anon;

-- Agrupamiento de Opciones en el Sidebar
-- Para organizar el menú en grupos, necesitamos agregar una relación de parentesco (Padre-Hijo). 
-- 
-- 1. Agregar columna id_padre
ALTER TABLE menu_opciones ADD COLUMN id_padre bigint REFERENCES menu_opciones(id_opcion) ON DELETE SET NULL;

-- 2. Insertar grupos cabecera (orden 10 y 20 respectivamente)
insert into menu_opciones (id_opcion, codigo, nombre, ruta, icono, orden) overriding system value values
(11, 'GRUPO_ADMIN', 'Administración', '', 'Building2', 10),
(12, 'GRUPO_OPER',  'Operaciones',    '', 'Fingerprint', 20);

-- 3. Asignar los hijos a sus respectivos grupos
-- Hijos de Administración: Empresas, Sucursales, Empleados, Usuarios y Roles
UPDATE menu_opciones SET id_padre = 11 
WHERE codigo IN ('EMPRESAS', 'SUCURSALES', 'EMPLEADOS', 'USUARIOS_ROLES');

-- Hijos de Operaciones: Asistencia, Permisos, Pagos, Reportes
UPDATE menu_opciones SET id_padre = 12 
WHERE codigo IN ('ASISTENCIA', 'PERMISOS', 'PAGOS', 'REPORTES');

-- 4. Dar permisos a los roles sobre los grupos cabecera
-- ADMIN ve ambos grupos
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('ADMIN', 11, false),
('ADMIN', 12, false);

-- SUPERVISOR ve el grupo Operaciones y el grupo Administración (ya que tiene empleados)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('SUPERVISOR', 11, false),
('SUPERVISOR', 12, false);

-- OPERADOR ve el grupo Operaciones (donde tiene asistencia y permisos)
INSERT INTO rol_menu_opcion (rol, id_opcion, puede_editar) VALUES
('OPERADOR', 12, false);


-- 5. Actualizar funciones RPC para retornar id_opcion e id_padre
drop function if exists fn_menu_por_rol(rol_empleado);
CREATE OR REPLACE FUNCTION fn_menu_por_rol(p_rol rol_empleado)
RETURNS TABLE (
    id_opcion bigint,
    id_padre bigint,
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

drop function if exists fn_menu_por_token(uuid);
CREATE OR REPLACE FUNCTION fn_menu_por_token(p_token uuid)
RETURNS TABLE (
    id_opcion bigint,
    id_padre bigint,
    codigo VARCHAR,
    nombre VARCHAR,
    ruta VARCHAR,
    icono VARCHAR,
    orden INT,
    puede_editar BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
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
    id_opcion bigint,
    id_padre bigint,
    codigo VARCHAR,
    nombre VARCHAR,
    ruta VARCHAR,
    icono VARCHAR,
    orden INT,
    activo BOOLEAN,
    roles TEXT[]
) AS $$
DECLARE
    v_empleado bigint;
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
    p_id_opcion bigint, -- Si es NULL crea una nueva opción
    p_codigo        VARCHAR,
    p_nombre        VARCHAR,
    p_ruta          VARCHAR,
    p_icono         VARCHAR,
    p_orden         INT,
    p_activo        BOOLEAN,
    p_id_padre bigint,
    p_roles         TEXT[] -- Array de roles a asociar
) RETURNS BIGINT AS $$
DECLARE
    v_empleado bigint;
    v_rol         rol_empleado;
    v_id_retorno bigint;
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

GRANT EXECUTE ON FUNCTION sp_guardar_opcion_menu(UUID, bigint, VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT, BOOLEAN, bigint, TEXT[]) TO anon;


-- 9.3) Eliminar opción de menú de forma segura
CREATE OR REPLACE FUNCTION sp_eliminar_opcion_menu(
    p_token     UUID,
    p_id_opcion bigint
) RETURNS BOOLEAN AS $$
DECLARE
    v_empleado bigint;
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

GRANT EXECUTE ON FUNCTION sp_eliminar_opcion_menu(UUID, bigint) TO anon;


-- ----------------------------------------------------------------------------
-- 10) LISTAR TODAS LAS SUCURSALES DE LA EMPRESA (ADMIN / SUPERVISOR)
-- ----------------------------------------------------------------------------
-- Devuelve todas las sucursales pertenecientes a la empresa del usuario que
-- posee el token, siempre que estén activas.
CREATE OR REPLACE FUNCTION fn_listar_todas_sucursales_por_token(p_token UUID)
RETURNS TABLE (
    id_sucursal bigint,
    nombre VARCHAR,
    direccion VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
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
    id_sucursal bigint,
    codigo VARCHAR(10),
    nombre VARCHAR,
    direccion VARCHAR,
    telefono VARCHAR,
    activo BOOLEAN,
    creado_por VARCHAR,
    actualizado_por VARCHAR,
    theme_slug VARCHAR
) AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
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
           (u.codigo_empleado)::VARCHAR AS actualizado_por,
           st.theme_slug::VARCHAR AS theme_slug
    FROM sucursales su
    LEFT JOIN empleados c on su.created_by = c.id_empleado
    LEFT JOIN empleados u on su.updated_by = u.id_empleado
    LEFT JOIN sucursal_thema st on st.sucursal_id = su.id_sucursal
    WHERE su.id_empresa = v_empresa
    ORDER BY su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION fn_listar_sucursales_crud(UUID) TO anon;

-- A2) Asignar tema a sucursal de forma segura
CREATE OR REPLACE FUNCTION sp_asignar_tema_sucursal(
    p_token UUID,
    p_id_sucursal bigint,
    p_theme_slug VARCHAR
) RETURNS BOOLEAN AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
    v_rol      rol_empleado;
BEGIN
    -- Validamos sesión del llamante
    SELECT f.id_empleado INTO v_empleado FROM fn_validar_token(p_token) f;
    SELECT e.id_empresa, e.rol INTO v_empresa, v_rol FROM empleados e WHERE e.id_empleado = v_empleado;

    -- Validamos rol de administrador/supervisor
    IF v_rol NOT IN ('ADMIN', 'SUPERVISOR') THEN
        RAISE EXCEPTION 'No tiene permisos para asignar temas a las sucursales';
    END IF;

    -- Validar que la sucursal pertenece a la empresa
    IF NOT EXISTS (SELECT 1 FROM sucursales WHERE id_sucursal = p_id_sucursal AND id_empresa = v_empresa) THEN
        RAISE EXCEPTION 'Sucursal no encontrada o no pertenece a la empresa';
    END IF;

    -- Guardar o eliminar el tema
    IF p_theme_slug IS NULL OR p_theme_slug = '' THEN
        DELETE FROM sucursal_thema WHERE sucursal_id = p_id_sucursal AND empresa_id = v_empresa;
    ELSE
        INSERT INTO sucursal_thema (empresa_id, sucursal_id, theme_slug)
        VALUES (v_empresa, p_id_sucursal, p_theme_slug)
        ON CONFLICT (empresa_id, sucursal_id) DO UPDATE
        SET theme_slug = EXCLUDED.theme_slug,
            updated_at = now();
    END IF;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION sp_asignar_tema_sucursal(UUID, bigint, VARCHAR) TO anon;


-- B) Guardar (Insert/Update) sucursal segura
CREATE OR REPLACE FUNCTION sp_guardar_sucursal(
    p_token       UUID,
    p_id_sucursal bigint, -- Si es NULL es INSERT, sino UPDATE
    p_codigo      VARCHAR(10),
    p_nombre      VARCHAR,
    p_direccion   VARCHAR,
    p_telefono    VARCHAR,
    p_activo      BOOLEAN
) RETURNS BIGINT AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
    v_rol        rol_empleado;
    v_id_retorno bigint;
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

GRANT EXECUTE ON FUNCTION sp_guardar_sucursal(UUID, bigint, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) TO anon;


-- C) Desactivar sucursal (Eliminación lógica)
CREATE OR REPLACE FUNCTION sp_desactivar_sucursal(
    p_token         UUID,
    p_id_sucursal bigint
) RETURNS VOID AS $$
DECLARE
    v_empleado bigint;
    v_empresa bigint;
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

GRANT EXECUTE ON FUNCTION sp_desactivar_sucursal(UUID, bigint) TO anon;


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
    id_empresa bigint,
    razon_social VARCHAR(150),
    ruc VARCHAR(20),
    direccion VARCHAR(200),
    telefono VARCHAR(20),
    email VARCHAR(100),
    activo BOOLEAN
) AS $$
DECLARE
    v_empleado bigint;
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
    p_id_empresa bigint,
    p_razon_social  VARCHAR,
    p_ruc           VARCHAR,
    p_direccion     VARCHAR,
    p_telefono      VARCHAR,
    p_email         VARCHAR,
    p_activo        BOOLEAN
) RETURNS BIGINT AS $$
DECLARE
    v_empleado bigint;
    v_rol        rol_empleado;
    v_id_retorno bigint;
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
    p_id_empresa bigint
) RETURNS VOID AS $$
DECLARE
    v_empleado bigint;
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
GRANT EXECUTE ON FUNCTION sp_guardar_empresa(UUID, bigint, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) TO anon;
GRANT EXECUTE ON FUNCTION sp_desactivar_empresa(UUID, bigint) TO anon;

