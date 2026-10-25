-- ============================================================================
-- crud_autenticacion.sql
-- Módulo: Autenticación Multi-Tenant, Sesiones y Seguridad
-- Códigos de Módulo: MOD-01
-- Procedimientos almacenados y funciones SQL organizados por módulo.
-- Generado automáticamente con preservación de la versión más reciente.
-- ============================================================================

-- ============================================================================
-- fn_empresas_login (Fuente: fase1_login_multitenant_empresa.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 3. Función Pública para Listar Empresas Activas en el Login (Pre-Login)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_empresas_login()
RETURNS TABLE (
    id_empresa    bigint,
    razon_social  varchar,
    ruc           varchar,
    logo_url      text
) AS $$
BEGIN
    RETURN QUERY
    SELECT e.id_empresa, e.razon_social, e.ruc, e.logo_url
    FROM empresas e
    WHERE e.activo = true
    ORDER BY e.razon_social ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_empresas_login IS 'Lista empresas activas para alimentar el selector previo en la pantalla de Login.';

-- ============================================================================
-- sp_login_empleado (Fuente: actualizar_logo_empresa_sidebar.sql)
-- ============================================================================
-- 1) Dropear versiones anteriores de sp_login_empleado para actualizar tipo de retorno
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar);
CREATE OR REPLACE FUNCTION sp_login_empleado(
    p_id_empresa      bigint,           -- Empresa seleccionada en el login (RN-LOG-01)
    p_identificador   varchar,          -- codigo_empleado, numero_documento o huella_id
    p_metodo          metodo_marcacion, -- 'CODIGO' | 'DNI' | 'HUELLA'
    p_ip              varchar,
    p_pc              varchar,
    p_password        varchar default null  -- obligatorio solo para CODIGO/DNI
) RETURNS TABLE (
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
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado            empleados%rowtype;
    v_id_sesion           bigint;
    v_token               uuid;
    v_empresa_nombre      varchar(150);
    v_empresa_logo        text;
    v_intentos_actuales   int;
BEGIN
    -- 1.1) Validar que la empresa seleccionada exista y se encuentre activa
    SELECT razon_social, logo_url INTO v_empresa_nombre, v_empresa_logo
    FROM empresas
    WHERE empresas.id_empresa = p_id_empresa AND empresas.activo = true;

    IF v_empresa_nombre IS NULL THEN
        RAISE EXCEPTION 'La empresa seleccionada no existe o no se encuentra activa.';
    END IF;

    -- 1.2) Buscar al empleado en el contexto estricto de la empresa elegida
    IF p_metodo = 'CODIGO' THEN
        SELECT * INTO v_empleado FROM empleados
        WHERE empleados.id_empresa = p_id_empresa
          AND empleados.codigo_empleado = p_identificador
          AND empleados.activo = true;
    ELSIF p_metodo = 'DNI' THEN
        SELECT * INTO v_empleado FROM empleados
        WHERE empleados.id_empresa = p_id_empresa
          AND empleados.numero_documento = p_identificador
          AND empleados.activo = true;
    ELSIF p_metodo = 'HUELLA' THEN
        SELECT * INTO v_empleado FROM empleados
        WHERE empleados.id_empresa = p_id_empresa
          AND empleados.huella_id = p_identificador
          AND empleados.activo = true;
    END IF;

    -- Si no existe o no está activo en la empresa elegida (RN-NAT-05)
    IF v_empleado.id_empleado IS NULL THEN
        RAISE EXCEPTION 'Credenciales inválidas o el usuario no está autorizado para operar en esta empresa.';
    END IF;

    -- 1.3) Validar bloqueo temporal por 3 intentos fallidos (RN-LOG-08)
    IF v_empleado.bloqueado_hasta IS NOT NULL AND v_empleado.bloqueado_hasta > now() THEN
        RAISE EXCEPTION 'Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en % minutos.',
            greatest(1, ceil(extract(epoch from (v_empleado.bloqueado_hasta - now())) / 60));
    END IF;

    -- 1.4) Validación de contraseña para DNI y CÓDIGO
    IF p_metodo IN ('CODIGO', 'DNI') THEN
        IF v_empleado.password_hash IS NULL
           OR p_password IS NULL
           OR v_empleado.password_hash <> crypt(p_password::text, v_empleado.password_hash) THEN
            
            v_intentos_actuales := coalesce(v_empleado.intentos_fallidos, 0) + 1;

            UPDATE empleados emp
            SET intentos_fallidos = v_intentos_actuales,
                bloqueado_hasta = CASE 
                    WHEN v_intentos_actuales >= 3 THEN now() + interval '15 minutes' 
                    ELSE null 
                END
            WHERE emp.id_empleado = v_empleado.id_empleado;

            INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
            VALUES (v_empleado.id_empleado, p_id_empresa, 'LOGIN_FALLIDO', p_ip, p_pc, 
                    'Contraseña incorrecta. Intento ' || v_intentos_actuales || ' de 3.');

            IF v_intentos_actuales >= 3 THEN
                RAISE EXCEPTION 'Ha superado el límite de 3 intentos fallidos. Cuenta bloqueada por 15 minutos.';
            ELSE
                RAISE EXCEPTION 'Contraseña incorrecta. Intento % de 3.', v_intentos_actuales;
            END IF;
        END IF;
    END IF;

    -- 1.5) Restablecer contador de intentos tras contraseña correcta
    UPDATE empleados emp
    SET intentos_fallidos = 0,
        bloqueado_hasta = null
    WHERE emp.id_empleado = v_empleado.id_empleado;

    -- 1.6) Reingreso transparente: cerrar sesiones previas huérfanas (RN-LOG-07)
    IF EXISTS (SELECT 1 FROM sesiones s WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true) THEN
        UPDATE sesiones s
        SET activa = false, fecha_logout = now(), updated_at = now()
        WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true;

        INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
        VALUES (v_empleado.id_empleado, p_id_empresa, 'REINGRESO_CIERRE_PREVIO', p_ip, p_pc, 
                'Sesión anterior cerrada automáticamente por nuevo ingreso.');
    END IF;

    -- 1.7) Insertar nueva sesión vinculada a la empresa
    INSERT INTO sesiones (id_empleado, id_empresa, id_sucursal, ip_address, nombre_pc)
    VALUES (v_empleado.id_empleado, p_id_empresa, null, p_ip, p_pc)
    RETURNING sesiones.id_sesion, sesiones.token INTO v_id_sesion, v_token;

    -- 1.8) Auditoría de login exitoso
    INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
    VALUES (v_empleado.id_empleado, p_id_empresa, 'LOGIN_EXITOSO', p_ip, p_pc, 'Inicio de sesión completado.');

    RETURN QUERY
        SELECT v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
               v_empleado.apellidos, v_empleado.rol, p_id_empresa, v_empresa_nombre, v_empleado.foto_url,
               v_empresa_logo;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- ============================================================================
