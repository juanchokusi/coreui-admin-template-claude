-- Permitir nulos en la columna id_sucursal_entrega
ALTER TABLE remesas ALTER COLUMN id_sucursal_entrega DROP NOT NULL;
