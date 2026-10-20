-- ============================================================================
-- FIX: Habilitar pgcrypto, corregir search_path y desambiguar id_empleado
-- Errores corregidos:
-- 1. "function crypt(character varying, text) does not exist" (42883)
-- 2. "column reference id_empleado is ambiguous" (42702)
-- ============================================================================

-- 1. Asegurar la extensión pgcrypto en el esquema extensions de Supabase
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Otorgar permisos de uso en el esquema extensions
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

-- 1.1 Asegurar columna updated_at en sesiones si no existiera
ALTER TABLE sesiones ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now();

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

-- 3. Corregir sp_login_empleado con variable_conflict y alias explícitos en tablas
CREATE OR REPLACE FUNCTION sp_login_empleado(
    p_id_empresa      bigint,           -- Empresa seleccionada en el formulario inicial
    p_identificador   varchar,          -- DNI, código o huella_id
    p_metodo          metodo_marcacion, -- 'CODIGO' | 'DNI' | 'HUELLA'
    p_ip              varchar,
    p_pc              varchar,
    p_password        varchar DEFAULT NULL
) RETURNS TABLE (
    id_sesion      bigint,
    token          uuid,
    id_empleado    bigint,
    nombres        varchar,
    apellidos      varchar,
    rol            rol_empleado,
    id_empresa     bigint,
    nombre_empresa varchar,
    foto_url       text
) AS $$
#variable_conflict use_column
DECLARE
    v_empleado            empleados%ROWTYPE;
    v_id_sesion           bigint;
    v_token               uuid;
    v_empresa_nombre      varchar(150);
    v_intentos_actuales   int;
BEGIN
    -- 3.1 Validar que la empresa seleccionada exista y se encuentre activa
    SELECT emp.razon_social INTO v_empresa_nombre
    FROM empresas emp
    WHERE emp.id_empresa = p_id_empresa AND emp.activo = true;

    IF v_empresa_nombre IS NULL THEN
        RAISE EXCEPTION 'La empresa seleccionada no existe o no se encuentra activa.';
    END IF;

    -- 3.2 Buscar al empleado en el contexto estricto de la empresa elegida (RN-NAT-05)
    IF p_metodo = 'CODIGO' THEN
        SELECT emp.* INTO v_empleado FROM empleados emp
        WHERE emp.id_empresa = p_id_empresa
          AND emp.codigo_empleado = p_identificador
          AND emp.activo = true;
    ELSIF p_metodo = 'DNI' THEN
        SELECT emp.* INTO v_empleado FROM empleados emp
        WHERE emp.id_empresa = p_id_empresa
          AND emp.numero_documento = p_identificador
          AND emp.activo = true;
    ELSIF p_metodo = 'HUELLA' THEN
        SELECT emp.* INTO v_empleado FROM empleados emp
        WHERE emp.id_empresa = p_id_empresa
          AND emp.huella_id = p_identificador
          AND emp.activo = true;
    END IF;

    -- Si no existe o no está activo en la empresa elegida
    IF v_empleado.id_empleado IS NULL THEN
        RAISE EXCEPTION 'Credenciales inválidas o el usuario no está autorizado para operar en esta empresa.';
    END IF;

    -- 3.4 Comprobar si la cuenta se encuentra temporalmente bloqueada por intentos fallidos
    IF v_empleado.bloqueado_hasta IS NOT NULL AND v_empleado.bloqueado_hasta > now() THEN
        RAISE EXCEPTION 'Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en % minutos.',
            GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_empleado.bloqueado_hasta - now())) / 60));
    END IF;

    -- 3.5 Validación de contraseña (para DNI y CÓDIGO)
    IF p_metodo IN ('CODIGO', 'DNI') THEN
        IF v_empleado.password_hash IS NULL
           OR p_password IS NULL
           OR v_empleado.password_hash <> crypt(p_password::text, v_empleado.password_hash) THEN
            
            -- Calcular intentos fallidos
            v_intentos_actuales := COALESCE(v_empleado.intentos_fallidos, 0) + 1;

            UPDATE empleados emp
            SET intentos_fallidos = v_intentos_actuales,
                bloqueado_hasta = CASE 
                    WHEN v_intentos_actuales >= 3 THEN now() + interval '15 minutes' 
                    ELSE NULL 
                END
            WHERE emp.id_empleado = v_empleado.id_empleado;

            -- Registrar intento fallido en auditoría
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

    -- 3.6 Login exitoso: restablecer intentos fallidos
    UPDATE empleados emp
    SET intentos_fallidos = 0,
        bloqueado_hasta = NULL
    WHERE emp.id_empleado = v_empleado.id_empleado;

    -- 3.7 Reingreso transparente: cerrar sesiones previas huérfanas
    IF EXISTS (SELECT 1 FROM sesiones s WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true) THEN
        UPDATE sesiones s
        SET activa = false, fecha_logout = now(), updated_at = now()
        WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true;

        INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
        VALUES (v_empleado.id_empleado, p_id_empresa, 'REINGRESO_CIERRE_PREVIO', p_ip, p_pc, 
                'Sesión anterior cerrada automáticamente por nuevo ingreso.');
    END IF;

    -- 3.8 Insertar nueva sesión vinculada a la empresa
    INSERT INTO sesiones (id_empleado, id_empresa, id_sucursal, ip_address, nombre_pc)
    VALUES (v_empleado.id_empleado, p_id_empresa, NULL, p_ip, p_pc)
    RETURNING sesiones.id_sesion, sesiones.token INTO v_id_sesion, v_token;

    -- 3.9 Auditoría de login exitoso
    INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
    VALUES (v_empleado.id_empleado, p_id_empresa, 'LOGIN_EXITOSO', p_ip, p_pc, 'Inicio de sesión completado.');

    RETURN QUERY
    SELECT v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
           v_empleado.apellidos, v_empleado.rol, p_id_empresa, v_empresa_nombre, v_empleado.foto_url;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

COMMENT ON FUNCTION sp_login_empleado IS 'Valida credenciales según p_id_empresa con soporte bcrypt pgcrypto, variable_conflict y alias explícitos.';
