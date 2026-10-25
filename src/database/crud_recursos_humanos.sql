-- ============================================================================
-- crud_recursos_humanos.sql
-- Módulo: Recursos Humanos (Marcaciones, Asistencia y Permisos)
-- Códigos de Módulo: MOD-17
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- sp_registrar_marcacion (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_marcar_asistencia_app (Fuente: schema_RH.sql)
-- ============================================================================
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
-- fn_dias_laborados (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_dias_no_laborados (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_reporte_asistencia_dia (Fuente: schema_RH.sql)
-- ============================================================================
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
