import { NextRequest, NextResponse } from 'next/server';
import { createServiceSupabase } from '@/lib/supabase/server';
import { buildMpOrderMessage } from '@/lib/whatsapp';
import { notifyAdmins } from '@/lib/push';
import { isValidFiservNotificationHash, fiservApprovalIsSuccess } from '@/lib/fiserv';

// Notificación server-to-server de Fiserv (transactionNotificationURL, Sección
// 13 del manual). A diferencia de /api/fiserv/return (que depende de que el
// navegador del cliente vuelva), esto lo llama el Gateway de IPG directamente
// desde sus servidores en cuanto el estado de la transacción cambia -- es la
// fuente de verdad real. Siempre respondemos 200 salvo error real, para no
// generar reintentos sobre notificaciones que no vamos a poder procesar.
export async function POST(req: NextRequest) {
  let fields: Record<string, string>;
  try {
    const formData = await req.formData();
    fields = Object.fromEntries(formData.entries()) as Record<string, string>;
  } catch (err) {
    console.error('[fiserv/notification] body inválido:', err);
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (!isValidFiservNotificationHash(fields)) {
    return NextResponse.json({ ok: false, error: 'invalid_hash' }, { status: 401 });
  }

  const orderId = fields.oid;
  const transactionId = fields.ipgTransactionId;
  if (!orderId) {
    console.error('[fiserv/notification] notificación sin oid');
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const supabase = createServiceSupabase();
    const { data: order } = await supabase
      .from('whatsapp_orders')
      .select('id, fiserv_transaction_id, customer_name, customer_phone, customer_address, customer_city, customer_province, customer_postal_code, shipping_method, items, total')
      .eq('id', orderId)
      .maybeSingle();

    if (!order) {
      console.error('[fiserv/notification] no se encontró el pedido pre-creado:', orderId);
      return NextResponse.json({ ok: true, ignored: true });
    }

    const approved = fiservApprovalIsSuccess(fields.approval_code) && fields.status !== 'DECLINED' && fields.status !== 'FAILED';
    const status = approved ? 'completado' : fields.status === 'WAITING' ? 'pendiente' : 'cancelado';
    const isFirstConfirmation = !order.fiserv_transaction_id;

    const items = (order.items as { name: string; price: number; qty: number }[]) || [];
    const messageText = buildMpOrderMessage({
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      customerAddress: order.customer_address || undefined,
      customerCity: order.customer_city || undefined,
      customerProvince: order.customer_province || undefined,
      customerPostalCode: order.customer_postal_code || undefined,
      shippingMethod: order.shipping_method || undefined,
      paymentId: transactionId,
      paymentMethodLabel: 'Fiserv',
      items,
    });

    const { error: updateError } = await supabase
      .from('whatsapp_orders')
      .update({
        fiserv_transaction_id: transactionId || order.fiserv_transaction_id,
        status,
        customer_note: `[Fiserv] Nro: ${transactionId ?? 's/n'} | Estado: ${fields.status ?? ''}`,
        message_text: messageText,
      })
      .eq('id', orderId);

    if (updateError) {
      console.error('[fiserv/notification] update falló:', updateError);
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    if (isFirstConfirmation && status !== 'cancelado') {
      await notifyAdmins({
        title: status === 'completado' ? '✅ Pedido pagado — BEHMONT' : '⏳ Pedido en proceso — BEHMONT',
        body: `${order.customer_name} — $${order.total}`,
        url: '/admin/envios?tab=pedidos',
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[fiserv/notification] error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
