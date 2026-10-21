-- ============================================================================
-- FASE 1: Autenticación Estricta Multi-Tenant (Zero-Bypass) y Semilla Admin Empresa 4
-- Reglas de Negocio: RN-LOG-01, RN-LOG-02, RN-NAT-05 (Rol ADMIN Estricto por Empresa)
-- ============================================================================

-- 1. Asegurar extensión pgcrypto en esquema extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

-- 2. Asegurar columnas de auditoría y soporte en sesiones
ALTER TABLE sesiones ADD COLUMN IF NOT EXISTS id_empresa bigint REFERENCES empresas(id_empresa);
ALTER TABLE sesiones ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now();

-- 3. Procedimiento sp_login_empleado con Aislamiento Estricto (CERO BYPASS)
-- Se elimina cualquier excepción que permita a un ADMIN ingresar a empresas donde no tiene ficha contractual.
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

    -- 3.2 Buscar al empleado en el contexto ESTRICTO e INFLEXIBLE de la empresa elegida (RN-NAT-05)
    -- PROHIBIDO terminantemente cualquier 'OR rol = ADMIN' o bypass inter-empresa.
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

    -- 3.3 Comprobar si la cuenta se encuentra temporalmente bloqueada por intentos fallidos
    IF v_empleado.bloqueado_hasta IS NOT NULL AND v_empleado.bloqueado_hasta > now() THEN
        RAISE EXCEPTION 'Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en % minutos.',
            GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_empleado.bloqueado_hasta - now())) / 60));
    END IF;

    -- 3.4 Validación de contraseña con pgcrypto crypt()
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

    -- 3.5 Login exitoso: restablecer intentos fallidos
    UPDATE empleados emp
    SET intentos_fallidos = 0,
        bloqueado_hasta = NULL
    WHERE emp.id_empleado = v_empleado.id_empleado;

    -- 3.6 Reingreso transparente: cerrar sesiones previas huérfanas
    IF EXISTS (SELECT 1 FROM sesiones s WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true) THEN
        UPDATE sesiones s
        SET activa = false, fecha_logout = now(), updated_at = now()
        WHERE s.id_empleado = v_empleado.id_empleado AND s.activa = true;

        INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
        VALUES (v_empleado.id_empleado, p_id_empresa, 'REINGRESO_CIERRE_PREVIO', p_ip, p_pc, 
                    'Sesión anterior cerrada automáticamente por nuevo ingreso.');
    END IF;

    -- 3.7 Insertar nueva sesión vinculada exclusivamente a la empresa elegida
    INSERT INTO sesiones (id_empleado, id_empresa, id_sucursal, ip_address, nombre_pc)
    VALUES (v_empleado.id_empleado, p_id_empresa, NULL, p_ip, p_pc)
    RETURNING sesiones.id_sesion, sesiones.token INTO v_id_sesion, v_token;

    -- 3.8 Registrar auditoría de login exitoso
    INSERT INTO auditoria_sesiones (id_empleado, id_empresa, evento, ip_address, nombre_pc, descripcion)
    VALUES (v_empleado.id_empleado, p_id_empresa, 'LOGIN_EXITOSO', p_ip, p_pc, 'Inicio de sesión completado.');

    RETURN QUERY
    SELECT v_id_sesion, v_token, v_empleado.id_empleado, v_empleado.nombres,
           v_empleado.apellidos, v_empleado.rol, p_id_empresa, v_empresa_nombre, v_empleado.foto_url;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

COMMENT ON FUNCTION sp_login_empleado IS 'Valida credenciales con aislamiento 100% estricto por empresa. Sin excepciones de rol ADMIN.';

-- 4. Alta de Administrador en Empresa 4 (PANTERA - id_empresa = 4)
-- Garantiza que el directivo pueda autenticarse legítimamente en la Empresa 4
-- bajo el esquema compuesto UNIQUE (id_empresa, numero_documento).
DO $$
DECLARE
    v_id_admin_empresa4 bigint;
    v_sucursal_empresa4 bigint;
BEGIN
    -- Verificar si ya existe un administrador con DNI 12345678 en la Empresa 4
    SELECT id_empleado INTO v_id_admin_empresa4
    FROM empleados
    WHERE id_empresa = 4 AND numero_documento = '12345678';

    IF v_id_admin_empresa4 IS NULL THEN
        -- Insertar ficha contractual independiente en Empresa 4
        INSERT INTO empleados (
            id_empresa, codigo_empleado, tipo_documento, numero_documento,
            nombres, apellidos, rol, activo, salario, password_hash
        ) VALUES (
            4, 'ADM-PANTERA', 'DNI', '12345678',
            'YURY', 'IBARRA QUISPE', 'ADMIN', true, 3000,
            crypt('123456', gen_salt('bf'))
        ) RETURNING id_empleado INTO v_id_admin_empresa4;

        RAISE NOTICE 'Administrador creado en Empresa 4 con id_empleado = %', v_id_admin_empresa4;
    ELSE
        -- Asegurar que tenga rol ADMIN y contraseña activa
        UPDATE empleados
        SET password_hash = crypt('123456', gen_salt('bf')),
            rol = 'ADMIN',
            activo = true
        WHERE id_empleado = v_id_admin_empresa4;

        RAISE NOTICE 'Administrador existente en Empresa 4 actualizado con id_empleado = %', v_id_admin_empresa4;
    END IF;

    -- Asignar al menos una sucursal de Empresa 4 si existe
    SELECT id_sucursal INTO v_sucursal_empresa4
    FROM sucursales
    WHERE id_empresa = 4 AND activo = true
    LIMIT 1;

    IF v_sucursal_empresa4 IS NOT NULL THEN
        INSERT INTO empleado_sucursal (id_empleado, id_sucursal, activo)
        VALUES (v_id_admin_empresa4, v_sucursal_empresa4, true)
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- 5. Otorgar permisos y recargar esquema PostgREST
GRANT EXECUTE ON FUNCTION sp_login_empleado(bigint, varchar, metodo_marcacion, varchar, varchar, varchar) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
