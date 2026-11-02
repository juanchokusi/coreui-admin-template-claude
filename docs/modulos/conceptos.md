# Módulo: Catálogo de Conceptos de Caja (MOD-14)

**Última actualización:** 2026-11-01 13:50:00-05:00  
**Ruta Frontend:** `/conceptos`  
**Vista Principal:** [`src/views/admin/ConceptosAdmin.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/admin/ConceptosAdmin.jsx)  
**Servicio:** [`src/services/conceptosService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/conceptosService.js)  
**Procedimientos SQL:** `sp_listar_conceptos`, `sp_guardar_concepto`, `sp_cambiar_visibilidad_concepto`, `sp_obtener_conceptos_caja`  
**Archivo SQL:** [`src/database/crud_catalogos.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_catalogos.sql) y [`src/database/crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql)  
**Tabla BD:** `conceptos`

---

## 1. Propósito y Alcance

Permitir la administración integral del catálogo de conceptos utilizado para clasificar los movimientos de ingresos y egresos de la caja física en las sucursales. Controla la naturaleza contable del concepto (`INGRESO` o `EGRESO`), su estado operativo general (`activo`) y su visibilidad en los selectores de ventanilla (`visible`).

---

## 2. Estructura de Datos (`schema_remesas.sql`)

```sql
create table conceptos (
    id_concepto bigint generated always as identity primary key,
    nombre      varchar(100) not null unique,
    naturaleza  naturaleza_movimiento not null, -- 'INGRESO' | 'EGRESO'
    activo      boolean not null default true,
    visible     boolean not null default true,
    created_at  timestamp not null default now(),
    updated_at  timestamp not null default now()
);
```

---

## 3. Reglas de Negocio

### RN-CON-01: Naturaleza Contable
- Todo concepto clasifica obligatoriamente los movimientos como **`INGRESO`** (suma al saldo físico de la caja) o **`EGRESO`** (resta del saldo físico de la caja).

### RN-CON-02: Estado Operativo vs. Visibilidad en Ventanilla
- **`activo` (Estado General):** Define si el concepto sigue existiendo operativamente en la empresa. Un concepto inactivo no puede reactivarse salvo por un administrador y queda bloqueado para nuevos registros.
- **`visible` (Visibilidad en Ventanilla):** Permite ocultar temporalmente un concepto de los combos o selectores desplegables de ventanilla de caja (`sp_obtener_conceptos_caja`), evitando que los cajeros lo seleccionen en la operación diaria, sin afectar los reportes contables ni los movimientos históricos previos.

### RN-CON-03: Doble Control Administrativo de Visibilidad
- **En Tabla (`DataTableGenerico`):** Columna interactiva *"Visible en Ventanilla"* con switch directo (`<CFormSwitch>`) para alternar el estado en tiempo real con un solo clic.
- **En Modal (Crear/Editar):** Campo switch *"Visible en Ventanilla"* disponible al registrar o editar el concepto.

---

## 4. Procedimientos Almacenados

1. **`sp_listar_conceptos(p_token UUID)`:**
   - Retorna la lista completa de conceptos (activos e inactivos, visibles y ocultos) con las columnas `id_concepto`, `nombre`, `naturaleza`, `activo` y `visible`.
2. **`sp_guardar_concepto(p_token UUID, p_id_concepto BIGINT, p_nombre VARCHAR, p_naturaleza VARCHAR, p_activo BOOLEAN, p_visible BOOLEAN)`:**
   - Registra o actualiza el concepto preservando `visible` (por defecto `true`).
3. **`sp_cambiar_visibilidad_concepto(p_token UUID, p_id_concepto BIGINT, p_visible BOOLEAN)`:**
   - Procedimiento atómico de alto rendimiento para el switch interactivo de la tabla.
4. **`sp_obtener_conceptos_caja(p_token UUID)`:**
   - Filtra estrictamente `WHERE c.activo = true AND c.visible = true` para el selector de ventanilla de Caja.

---

## 5. Pruebas Realizadas

- Compilación de producción con `npm run build` ejecutada exitosamente (0 errores, 11.19s).
