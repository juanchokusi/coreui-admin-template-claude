-- Modificar la columna observacion para aceptar hasta 500 caracteres
ALTER TABLE remesas ALTER COLUMN observacion TYPE varchar(500);

-- Agregar la columna id_sucursal_entrega permitiendo nulos temporalmente
ALTER TABLE remesas ADD COLUMN id_sucursal_entrega bigint REFERENCES sucursales(id_sucursal);

-- Actualizar los registros existentes para que tengan un valor (usando la sucursal de destino como fallback)
UPDATE remesas SET id_sucursal_entrega = id_sucursal_destino WHERE id_sucursal_entrega IS NULL;

-- Modificar la columna para que sea NOT NULL
ALTER TABLE remesas ALTER COLUMN id_sucursal_entrega SET NOT NULL;