-- fn_sucursales_por_token (Fuente: fase1_login_multitenant_empresa.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 6. Función de Sucursales Filtradas por la Empresa de la Sesión
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_sucursales_por_token(p_token uuid)
RETURNS TABLE (
    id_sucursal  bigint,
    nombre       varchar,
    direccion    varchar
) AS $$
DECLARE
    v_empleado  bigint;
    v_empresa   bigint;
    v_rol       rol_empleado;
BEGIN
    SELECT s.id_empleado, s.id_empresa, e.rol 
    INTO v_empleado, v_empresa, v_rol
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token inválido o sesión cerrada.';
    END IF;

    -- Si es ADMIN, tiene acceso a todas las sucursales de la empresa de su sesión
    IF v_rol = 'ADMIN' THEN
        RETURN QUERY
        SELECT su.id_sucursal, su.nombre, su.direccion
        FROM sucursales su
        WHERE su.id_empresa = v_empresa
          AND su.activo = true
        ORDER BY su.nombre ASC;
    ELSE
        -- Si es Operador/Cajero, solo ve las sucursales asignadas de ESA empresa
        RETURN QUERY
        SELECT su.id_sucursal, su.nombre, su.direccion
        FROM empleado_sucursal es
        JOIN sucursales su ON su.id_sucursal = es.id_sucursal
        WHERE es.id_empleado = v_empleado
          AND su.id_empresa = v_empresa
          AND es.activo = true
          AND su.activo = true
        ORDER BY su.nombre ASC;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_sucursales_por_token IS 'Devuelve sucursales activas asignadas pertenecientes exclusivamente a la empresa de la sesión.';

-- ============================================================================
-- sp_seleccionar_sucursal (Fuente: fase1_login_multitenant_empresa.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 7. Selección de Sucursal con Validación de Empresa
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_seleccionar_sucursal(
    p_token       uuid,
    p_id_sucursal bigint
) RETURNS VOID AS $$
DECLARE
    v_empleado  bigint;
    v_empresa   bigint;
    v_rol       rol_empleado;
BEGIN
    SELECT s.id_empleado, s.id_empresa, e.rol 
    INTO v_empleado, v_empresa, v_rol
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token inválido o sesión inactiva.';
    END IF;

    -- Validar que la sucursal exista y pertenezca a la empresa de la sesión
    IF NOT EXISTS (
        SELECT 1 FROM sucursales
        WHERE id_sucursal = p_id_sucursal
          AND id_empresa = v_empresa
          AND activo = true
    ) THEN
        RAISE EXCEPTION 'La sucursal seleccionada no pertenece a la empresa de su sesión o se encuentra inactiva.';
    END IF;

    -- Si no es ADMIN, validar asignación específica
    IF v_rol <> 'ADMIN' THEN
        IF NOT EXISTS (
            SELECT 1 FROM empleado_sucursal
            WHERE id_empleado = v_empleado
              AND id_sucursal = p_id_sucursal
              AND activo = true
        ) THEN
            RAISE EXCEPTION 'No cuenta con autorización para operar en la sucursal seleccionada.';
        END IF;
    END IF;

    -- Actualizar sucursal en sesión
    UPDATE sesiones
    SET id_sucursal = p_id_sucursal
    WHERE token = p_token AND activa = true;

    -- Guardar sucursal actual en el perfil del empleado
    UPDATE empleados
    SET sucursal_actual_id = p_id_sucursal
    WHERE id_empleado = v_empleado;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- fn_sesion_actual (Fuente: actualizar_logo_empresa_sidebar.sql)
-- ============================================================================
-- 2) Dropear y recrear fn_sesion_actual para incluir logo_url
DROP FUNCTION IF EXISTS fn_sesion_actual(uuid);
CREATE OR REPLACE FUNCTION fn_sesion_actual(p_token uuid)
RETURNS TABLE (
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
) AS $$
BEGIN
    RETURN QUERY
    SELECT s.id_sesion, e.id_empleado, e.nombres, e.apellidos, e.rol,
           s.id_sucursal, su.nombre, s.id_empresa, em.razon_social, e.foto_url,
           st.theme_slug, em.logo_url
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    JOIN empresas em ON em.id_empresa = s.id_empresa
    LEFT JOIN sucursales su ON su.id_sucursal = s.id_sucursal
    LEFT JOIN sucursal_thema st ON st.sucursal_id = s.id_sucursal
    WHERE s.token = p_token
      AND s.activa = true
      AND e.activo = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Token invalido, sesion cerrada o empleado inactivo.';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- fn_validar_token (Fuente: fase2_unificacion_token_sesion.sql)
-- ============================================================================
-- 3. Actualización de fn_validar_token con id_empresa
-- Retorna el cuarteto de contexto: (id_empleado, id_sucursal, id_sesion, id_empresa)
-- Directamente extraído de la sesión activa autenticada.
DROP FUNCTION IF EXISTS fn_validar_token(uuid);
CREATE OR REPLACE FUNCTION fn_validar_token(p_token uuid)
RETURNS TABLE (
    id_empleado bigint,
    id_sucursal bigint,
    id_sesion   bigint,
    id_empresa  bigint
) AS $$
DECLARE
    v_empleado bigint;
    v_sucursal bigint;
    v_sesion   bigint;
    v_empresa  bigint;
BEGIN
    SELECT s.id_empleado, s.id_sucursal, s.id_sesion, s.id_empresa
    INTO v_empleado, v_sucursal, v_sesion, v_empresa
    FROM sesiones s
    WHERE s.token = p_token AND s.activa = true;

    IF v_empleado IS NULL THEN
        RAISE EXCEPTION 'Token invalido o sesion cerrada. Vuelva a iniciar sesion.';
    END IF;

    RETURN QUERY 
    SELECT v_empleado, v_sucursal, v_sesion, v_empresa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_validar_token IS 'Función guardia de sesión: valida el token activo y retorna el contexto completo (id_empleado, id_sucursal, id_sesion, id_empresa).';

-- ============================================================================
-- sp_logout_empleado (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_validar_sesion_unica (Fuente: fase1_login_multitenant_empresa.sql)
-- ============================================================================
-- ----------------------------------------------------------------------------
-- 4. Trigger de Sesión Única (Adaptado para Reingreso Transparente)
-- Cierra sesiones huérfanas en lugar de arrojar excepciones bloqueantes.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_sesion_unica()
RETURNS TRIGGER AS $$
BEGIN
    -- Si el empleado ya tenía sesiones activas previas, las cerramos para permitir el reingreso limpio
    UPDATE sesiones
    SET activa = false, updated_at = now()
    WHERE id_empleado = NEW.id_empleado
      AND activa = true
      AND id_sesion != COALESCE(NEW.id_sesion, 0);

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- fn_marcar_sesion_activa (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_marcar_sesion_inactiva (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- sp_set_password (Fuente: fix_pgcrypto_login.sql)
-- ============================================================================
-- 2. Corregir sp_set_password con search_path = public, extensions
CREATE OR REPLACE FUNCTION sp_set_password(
    p_id_empleado bigint,
    p_password    varchar
) RETURNS void AS $$
BEGIN
    UPDATE empleados emp
    SET password_hash = crypt(p_password::text, gen_salt('bf'))
    WHERE emp.id_empleado = p_id_empleado;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

COMMENT ON FUNCTION sp_set_password IS 'Encripta la contraseña con bcrypt usando pgcrypto bajo search_path = public, extensions.';

-- ============================================================================
-- fn_validar_acceso_sucursal (Fuente: schema_RH.sql)
-- ============================================================================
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

-- ============================================================================
-- fn_empresa_sesion (Fuente: fase2_unificacion_token_sesion.sql)
-- ============================================================================
-- 4. Función utilitaria ligera para obtener exclusivamente la empresa activa de la sesión
CREATE OR REPLACE FUNCTION fn_empresa_sesion(p_token uuid)
RETURNS bigint AS $$
DECLARE
    v_empresa bigint;
BEGIN
    SELECT s.id_empresa INTO v_empresa
    FROM sesiones s
    WHERE s.token = p_token AND s.activa = true;

    IF v_empresa IS NULL THEN
        RAISE EXCEPTION 'Token invalido o sesion cerrada. Vuelva a iniciar sesion.';
    END IF;

    RETURN v_empresa;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION fn_empresa_sesion IS 'Retorna de forma directa el id_empresa vinculado al token de sesión activo.';
