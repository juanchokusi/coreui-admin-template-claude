-- ============================================================================
-- FASE 1: Modelo de Datos y Funciones para Login Multi-Tenant con Selección de Empresa
-- Reglas de Negocio: RN-LOG-01 a RN-LOG-10 (Aislamiento Total Extremo)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Actualización de Columnas y Tablas
-- ----------------------------------------------------------------------------

-- 1.0 Habilitar pgcrypto en el esquema extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

-- 1.1 Agregar logo_url a empresas si no existe
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS logo_url text;

-- 1.2 Agregar control de intentos fallidos y bloqueo temporal a empleados
ALTER TABLE empleados ADD COLUMN IF NOT EXISTS intentos_fallidos int NOT NULL DEFAULT 0;
ALTER TABLE empleados ADD COLUMN IF NOT EXISTS bloqueado_hasta timestamp DEFAULT NULL;

-- 1.3 Agregar id_empresa a sesiones para fijar el contexto de la empresa activa
ALTER TABLE sesiones ADD COLUMN IF NOT EXISTS id_empresa bigint REFERENCES empresas(id_empresa);
ALTER TABLE sesiones ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now();

-- 1.4 Tabla de auditoría de sesiones para trazabilidad estricta
CREATE TABLE IF NOT EXISTS auditoria_sesiones (
    id_auditoria   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empleado    bigint REFERENCES empleados(id_empleado),
    id_empresa     bigint REFERENCES empresas(id_empresa),
    evento         varchar(50) NOT NULL, -- 'LOGIN_EXITOSO', 'LOGIN_FALLIDO', 'REINGRESO_CIERRE_PREVIO', 'LOGOUT', 'BLOQUEO_INTENTOS'
    ip_address     varchar(45),
    nombre_pc      varchar(150),
    descripcion    text,
    created_at     timestamp NOT NULL DEFAULT now()
);

COMMENT ON TABLE auditoria_sesiones IS 'Registro inmutable de eventos de autenticación, reingresos huérfanos y bloqueos de seguridad.';

-- ----------------------------------------------------------------------------
-- 2. Migración de Unicidad Compuesta en EMPLEADOS (Aislamiento Total Extremo)
-- Permite que un mismo DNI/Código exista en múltiples empresas de forma independiente.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    -- Eliminar constraints únicos globales si existen
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'empleados_numero_documento_key') THEN
        ALTER TABLE empleados DROP CONSTRAINT empleados_numero_documento_key;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'empleados_codigo_empleado_key') THEN
        ALTER TABLE empleados DROP CONSTRAINT empleados_codigo_empleado_key;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_empleados_documento') THEN
        ALTER TABLE empleados DROP CONSTRAINT uq_empleados_documento;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_empleados_codigo') THEN
        ALTER TABLE empleados DROP CONSTRAINT uq_empleados_codigo;
    END IF;

    -- Agregar constraints únicos compuestos por empresa
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_empleado_empresa_documento') THEN
        ALTER TABLE empleados ADD CONSTRAINT uq_empleado_empresa_documento UNIQUE (id_empresa, numero_documento);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_empleado_empresa_codigo') THEN
        ALTER TABLE empleados ADD CONSTRAINT uq_empleado_empresa_codigo UNIQUE (id_empresa, codigo_empleado);
    END IF;
END $$;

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

-- ----------------------------------------------------------------------------
-- 5. Procedimiento de Login Multi-Tenant Actualizado (sp_login_empleado)
-- ----------------------------------------------------------------------------
-- Retirar firmas anteriores
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, varchar, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(varchar, metodo_marcacion, bigint, varchar, varchar, varchar);
DROP FUNCTION IF EXISTS sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar);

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
    -- 5.1 Validar que la empresa seleccionada exista y se encuentre activa
    SELECT razon_social INTO v_empresa_nombre
    FROM empresas
    WHERE empresas.id_empresa = p_id_empresa AND empresas.activo = true;

    IF v_empresa_nombre IS NULL THEN
        RAISE EXCEPTION 'La empresa seleccionada no existe o no se encuentra activa.';
    END IF;

    -- 5.2 Buscar al empleado en el contexto estricto de la empresa elegida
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

    -- 5.4 Comprobar si la cuenta se encuentra temporalmente bloqueada por intentos fallidos
    IF v_empleado.bloqueado_hasta IS NOT NULL AND v_empleado.bloqueado_hasta > now() THEN
        RAISE EXCEPTION 'Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en % minutos.',
            GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_empleado.bloqueado_hasta - now())) / 60));
    END IF;

    -- 5.5 Validación de contraseña (para DNI y CÓDIGO)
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

    -- 5.6 Login exitoso: restablecer intentos fallidos
    UPDATE empleados emp
    SET intentos_fallidos = 0,
        bloqueado_hasta = NULL
    WHERE emp.id_empleado = v_empleado.id_empleado;

    -- 5.7 Reingreso transparente: cerrar sesiones previas huérfanas
    IF EXISTS (SELECT 1 FROM sesiones s WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true) THEN
        UPDATE sesiones s
        SET activa = false, fecha_logout = now(), updated_at = now()
        WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true;

        INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
        VALUES (v_empleado.id_empleado, p_id_empresa, 'REINGRESO_CIERRE_PREVIO', p_ip, p_pc, 
                'Sesión anterior cerrada automáticamente por nuevo ingreso.');
    END IF;

    -- 5.8 Crear nueva sesión asociada a la empresa elegida
    INSERT INTO sesiones (id_empleado, id_empresa, id_sucursal, ip_address, nombre_pc)
    VALUES (v_empleado.id_empleado, p_id_empresa, NULL, p_ip, p_pc)
    RETURNING sesiones.id_sesion, sesiones.token INTO v_id_sesion, v_token;

    -- 5.9 Registrar login exitoso en auditoría
    INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
    VALUES (v_empleado.id_empleado, p_id_empresa, 'LOGIN_EXITOSO', p_ip, p_pc, 'Inicio de sesión completado.');

    RETURN QUERY
    SELECT v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
           v_empleado.apellidos, v_empleado.rol, p_id_empresa, v_empresa_nombre, v_empleado.foto_url;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

COMMENT ON FUNCTION sp_login_empleado IS 'Valida credenciales según p_id_empresa, aplica política de 3 intentos, reingreso transparente y registra auditoría.';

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

-- ----------------------------------------------------------------------------
-- 8. Actualización de fn_sesion_actual
-- ----------------------------------------------------------------------------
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
    theme_slug      varchar
) AS $$
BEGIN
    RETURN QUERY
    SELECT s.id_sesion, e.id_empleado, e.nombres, e.apellidos, e.rol,
           s.id_sucursal, su.nombre, s.id_empresa, em.razon_social, e.foto_url,
           st.theme_slug
    FROM sesiones s
    JOIN empleados e ON e.id_empleado = s.id_empleado
    JOIN empresas em ON em.id_empresa = s.id_empresa
    LEFT JOIN sucursales su ON su.id_sucursal = s.id_sucursal
    LEFT JOIN sucursal_thema st ON st.sucursal_id = s.id_sucursal
    WHERE s.token = p_token
      AND s.activa = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 9. Permisos (GRANTs) y Recarga de Esquema PostgREST
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION fn_empresas_login() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_sucursales_por_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION sp_seleccionar_sucursal(uuid, bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_sesion_actual(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
