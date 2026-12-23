-- Migracion 139: soporte para pagos con tarjeta via Fiserv Checkout Connect
-- (IPG Posnet Gateway), ademas de Mercado Pago. Mismo patron que la
-- migracion 105: el pedido se guarda ANTES de mandar al cliente al checkout
-- de Fiserv, y la notificacion server-to-server (transactionNotificationURL)
-- lo actualiza cuando el pago se confirma -- no depende de que el navegador
-- del cliente vuelva a este sitio.

alter table whatsapp_orders
  add column if not exists fiserv_transaction_id text unique;
