-- ============================================================================
-- crud_administracion.sql
-- Módulo: Administración Base (Personal, Sucursales, Empresas, Menús y Permisos)
-- Códigos de Módulo: MOD-12, MOD-13
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- fn_listar_empleados_por_token (Fuente: schema_RH.sql)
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

-- ============================================================================
-- sp_guardar_empleado (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_desactivar_empleado (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_asignar_sucursales_empleado (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_listar_sucursales_empleado (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_listar_empresas_crud (Fuente: schema_RH.sql)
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

-- ============================================================================
-- sp_guardar_empresa (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_desactivar_empresa (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_listar_todas_sucursales_por_token (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_listar_sucursales_crud (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_listar_sucursales_crud
-- Lista todas las sucursales de la empresa
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_sucursales_crud(
    p_token UUID
)
RETURNS TABLE (
    id_sucursal bigint,
    codigo VARCHAR,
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- fn_listar_sucursales_activas (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- fn_listar_sucursales_activas
-- Retorna las sucursales activas de la empresa para operaciones (ej. giros/remesas),
-- excluyendo opcionalmente la sucursal indicada o la de la sesión activa.
-- Accesible para todos los roles autenticados de la empresa (ADMIN, SUPERVISOR, CAJERO, OPERADOR).
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_listar_sucursales_activas(
    p_token UUID,
    p_id_sucursal_excluir BIGINT DEFAULT NULL
)
RETURNS TABLE (
    id_sucursal BIGINT,
    nombre VARCHAR,
    direccion VARCHAR
) AS $$
DECLARE
    v_empleado BIGINT;
    v_sucursal_sesion BIGINT;
    v_empresa BIGINT;
    v_excluir BIGINT;
BEGIN
    -- Validamos sesión del llamante obteniendo empleado y sucursal de sesión
    SELECT f.id_empleado, f.id_sucursal 
    INTO v_empleado, v_sucursal_sesion 
    FROM fn_validar_token(p_token) f;

    -- Obtenemos la empresa del empleado
    SELECT e.id_empresa 
    INTO v_empresa 
    FROM empleados e 
    WHERE e.id_empleado = v_empleado AND e.activo = true;

    IF v_empresa IS NULL THEN
        RAISE EXCEPTION 'Empleado no encontrado o inactivo.';
    END IF;

    -- Si no se envió p_id_sucursal_excluir, tomamos la sucursal de la sesión actual
    v_excluir := COALESCE(p_id_sucursal_excluir, v_sucursal_sesion);

    RETURN QUERY
    SELECT su.id_sucursal, su.nombre, su.direccion
    FROM sucursales su
    WHERE su.id_empresa = v_empresa
      AND su.activo = true
      AND (v_excluir IS NULL OR su.id_sucursal <> v_excluir)
    ORDER BY su.nombre;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION fn_listar_sucursales_activas(UUID, BIGINT) TO anon;
GRANT EXECUTE ON FUNCTION fn_listar_sucursales_activas(UUID, BIGINT) TO authenticated;

-- ============================================================================
-- fn_asignar_sucursales_por_rol (Fuente: funciones_remesas.sql)
-- ============================================================================
-- ============================================================================
-- TR_ASIGNAR_SUCURSALES_POR_ROL
-- Asigna o remueve sucursales autom�ticamente al cambiar el rol
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_asignar_sucursales_por_rol()
RETURNS TRIGGER AS $$
BEGIN
    -- Si el rol cambia a ADMIN (o se crea como ADMIN)
    IF NEW.rol = 'ADMIN' THEN
        -- Asignar todas las sucursales activas al empleado (ignorando si ya las tiene)
        INSERT INTO empleado_sucursal (id_empleado, id_sucursal, activo)
        SELECT NEW.id_empleado, id_sucursal, true
        FROM sucursales
        WHERE activo = true
        ON CONFLICT (id_empleado, id_sucursal) DO NOTHING;
    
    -- Si el rol cambia a OPERADOR (y antes no lo era o es nuevo)
    ELSIF NEW.rol = 'OPERADOR' AND (TG_OP = 'INSERT' OR OLD.rol IS DISTINCT FROM 'OPERADOR') THEN
        -- Quitar todas las sucursales asignadas
        DELETE FROM empleado_sucursal 
        WHERE id_empleado = NEW.id_empleado;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- sp_guardar_sucursal (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_desactivar_sucursal (Fuente: schema_RH.sql)
-- ============================================================================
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
-- sp_asignar_tema_sucursal (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_menu_por_rol (Fuente: schema_RH.sql)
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

-- ============================================================================
-- fn_menu_por_token (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_listar_todas_opciones_menu (Fuente: schema_RH.sql)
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

-- ============================================================================
-- sp_guardar_opcion_menu (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_eliminar_opcion_menu (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_tiene_permiso (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_aprobar_permiso (Fuente: schema_RH.sql)
-- ============================================================================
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
