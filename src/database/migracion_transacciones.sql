-- 1. Crear el type estado_transaccion si aún no existe (descomenta si no se ha creado aún)
-- DO $$ BEGIN
--    CREATE TYPE estado_transaccion AS ENUM ('ACTIVO', 'ANULADO');
-- EXCEPTION
--    WHEN duplicate_object THEN null;
-- END $$;

-- 2. Renombrar columnas existentes
ALTER TABLE transacciones_cuenta_empresa 
    RENAME COLUMN id_movimiento_cuenta TO id_transaccion_cuenta;

ALTER TABLE transacciones_cuenta_empresa 
    RENAME COLUMN monto TO monto_ing;

ALTER TABLE transacciones_cuenta_empresa 
    RENAME COLUMN referencia TO observacion;

ALTER TABLE transacciones_cuenta_empresa 
    RENAME COLUMN created_by TO creado_por;

ALTER TABLE transacciones_cuenta_empresa 
    RENAME COLUMN created_at TO creado_en;

-- 3. Quitar el constraint (si lo tenía) del campo monto_ing y permitir nulos
ALTER TABLE transacciones_cuenta_empresa 
    DROP CONSTRAINT IF EXISTS transacciones_cuenta_empresa_monto_check;

ALTER TABLE transacciones_cuenta_empresa
    ALTER COLUMN monto_ing DROP NOT NULL;

-- 4. Agregar las nuevas columnas
ALTER TABLE transacciones_cuenta_empresa
    ADD COLUMN id_remesa bigint REFERENCES remesas(id_remesa),
    ADD COLUMN fecha timestamp NOT NULL DEFAULT now(),
    ADD COLUMN nro_cuenta varchar(50),
    ADD COLUMN nro_cuenta_dest varchar(50),
    ADD COLUMN nro_operacion varchar(50),
    ADD COLUMN monto_sal numeric(12,2),
    ADD COLUMN nro_movs smallint,
    ADD COLUMN estado estado_transaccion NOT NULL DEFAULT 'ACTIVO',
    ADD COLUMN modificado_por bigint REFERENCES empleados(id_empleado),
    ADD COLUMN modificado_en timestamp NOT NULL DEFAULT now(),
    ADD COLUMN id_empresa bigint REFERENCES empresas(id_empresa);

-- 5. Actualizar el comentario de la tabla (corrección del nombre)
COMMENT ON TABLE transacciones_cuenta_empresa IS 'Transacciones detalladas de la cuenta de la empresa (transferencias, depósitos) durante un turno.';

ALTER TABLE remesas ALTER COLUMN fecha_entrega DROP NOT NULL;
