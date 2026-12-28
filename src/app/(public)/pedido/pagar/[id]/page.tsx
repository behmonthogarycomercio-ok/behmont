import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServiceSupabase } from '@/lib/supabase/server';
import { buildFiservPaymentFields, fiservGatewayUrl } from '@/lib/fiserv';
import { roundPrice, formatPrice } from '@/lib/price';

export const metadata: Metadata = { title: 'Pagar pedido | BEHMONT' };

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

export default async function PagarPedidoPage({ params }: { params: { id: string } }) {
  const supabase = createServiceSupabase();
  const { data: order } = await supabase
    .from('whatsapp_orders')
    .select('id, total, status')
    .eq('id', params.id)
    .single();

  if (!order) notFound();

  // Un pedido ya pagado o cancelado no vuelve a abrir el checkout: evita
  // cobrar dos veces el mismo link si el cliente lo abre de nuevo.
  if (order.status === 'completado' || order.status === 'cancelado') {
    return (
      <main className="min-h-[60vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-steel-950 tracking-tight">
            Este pedido ya no admite pago
          </h1>
          <p className="text-sm text-steel-400">
            {order.status === 'completado'
              ? 'Ya figura como pagado.'
              : 'Fue cancelado.'}
          </p>
        </div>
      </main>
    );
  }

  const fields = buildFiservPaymentFields({
    orderId: order.id,
    chargeTotal: roundPrice(order.total || 0),
    successUrl: `${siteUrl()}/api/fiserv/return?status=approved`,
    failUrl: `${siteUrl()}/api/fiserv/return?status=rejected`,
    notificationUrl: `${siteUrl()}/api/fiserv/notification`,
  });

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-steel-950 tracking-tight">
          Redirigiendo al pago seguro…
        </h1>
        <p className="text-sm text-steel-400">
          Total a pagar: ${formatPrice(order.total || 0)}
        </p>
        <form id="fiserv-pay-form" method="POST" action={fiservGatewayUrl()}>
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        </form>
        <script
          dangerouslySetInnerHTML={{
            __html: `document.getElementById('fiserv-pay-form').submit();`,
          }}
        />
      </div>
    </main>
  );
}
