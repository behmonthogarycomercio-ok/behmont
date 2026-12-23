import { NextRequest, NextResponse } from 'next/server';
import { isValidFiservResponseHash, fiservApprovalIsSuccess } from '@/lib/fiserv';

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

// El navegador del cliente vuelve acá (responseSuccessURL / responseFailURL)
// via POST x-www-form-urlencoded con el resultado de la transacción. No es
// la confirmación confiable del pago (esa es /api/fiserv/notification,
// server-to-server) -- esto solo redirige al cliente a la pantalla de
// confirmación con el estado que el gateway le mandó a su propio navegador.
export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const fields = Object.fromEntries(formData.entries()) as Record<string, string>;

  const hashOk = isValidFiservResponseHash(fields);
  const approved = hashOk && fiservApprovalIsSuccess(fields.approval_code) && fields.status !== 'DECLINED' && fields.status !== 'FAILED';

  console.log('[fiserv/return] DEBUG', {
    hashOk,
    approval_code: fields.approval_code,
    chargetotal: fields.chargetotal,
    currency: fields.currency,
    txndatetime: fields.txndatetime,
    storename: fields.storename,
    status: fields.status,
    response_hash: fields.response_hash,
    hash_algorithm: fields.hash_algorithm,
    allFieldKeys: Object.keys(fields),
  });

  const status = approved ? 'approved' : 'rejected';
  const paymentId = fields.ipgTransactionId;

  const redirectUrl = new URL('/pedido/confirmacion', siteUrl());
  redirectUrl.searchParams.set('status', status);
  if (paymentId) redirectUrl.searchParams.set('payment_id', paymentId);

  return NextResponse.redirect(redirectUrl, 303);
}
