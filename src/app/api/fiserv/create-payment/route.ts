import { NextRequest, NextResponse } from 'next/server';
import { roundPrice } from '@/lib/price';
import { createServiceSupabase } from '@/lib/supabase/server';
import { buildMpOrderMessage } from '@/lib/whatsapp';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { buildFiservPaymentFields, fiservGatewayUrl } from '@/lib/fiserv';
import { CUOTAS_DISPONIBLES, totalConCuotas, totalConDebito, type TipoTarjeta } from '@/lib/cuotas';

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

type Item = { name: string; price: number; qty: number };
type Payer = {
  name: string; phone: string; email?: string;
  address?: string; city?: string; province?: string; postalCode?: string;
  shippingMethod?: string;
};

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (await isRateLimited(`fiserv-create-payment:${ip}`, 20, 600)) {
    return NextResponse.json({ error: 'Demasiados intentos. Probá de nuevo en unos minutos.' }, { status: 429 });
  }

  try {
    const { items, payer, installments: rawInstallments, tipoTarjeta: rawTipoTarjeta } = (await req.json()) as {
      items: Item[]; payer: Payer; installments?: number; tipoTarjeta?: TipoTarjeta;
    };

    const tipoTarjeta: TipoTarjeta = rawTipoTarjeta === 'debito' ? 'debito' : 'credito';

    // El recargo real de cuotas (o el descuento de débito) se recalcula acá,
    // nunca se confía en un total que mande el navegador -- si no, alcanzaría
    // con editar el request para pagar menos. 1, 2 y 3 cuotas van al precio
    // de lista. Con débito siempre es 1 pago, nunca lleva cuotas.
    const installments = tipoTarjeta === 'debito'
      ? 1
      : CUOTAS_DISPONIBLES.includes(rawInstallments as typeof CUOTAS_DISPONIBLES[number])
        ? (rawInstallments as number)
        : 1;

    // Mismo patrón que Mercado Pago: el pedido se guarda ANTES de mandar al
    // cliente al checkout de Fiserv. Así, si el cliente cierra el navegador
    // en medio del pago, el pedido ya existe en el panel admin -- la
    // notificación server-to-server de Fiserv lo va a actualizar cuando el
    // pago se confirme.
    const listTotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const total = tipoTarjeta === 'debito' ? totalConDebito(listTotal) : totalConCuotas(listTotal, installments);
    const messageText = buildMpOrderMessage({
      customerName: payer?.name || '',
      customerPhone: payer?.phone || '',
      customerAddress: payer?.address,
      customerCity: payer?.city,
      customerProvince: payer?.province,
      customerPostalCode: payer?.postalCode,
      shippingMethod: payer?.shippingMethod,
      paymentMethodLabel: 'Fiserv',
      items,
    });

    const supabase = createServiceSupabase();
    const { data: order, error: insertError } = await supabase
      .from('whatsapp_orders')
      .insert({
        customer_name: payer?.name || 'Cliente Fiserv',
        customer_phone: payer?.phone || '',
        customer_email: payer?.email || null,
        customer_address: payer?.address || null,
        customer_city: payer?.city || null,
        customer_province: payer?.province || null,
        customer_postal_code: payer?.postalCode || null,
        shipping_method: payer?.shippingMethod || null,
        customer_note: '[Fiserv] Esperando confirmación de pago',
        items,
        total,
        status: 'pendiente',
        message_text: messageText,
      })
      .select('id')
      .single();

    if (insertError || !order) {
      console.error('[fiserv/create-payment] insert falló:', insertError);
      return NextResponse.json({ error: 'No se pudo iniciar el pedido' }, { status: 500 });
    }

    const fields = buildFiservPaymentFields({
      orderId: order.id,
      chargeTotal: roundPrice(total),
      successUrl: `${siteUrl()}/api/fiserv/return?status=approved`,
      failUrl: `${siteUrl()}/api/fiserv/return?status=rejected`,
      notificationUrl: `${siteUrl()}/api/fiserv/notification`,
      numberOfInstallments: installments,
    });

    return NextResponse.json({ actionUrl: fiservGatewayUrl(), fields, orderId: order.id });
  } catch (err) {
    console.error('[fiserv/create-payment] error:', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
