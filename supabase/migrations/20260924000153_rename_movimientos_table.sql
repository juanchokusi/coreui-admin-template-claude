-- Renombrar la tabla principal
ALTER TABLE movimientos_cuenta_empresa RENAME TO transacciones_cuenta_empresa;

-- Renombrar el índice asociado
ALTER INDEX idx_movimientos_cuenta_empresa_turno RENAME TO idx_transacciones_cuenta_empresa_turno;

-- Renombrar la llave primaria generada automáticamente
ALTER TABLE transacciones_cuenta_empresa RENAME CONSTRAINT movimientos_cuenta_empresa_pkey TO transacciones_cuenta_empresa_pkey;

-- Renombrar la restricción CHECK del monto
ALTER TABLE transacciones_cuenta_empresa RENAME CONSTRAINT movimientos_cuenta_empresa_monto_check TO transacciones_cuenta_empresa_monto_check;
