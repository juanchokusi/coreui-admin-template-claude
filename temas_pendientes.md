### **Arqueo de caja**

¿Cómo se entera el administrador? Actualmente, el solo hecho de que la fila en arqueo_caja tenga una diferencia distinta a 0.00, ya es un registro permanente de auditoría (que no se puede borrar según nuestras reglas de negocio).
Para que el Administrador reciba una notificación "activa", en un entorno de producción real haríamos una de estas dos cosas (podemos implementar la que prefieras):
Opción A (Dashboard pasivo): El panel del administrador hace un SELECT buscando todas las aperturas del día donde diferencia != 0 y las pinta en rojo brillante apenas entra al sistema.
Luego, con Supabase Realtime, el sistema hace sonar una campanita o muestra un Toast en la pantalla del administrador al instante en que el cajero guarda el arqueo.

### codigo de autorizacion

Actualicé el SP sp_aperturar_caja para que reciba el parámetro opcional p_codigo_supervisor.
Si p_diferencia != 0, el backend valida que el PIN se haya enviado. (Por ahora, he quemado el PIN genérico de pruebas: '1234' para que puedas probarlo de inmediato, pero dejé el comentario para enlazarlo después a tu futura tabla de Roles y Permisos de Empleados).
Si el PIN no es '1234', Supabase cancela la transacción entera y devuelve un error amigable a la pantalla.

### los ticket se debe crear varias versiones

Recepcion, entrega, caja
al pagar con "Desde Asociado":
- [x] Resuelto: se quitó la restricción exclusiva de asignación individual en `sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion` para permitir que el rol OPERADOR pague remesas con las cuentas corporativas de su empresa.
- [x] Resuelto: Módulo de Configuración de Tickets (`TicketConfig.jsx`) con soporte multisucursal, por tipo de comprobante y supresión dinámica de bloques (`visibilidad_secciones`).
- [x] Resuelto: Arquitectura Modular 1 a 1 de Comprobantes (`src/components/common/tickets/`):
  - Cada tipo de comprobante posee su propio archivo independiente para mantenimiento limpio:
    - `Entrega_TicketPDF.jsx` (Exclusivo Ticket Entrega - Cliente)
    - `ControlInternoEntrega_TicketPDF.jsx` (Exclusivo Ticket Control Interno - Operador con Firma/Huella)
    - `Fraccion_TicketPDF.jsx` (Exclusivo Pago Parcial Fracción - Cliente)
    - `ControlInternoFraccion_TicketPDF.jsx` (Exclusivo Pago Parcial Fracción - Operador)
    - `Recepcion_TicketPDF.jsx`, `Boleta_TicketPDF.jsx`, `Factura_TicketPDF.jsx`, `NotaCredito_TicketPDF.jsx`
  - Despachador `TicketPDF.jsx`: Enruta 1 a 1 para vistas individuales y en `TicketConfig`, y ensambla las páginas en un solo documento continuo cuando se solicita imprimir `ambos`.
