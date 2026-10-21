-- ============================================================================
-- SCRIPT DE MIGRACIÓN: Retorno de logo_url en sp_login_empleado y fn_sesion_actual
-- Permite cargar dinámicamente el logo corporativo de la empresa en el Sidebar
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

-- 3) Permisos de ejecución
GRANT EXECUTE ON FUNCTION sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_sesion_actual(uuid) TO anon, authenticated;
