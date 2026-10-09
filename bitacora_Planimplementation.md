# Bitácora de Planes de Implementación

## Fecha: 2026-10-08
## Plan de Implementación: Módulo de Inicio de Operaciones (Apertura de Turno)

**Objetivo:** Desarrollar el flujo completo para que un operador pueda iniciar su jornada. Esto incluye la apertura obligatoria de Caja Física con arqueo (monedas/billetes) en Soles (PEN) y la apertura diferida de turnos para Cuentas de Empresa y Agentes Bancarios, incorporando el arrastre automático de saldos anteriores y alertas de discrepancia.

### Fase 1: Arquitectura y Base de Datos (Supabase)
1. Revisar y ajustar el esquema de base de datos actual (`schema_remesas_v2.sql` o similar) para asegurar que:
   - Existen las tablas `turnos_caja`, `turnos_cuenta_empresa` y `turnos_agente`.
   - Existen los campos para el arqueo detallado (denominaciones) en la apertura de caja.
   - Existen las funciones para obtener el saldo final del último turno (arrastre de saldos).

### Fase 2: Construcción de la Interfaz (UI) - Layout y Estado
1. **Componente de Interfaz:** Crear la vista o modal principal de "Inicio de Turno" (`AperturaCaja.jsx`).
   - *Concepto React:* Componentes funcionales y renderizado condicional (mostrar pantalla de bloqueo si no hay caja abierta).
2. **Gestión de Estado Local:** Definir el estado para el formulario de arqueo de caja (cantidad de billetes de 200, 100, 50, etc.).
   - *Concepto React:* Hook `useState` para el manejo del formulario de monedas/billetes.

### Fase 3: Lógica de Negocio y Arqueo (Frontend)
1. **Cálculo de Saldo Total:** Implementar la lógica para que el estado calcule el saldo total en tiempo real según las denominaciones ingresadas.
2. **Validación de Discrepancias:** Lógica para comparar el monto resultante del arqueo con el último saldo de cierre registrado en el sistema.
   - *Concepto React:* Hook `useEffect` para calcular totales y validaciones.

### Fase 4: Conexión con Backend y Alertas
1. **Servicio Supabase:** Integrar la llamada al backend para registrar la apertura de la caja (`supabaseClient.from('turnos_caja').insert(...)`).
2. **Alertas:** Implementar la notificación visual (Toast/Alerta) para el usuario y registrar la alerta al administrador si existe discrepancia.
   - *Concepto React:* Manejo de asincronía (`async/await`) en manejadores de eventos.

### Fase 5: Apertura de Cuentas de Empresa y Agentes (Diferido)
1. **Vista de Gestión Diferida:** Crear el panel en el Dashboard donde el operador podrá abrir el turno de sus Agentes Bancarios y Cuentas de Empresa en cualquier momento.
2. **Arrastre de Saldos:** Conectar con Supabase para traer el `saldo_final` del turno anterior y mostrarlo para su confirmación.
   - *Concepto React:* Carga de datos al montar componentes.

---
