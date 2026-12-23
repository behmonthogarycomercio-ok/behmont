import { createHmac } from 'crypto';

// Integración con Fiserv Checkout Connect (IPG Posnet Gateway), LAS Argentina.
// Ver manual: Fiserv Posnet Gateway - Checkout Connect, Manual de integración 2025-1.
//
// El ambiente (test/producción) se elige según FISERV_ENV: la URL del gateway
// y el storename/shared secret cambian entre uno y otro. Fiserv entrega
// credenciales de test durante la homologación y las de producción recién al
// finalizar ese proceso (ver Apéndice "Proceso de Integración" del manual).

const GATEWAY_URL_TEST = 'https://test.ipg-online.com/connect/gateway/processing';
const GATEWAY_URL_PROD = 'https://www3.ipg-online.com/connect/gateway/processing';

export const FISERV_CURRENCY_ARS = '032';

export function fiservGatewayUrl(): string {
  return process.env.FISERV_ENV === 'production' ? GATEWAY_URL_PROD : GATEWAY_URL_TEST;
}

export function fiservStoreName(): string {
  return process.env.FISERV_STORE_NAME!;
}

function fiservSharedSecret(): string {
  return process.env.FISERV_SHARED_SECRET!;
}

/** AAAA:MM:DD-hh:mm:ss en la zona horaria del comercio, tal como lo pide el gateway. */
export function fiservTxnDateTime(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}:${get('month')}:${get('day')}-${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * hashExtended: HMAC-SHA256 sobre todos los valores de los parámetros de la
 * solicitud, unidos con "|" en orden ascendente del NOMBRE del parámetro
 * (sin incluir el propio sharedsecret, que se usa como clave). Apéndice I del
 * manual de integración.
 */
export function createExtendedHash(fields: Record<string, string>): string {
  const orderedKeys = Object.keys(fields).sort((a, b) => a.localeCompare(b));
  const stringToHash = orderedKeys.map((k) => fields[k]).join('|');
  return createHmac('sha256', fiservSharedSecret()).update(stringToHash).digest('base64');
}

type BuildPaymentFieldsInput = {
  orderId: string;
  chargeTotal: number;
  successUrl: string;
  failUrl: string;
  notificationUrl: string;
  numberOfInstallments?: number;
};

/**
 * Sección 13 del manual: "La URL [de notificación] se envía tal como fue
 * recibida. No deben agregarse caracteres especiales como /; en su lugar,
 * se debe usar %2f." El motor de IPG usa "/" como delimitador interno, así
 * que las barras del host+path (todo excepto el "https://" del protocolo)
 * hay que mandarlas codificadas como %2f o la notificación nunca llega.
 */
function encodeFiservNotificationUrl(url: string): string {
  const u = new URL(url);
  const rest = `${u.host}${u.pathname}${u.search}`;
  return `${u.protocol}//${rest.replace(/\//g, '%2f')}`;
}

/** Arma el set de campos (sin hashExtended todavía) que va en el formulario POST al gateway. */
function basePaymentFields({
  orderId,
  chargeTotal,
  successUrl,
  failUrl,
  notificationUrl,
  numberOfInstallments,
}: BuildPaymentFieldsInput): Record<string, string> {
  const fields: Record<string, string> = {
    txntype: 'sale',
    timezone: 'America/Buenos_Aires',
    txndatetime: fiservTxnDateTime(),
    hash_algorithm: 'HMACSHA256',
    storename: fiservStoreName(),
    chargetotal: chargeTotal.toFixed(2),
    currency: FISERV_CURRENCY_ARS,
    checkoutoption: 'combinedpage',
    oid: orderId,
    responseSuccessURL: successUrl,
    responseFailURL: failUrl,
    transactionNotificationURL: encodeFiservNotificationUrl(notificationUrl),
  };

  if (numberOfInstallments && numberOfInstallments > 1) {
    fields.numberOfInstallments = String(numberOfInstallments);
  }

  return fields;
}

/** Devuelve los campos completos (con hashExtended) listos para armar el <form> de pago. */
export function buildFiservPaymentFields(input: BuildPaymentFieldsInput): Record<string, string> {
  const fields = basePaymentFields(input);
  return { ...fields, hashExtended: createExtendedHash(fields) };
}

/**
 * Valida el hash de la respuesta/notificación según la Sección 12 del manual:
 * HMAC-SHA256(approval_code|chargetotal|currency|txndatetime|storename, sharedsecret).
 *
 * El campo "storename" NO viene en la respuesta que el gateway redirige al
 * navegador del cliente (confirmado contra el gateway de test: llega
 * undefined), así que se usa el storename propio configurado en vez del que
 * mandaría el formulario. El campo "chargetotal" sí hay que usarlo tal cual
 * viene (con coma como separador decimal en la respuesta, aunque en la
 * solicitud original se haya mandado con punto).
 */
export function isValidFiservResponseHash(fields: {
  approval_code?: string;
  chargetotal?: string;
  currency?: string;
  txndatetime?: string;
  response_hash?: string;
}): boolean {
  if (!fields.response_hash) return false;
  const stringToHash = [
    fields.approval_code ?? '',
    fields.chargetotal ?? '',
    fields.currency ?? '',
    fields.txndatetime ?? '',
    fiservStoreName(),
  ].join('|');
  const expected = createHmac('sha256', fiservSharedSecret()).update(stringToHash).digest('base64');
  return expected === fields.response_hash;
}

/** Igual que la de arriba, pero con el nombre de campo que usa la notificación server-to-server. */
export function isValidFiservNotificationHash(fields: {
  approval_code?: string;
  chargetotal?: string;
  currency?: string;
  txndatetime?: string;
  notification_hash?: string;
}): boolean {
  return isValidFiservResponseHash({ ...fields, response_hash: fields.notification_hash });
}

/** 'Y' => aprobado. El resto ('N', '?') se trata como no aprobado. */
export function fiservApprovalIsSuccess(approvalCode: string | undefined): boolean {
  return !!approvalCode && approvalCode.startsWith('Y');
}
