'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus, Trash2, Wallet, ChevronDown, Check, Upload, Loader2, AlertCircle, CreditCard } from 'lucide-react';
import { useCart } from '@/lib/cart-context';
import {
  DAILY_PLANS, MONTHLY_PLANS,
  calcDaily, calcWeekly, calcMonthly, fmtARS,
  type DailyPlan, type MonthlyPlan,
} from '@/lib/financing';
import { CUOTAS_DISPONIBLES, CUOTAS_SIN_INTERES, totalConCuotas, montoPorCuota, totalConDebito, type TipoTarjeta } from '@/lib/cuotas';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import FormField from '@/components/ui/FormField';
import Button from '@/components/ui/Button';

type Freq = 'daily' | 'weekly' | 'monthly';
type AnyPlan = DailyPlan | MonthlyPlan;

const FREQ_OPTIONS: { key: Freq; label: string }[] = [
  { key: 'daily',   label: 'Por día' },
  { key: 'weekly',  label: 'Por semana' },
  { key: 'monthly', label: 'Por mes' },
];

type Step = 1 | 2 | 3;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: 'Carrito' },
  { n: 2, label: 'Datos' },
  { n: 3, label: 'Pago' },
];

type ShippingMethod = 'sucursal' | 'domicilio' | 'retiro';
const SHIPPING_METHODS: { value: ShippingMethod; label: string }[] = [
  { value: 'sucursal', label: 'Envío a sucursal' },
  { value: 'domicilio', label: 'Envío a domicilio' },
  { value: 'retiro', label: 'Retiro en local' },
];

const PROVINCES = [
  'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Ciudad Autónoma de Buenos Aires',
  'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja',
  'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis',
  'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
];

// Mismos requisitos que ya figuran en la Guía de compras para financiación propia.
const FINANCING_DOCS: { key: string; label: string; hint?: string }[] = [
  { key: 'dni-frente', label: 'DNI (frente)' },
  { key: 'dni-dorso', label: 'DNI (dorso)' },
  { key: 'factura-servicio', label: 'Factura de servicio a tu nombre' },
  {
    key: 'comprobante-ingresos',
    label: 'Comprobante de ingresos (recibo de sueldo)',
    hint: 'No hace falta si tenés comercio propio. Si no tenés comercio ni recibo de sueldo, se puede financiar con un garante que presente su recibo de sueldo.',
  },
];

// El envío siempre se coordina por WhatsApp. Para domicilio, el pago
// siempre es por transferencia (o MercadoPago) antes de coordinar el
// envío -- no depende de la zona de financiación.
function getShippingNote(method: ShippingMethod | ''): string {
  if (method === 'sucursal') return 'Lo abonás al retirarlo en la sucursal de destino.';
  if (method === 'retiro') return 'Coordinamos el retiro y el pago por WhatsApp. Descuento en efectivo del 10% al 15% según el producto.';
  if (method === 'domicilio') return 'El monto se transfiere antes del envío. Coordinamos todo por WhatsApp.';
  return '';
}

function StepIndicator({ step, onBack }: { step: Step; onBack: (s: Step) => void }) {
  return (
    <div className="flex items-center">
      {STEPS.map((s, i) => (
        <div key={s.n} className="flex items-center flex-1 last:flex-none">
          <button
            type="button"
            disabled={s.n >= step}
            onClick={() => s.n < step && onBack(s.n)}
            className="flex flex-col items-center gap-1.5 disabled:cursor-default"
          >
            <span
              className={`grid h-8 w-8 place-items-center rounded-full font-mono text-xs font-bold border-2 transition-colors ${
                s.n === step
                  ? 'bg-steel-950 border-steel-950 text-white'
                  : s.n < step
                  ? 'bg-amber-500 border-amber-500 text-white'
                  : 'bg-white border-plate-200 text-steel-300'
              }`}
            >
              {s.n < step ? <Check className="h-3.5 w-3.5" /> : s.n}
            </span>
            <span
              className={`font-mono text-[10px] uppercase tracking-wide ${
                s.n <= step ? 'text-steel-700 font-semibold' : 'text-steel-300'
              }`}
            >
              {s.label}
            </span>
          </button>
          {i < STEPS.length - 1 && (
            <div className={`h-0.5 flex-1 mx-2 rounded transition-colors ${s.n < step ? 'bg-amber-500' : 'bg-plate-200'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function OrderForm({ storeAddress }: { storeAddress?: string }) {
  const { items, updateQty, removeItem, total, clear } = useCart();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState({
    name: '', phone: '', email: '', address: '', city: '', province: '', postalCode: '',
    shippingMethod: '' as ShippingMethod | '', note: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentName, setSentName] = useState('');
  const [installments, setInstallments] = useState(1);
  const [tipoTarjeta, setTipoTarjeta] = useState<TipoTarjeta>('credito');
  const [fiservLoading, setFiservLoading] = useState(false);
  const [fiservError, setFiservError] = useState('');

  // Vista previa de financiación (solo para el pedido por WhatsApp, no aplica a MercadoPago)
  const [wantsFinancing, setWantsFinancing] = useState(false);
  const [freq, setFreq] = useState<Freq>('daily');
  const [planIdx, setPlanIdx] = useState(0);
  const [financingDocs, setFinancingDocs] = useState<Record<string, { path?: string; uploading: boolean; error?: string }>>({});

  async function uploadFinancingDoc(docKey: string, label: string, file: File) {
    setFinancingDocs((prev) => ({ ...prev, [docKey]: { uploading: true } }));
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('label', label);
      const res = await fetch('/api/upload/financing-doc', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo subir');
      setFinancingDocs((prev) => ({ ...prev, [docKey]: { path: data.path, uploading: false } }));
    } catch (err) {
      setFinancingDocs((prev) => ({
        ...prev,
        [docKey]: { uploading: false, error: err instanceof Error ? err.message : 'No se pudo subir' },
      }));
    }
  }

  const activePlans: AnyPlan[] = freq === 'monthly' ? MONTHLY_PLANS : DAILY_PLANS;
  const safeIdx = Math.min(planIdx, activePlans.length - 1);
  const currentPlan = activePlans[safeIdx];

  function getPlanAmount(plan: AnyPlan): number {
    if ('months' in plan) return calcMonthly(total, plan.surcharge, plan.months);
    if (freq === 'weekly') return calcWeekly(total, plan.surcharge, plan.days);
    return calcDaily(total, plan.surcharge, plan.days);
  }

  function getPlanLabel(plan: AnyPlan): string {
    if ('months' in plan) return `${plan.months} meses`;
    if (freq === 'weekly') return `${plan.weeks} semanas`;
    return `${plan.days} días`;
  }

  const cuota = total > 0 ? getPlanAmount(currentPlan) : 0;
  const totalDevolver = total * (1 + currentPlan.surcharge);
  const freqLabel = freq === 'daily' ? 'día' : freq === 'weekly' ? 'semana' : 'mes';

  function financingSummary(): string | undefined {
    if (!wantsFinancing) return undefined;
    return `${getPlanLabel(currentPlan)} (+${Math.round(currentPlan.surcharge * 100)}%) — Cuota por ${freqLabel}: $${fmtARS(cuota)} — Total a devolver: $${fmtARS(totalDevolver)}`;
  }

  async function submitOrder() {
    setErrors({});
    setSending(true);

    try {
      const res = await fetch('/api/whatsapp/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.name,
          customerPhone: form.phone,
          customerEmail: form.email,
          customerAddress: form.address,
          customerCity: form.city,
          customerProvince: form.province,
          customerPostalCode: form.postalCode,
          shippingMethod: form.shippingMethod,
          customerNote: form.note,
          financingPlan: financingSummary(),
          financingDocuments: wantsFinancing
            ? FINANCING_DOCS
                .filter((d) => financingDocs[d.key]?.path)
                .map((d) => ({ label: d.label, path: financingDocs[d.key].path as string }))
            : undefined,
          items,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const fieldErrors: Record<string, string> = {};
        for (const [key, msgs] of Object.entries(data.error || {})) {
          fieldErrors[key] = Array.isArray(msgs) ? (msgs[0] as string) : String(msgs);
        }
        setErrors(fieldErrors);
        return;
      }

      window.open(data.whatsappUrl, '_blank');
      setSentName(form.name.split(' ')[0]);
      setSent(true);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitOrder();
  }

  // El checkout de Fiserv (Checkout Connect) exige un POST de verdad con los
  // campos y el hash como hidden inputs -- no alcanza con redirigir a una URL,
  // por eso se arma un <form> oculto y se envía por código. Se descartó el
  // embed via iFrame: el dominio de Fiserv manda X-Frame-Options: SAMEORIGIN
  // y CSP frame-ancestors 'self', así que el navegador bloquea mostrarlo
  // embebido en otro dominio -- por eso el propio manual "no recomienda" esa
  // modalidad. Se mantiene la redirección de página completa.
  function submitFiservForm(actionUrl: string, fields: Record<string, string>) {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = actionUrl;
    for (const [key, value] of Object.entries(fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  async function payWithFiserv() {
    if (!form.name || !form.phone || !form.address || !form.city || !form.province || !form.postalCode || !form.shippingMethod) {
      setFiservError('Completá tus datos antes de continuar.');
      return;
    }
    setFiservError('');
    setFiservLoading(true);
    try {
      const res = await fetch('/api/fiserv/create-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ name: i.name, price: i.price, qty: i.qty })),
          installments,
          tipoTarjeta,
          payer: {
            name: form.name, phone: form.phone, email: form.email,
            address: form.address, city: form.city, province: form.province,
            postalCode: form.postalCode, shippingMethod: form.shippingMethod,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.actionUrl || !data.fields) throw new Error(data.error ?? 'Error');
      submitFiservForm(data.actionUrl, data.fields);
    } catch (err: unknown) {
      setFiservError(err instanceof Error ? err.message : 'No se pudo iniciar el pago. Intentá de nuevo.');
      setFiservLoading(false);
    }
  }

  function goToDatos() {
    setStep(2);
  }

  function goToPago() {
    const fieldErrors: Record<string, string> = {};
    if (!form.name.trim()) fieldErrors.customerName = 'Ingresá tu nombre y apellido.';
    if (!form.phone.trim()) fieldErrors.customerPhone = 'Ingresá tu teléfono / WhatsApp.';
    if (!form.address.trim()) fieldErrors.customerAddress = 'Ingresá tu dirección.';
    if (!form.city.trim()) fieldErrors.customerCity = 'Ingresá tu ciudad.';
    if (!form.province.trim()) fieldErrors.customerProvince = 'Elegí tu provincia.';
    if (!form.postalCode.trim()) fieldErrors.customerPostalCode = 'Ingresá tu código postal.';
    if (!form.shippingMethod) fieldErrors.shippingMethod = 'Elegí una opción de envío.';
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setStep(3);
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center text-center py-12 px-4 space-y-5">
        <div className="h-16 w-16 rounded-full bg-emerald-100 grid place-items-center">
          <svg className="h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-steel-950 tracking-tight">
            ¡Pedido enviado, {sentName}!
          </h2>
          <p className="mt-2 text-sm text-steel-400 leading-relaxed max-w-sm mx-auto">
            Se abrió WhatsApp con el detalle de tu pedido. En cuanto lo enviés, lo procesamos y te confirmamos a la brevedad.
          </p>
          <p className="mt-1 text-xs text-steel-300 leading-relaxed max-w-sm mx-auto">
            Por las dudas, dejamos tu pedido guardado acá hasta que confirmes que se envió.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-px bg-plate-200 rounded-xl overflow-hidden w-full max-w-sm text-center mt-2">
          <div className="bg-plate-50 px-3 py-3">
            <p className="font-mono text-[10px] font-bold text-steel-700 uppercase tracking-wide">1</p>
            <p className="font-mono text-[10px] text-steel-400 mt-0.5">Pedido enviado</p>
          </div>
          <div className="bg-plate-50 px-3 py-3">
            <p className="font-mono text-[10px] font-bold text-steel-400 uppercase tracking-wide">2</p>
            <p className="font-mono text-[10px] text-steel-300 mt-0.5">Confirmación</p>
          </div>
          <div className="bg-plate-50 px-3 py-3">
            <p className="font-mono text-[10px] font-bold text-steel-400 uppercase tracking-wide">3</p>
            <p className="font-mono text-[10px] text-steel-300 mt-0.5">Entrega</p>
          </div>
        </div>
        <Link
          href="/"
          className="mt-2 rounded-xl bg-steel-950 px-8 py-3 text-sm font-bold text-white hover:bg-steel-800 transition-colors"
        >
          Seguir comprando
        </Link>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSent(false)}
            className="font-mono text-[11px] text-steel-300 hover:text-steel-600 transition-colors"
          >
            Editar pedido
          </button>
          <button
            onClick={() => { clear(); setSent(false); }}
            className="font-mono text-[11px] text-steel-300 hover:text-steel-600 transition-colors"
          >
            Ya se envió, vaciar carrito
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl2 border border-dashed border-plate-200 p-10 text-center">
        <p className="text-steel-500 mb-4">Todavía no agregaste productos a tu pedido.</p>
        <Link href="/" className="text-amber-600 font-semibold hover:underline">
          Ver catálogo →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <StepIndicator step={step} onBack={setStep} />

      {step === 1 && (
        <div className="space-y-6">
          <ul className="divide-y divide-plate-200 rounded-xl2 border border-plate-200">
            {items.map((item) => (
              <li key={item.sku} className="flex items-center gap-4 p-4">
                <div className="relative h-14 w-14 shrink-0 rounded-lg bg-white overflow-hidden">
                  {item.image ? (
                    <Image src={item.image} alt={item.name} fill sizes="56px" className="object-contain p-1" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-steel-300 text-[8px] uppercase tracking-wide text-center px-1">
                      Foto
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-steel-900 text-sm truncate">{item.name}</p>
                  <p className="text-xs text-steel-500">Código: {item.sku}</p>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-plate-200 px-1.5 py-1">
                  <button
                    onClick={() => updateQty(item.sku, item.qty - 1)}
                    className="grid h-6 w-6 place-items-center rounded transition active:scale-[0.95] hover:bg-plate-100"
                    aria-label="Restar"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-sm">{item.qty}</span>
                  <button
                    onClick={() => updateQty(item.sku, item.qty + 1)}
                    className="grid h-6 w-6 place-items-center rounded transition active:scale-[0.95] hover:bg-plate-100"
                    aria-label="Sumar"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <span className="w-24 text-right font-semibold text-sm text-steel-900">
                  ${fmtARS(item.price * item.qty)}
                </span>
                <button
                  onClick={() => removeItem(item.sku)}
                  className="text-steel-400 hover:text-danger-600"
                  aria-label={`Quitar ${item.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>

          <div className="flex justify-end">
            <p className="font-display text-lg font-bold text-steel-950">
              Total: ${fmtARS(total)}
            </p>
          </div>

          <Button type="button" size="lg" onClick={goToDatos} className="w-full">
            Siguiente: Tus datos
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 rounded-xl2 border border-plate-200 p-6">
          <h2 className="font-display font-semibold text-steel-900">Tus datos</h2>

          <FormField label="Nombre y apellido" error={errors.customerName}>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </FormField>

          <FormField label="Teléfono / WhatsApp" error={errors.customerPhone}>
            <Input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+54 9 3416..."
            />
          </FormField>

          <FormField label="Email (opcional)">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </FormField>

          <FormField label="Dirección" error={errors.customerAddress}>
            <Input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Calle y número"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Ciudad" error={errors.customerCity}>
              <Input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </FormField>

            <FormField label="Código postal" error={errors.customerPostalCode}>
              <Input
                required
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Provincia" error={errors.customerProvince}>
            <select
              required
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className="w-full rounded-lg border border-plate-200 px-3 py-2.5 text-sm focus:outline-none focus:border-steel-400 bg-white"
            >
              <option value="">Seleccioná tu provincia</option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Método de envío" error={errors.shippingMethod}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SHIPPING_METHODS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setForm({ ...form, shippingMethod: value })}
                  className={`rounded-lg py-2.5 px-3 text-xs font-semibold border transition-colors text-center ${
                    form.shippingMethod === value
                      ? 'bg-steel-950 text-white border-steel-950'
                      : 'bg-white text-steel-600 border-plate-200 hover:border-steel-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {form.shippingMethod && (
              <p className="mt-2 text-xs text-steel-500">
                {getShippingNote(form.shippingMethod)}
              </p>
            )}
            {form.shippingMethod === 'retiro' && storeAddress && (
              <p className="mt-2 rounded-lg bg-plate-50 px-3 py-2 text-xs font-medium text-steel-700">
                Retirás en: {storeAddress}
              </p>
            )}
          </FormField>

          <FormField label="Nota (opcional)">
            <Textarea
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={3}
            />
          </FormField>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>
              Atrás
            </Button>
            <Button type="button" size="lg" onClick={goToPago} className="flex-1">
              Siguiente: Pago
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <div className="rounded-xl2 border border-plate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-steel-900">Resumen del pedido</h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="font-mono text-[11px] text-steel-400 hover:text-steel-700 transition-colors"
              >
                Editar carrito
              </button>
            </div>
            <ul className="divide-y divide-plate-100">
              {items.map((item) => (
                <li key={item.sku} className="flex items-center gap-3 py-2 text-sm">
                  <div className="relative h-9 w-9 shrink-0 rounded-md bg-white overflow-hidden">
                    {item.image ? (
                      <Image src={item.image} alt={item.name} fill sizes="36px" className="object-contain p-0.5" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-steel-300 text-[6px] uppercase">Foto</div>
                    )}
                  </div>
                  <span className="text-steel-700 truncate flex-1">
                    {item.name} <span className="text-steel-400">x{item.qty}</span>
                  </span>
                  <span className="font-semibold text-steel-900 shrink-0">${fmtARS(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between items-baseline border-t border-plate-200 pt-3">
              <span className="font-mono text-[11px] text-steel-400 uppercase tracking-wide">Total</span>
              <p className="font-display text-lg font-bold text-steel-950">${fmtARS(total)}</p>
            </div>
            {form.shippingMethod && (
              <div className="border-t border-plate-200 pt-3">
                <p className="text-sm font-semibold text-steel-900">
                  {SHIPPING_METHODS.find((m) => m.value === form.shippingMethod)?.label}
                </p>
                <p className="text-xs text-steel-500 mt-0.5">
                  {getShippingNote(form.shippingMethod)}
                </p>
                {form.shippingMethod === 'retiro' && storeAddress && (
                  <p className="mt-1 text-xs font-medium text-steel-700">Retirás en: {storeAddress}</p>
                )}
              </div>
            )}
          </div>

          {/* Vista previa de financiación — solo aplica al pedido por WhatsApp */}
          <div className="rounded-xl2 border border-plate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setWantsFinancing((v) => !v)}
            className="w-full flex items-center justify-between gap-3 p-5 text-left hover:bg-plate-50 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Wallet className="h-4 w-4 text-amber-600 shrink-0" />
              <span className="font-display font-semibold text-steel-900">¿Querés financiar este pedido?</span>
            </span>
            <ChevronDown className={`h-4 w-4 text-steel-400 shrink-0 transition-transform ${wantsFinancing ? 'rotate-180' : ''}`} />
          </button>

          {wantsFinancing && (
            <div className="border-t border-plate-200 p-5 space-y-4">
              <p className="text-xs text-steel-500 -mt-1">
                Sin tarjeta. Elegí un plan y mirá cómo te queda antes de enviar el pedido.
              </p>

              <div className="grid grid-cols-3 gap-2">
                {FREQ_OPTIONS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => { setFreq(key); setPlanIdx(0); }}
                    className={`rounded-lg py-2 font-mono text-[11px] font-semibold uppercase tracking-wide border transition-colors ${
                      freq === key
                        ? 'bg-steel-950 text-white border-steel-950'
                        : 'bg-white text-steel-500 border-plate-200 hover:border-steel-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <select
                value={safeIdx}
                onChange={(e) => setPlanIdx(Number(e.target.value))}
                className="w-full rounded-lg border border-plate-200 px-3 py-2.5 text-sm focus:outline-none focus:border-steel-400"
              >
                {activePlans.map((plan, i) => (
                  <option key={i} value={i}>
                    {getPlanLabel(plan)} (+{Math.round(plan.surcharge * 100)}%) — ${fmtARS(getPlanAmount(plan))} por {freqLabel}
                  </option>
                ))}
              </select>

              <div className="rounded-xl bg-steel-950 text-white p-4 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="font-mono text-[11px] text-white/50 uppercase tracking-wide">Total a devolver</span>
                  <span className="font-mono text-sm font-semibold text-amber-400">${fmtARS(totalDevolver)}</span>
                </div>
                <div className="flex justify-between items-baseline border-t border-white/10 pt-2 mt-1">
                  <span className="font-mono text-[11px] text-white/50 uppercase tracking-wide">Cuota por {freqLabel}</span>
                  <span className="font-display text-2xl font-bold">${fmtARS(cuota)}</span>
                </div>
              </div>

              <p className="text-xs text-steel-400">
                Este plan se incluye en el mensaje al enviar tu pedido por WhatsApp. Coordinamos ahí la documentación y confirmamos la primera cuota.
              </p>

              <div className="border-t border-plate-200 pt-4 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-steel-900">Documentación para financiar</p>
                  <p className="text-xs text-steel-400 mt-0.5">
                    Opcional acá, pero la vamos a necesitar para aprobar el crédito. Subila ahora o mandala después por WhatsApp.
                  </p>
                </div>
                {FINANCING_DOCS.map(({ key, label, hint }) => {
                  const doc = financingDocs[key];
                  return (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-lg border border-plate-200 px-3.5 py-2.5 cursor-pointer hover:border-steel-300 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {doc?.uploading ? (
                          <Loader2 className="h-4 w-4 shrink-0 text-steel-400 animate-spin" />
                        ) : doc?.path ? (
                          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : doc?.error ? (
                          <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                        ) : (
                          <Upload className="h-4 w-4 shrink-0 text-steel-400" />
                        )}
                        <span className="text-sm text-steel-700 min-w-0">
                          <span className="block truncate">{label}</span>
                          {doc?.error ? (
                            <span className="block text-xs text-red-500">{doc.error}</span>
                          ) : hint ? (
                            <span className="block text-xs text-steel-400 whitespace-normal">{hint}</span>
                          ) : null}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-600">
                        {doc?.path ? 'Cambiar' : 'Subir'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadFinancingDoc(key, label, file);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl2 border border-plate-200 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-steel-900">¿Cómo pagás?</h2>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="font-mono text-[11px] text-steel-400 hover:text-steel-700 transition-colors"
          >
            Atrás
          </button>
        </div>

        {form.shippingMethod === 'domicilio' && (
          <p className="text-xs text-steel-500 bg-plate-50 rounded-lg p-3">
            Envío a domicilio: el monto se abona antes de coordinar el envío. Pagá directo con tarjeta, o coordiná la transferencia por WhatsApp.
          </p>
        )}

        <div className="space-y-1.5">
          <label className="font-mono text-[11px] font-semibold uppercase tracking-wide text-steel-400 block">
            Tipo de tarjeta
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTipoTarjeta('debito')}
              className={`rounded-lg py-2.5 text-sm font-semibold border transition-colors ${
                tipoTarjeta === 'debito'
                  ? 'bg-steel-950 text-white border-steel-950'
                  : 'bg-white text-steel-500 border-plate-200 hover:border-steel-300'
              }`}
            >
              Débito (-5%)
            </button>
            <button
              type="button"
              onClick={() => setTipoTarjeta('credito')}
              className={`rounded-lg py-2.5 text-sm font-semibold border transition-colors ${
                tipoTarjeta === 'credito'
                  ? 'bg-steel-950 text-white border-steel-950'
                  : 'bg-white text-steel-500 border-plate-200 hover:border-steel-300'
              }`}
            >
              Crédito
            </button>
          </div>

          {tipoTarjeta === 'debito' ? (
            <p className="text-sm text-steel-700 bg-plate-50 rounded-lg px-3 py-2.5">
              Pagás <span className="font-bold">${fmtARS(totalConDebito(total))}</span> en 1 pago (-5% por débito).
            </p>
          ) : (
            <div className="space-y-2">
              {CUOTAS_DISPONIBLES.map((n) => {
                const isSinInteres = (CUOTAS_SIN_INTERES as readonly number[]).includes(n);
                const isRecomendada = n === 3;
                const selected = installments === n;
                const label = n === 1 ? '1 pago' : `${n} cuotas${isSinInteres ? ' sin interés' : ''}`;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setInstallments(n)}
                    className={`relative w-full flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      isRecomendada
                        ? selected
                          ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500'
                          : 'border-amber-400 bg-amber-50/60 hover:border-amber-500'
                        : selected
                          ? 'border-steel-900 bg-plate-50'
                          : 'border-plate-200 bg-white hover:border-steel-300'
                    }`}
                  >
                    {isRecomendada && (
                      <span className="absolute -top-2 left-3 rounded-full bg-amber-500 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-white">
                        Mejor opción
                      </span>
                    )}
                    <span className="flex items-center gap-2">
                      {selected && <Check className="h-4 w-4 text-steel-900 shrink-0" />}
                      <span className="text-sm font-semibold text-steel-900">{label}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-bold text-steel-900">
                        ${fmtARS(montoPorCuota(total, n))}{n > 1 ? ' c/u' : ''}
                      </span>
                      {!isSinInteres && (
                        <span className="block font-mono text-[10px] text-steel-400">
                          total ${fmtARS(totalConCuotas(total, n))}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {fiservError && <p className="text-xs text-red-600">{fiservError}</p>}

        <button
          type="button"
          disabled={fiservLoading}
          onClick={payWithFiserv}
          className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-steel-950 py-3.5 text-sm font-bold text-white hover:bg-steel-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {fiservLoading ? (
            <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <CreditCard className="h-4 w-4" />
          )}
          {fiservLoading ? 'Redirigiendo...' : 'Pagar con tarjeta'}
        </button>

        <div className="flex items-center gap-3 pt-1">
          <div className="flex-1 border-t border-plate-200" />
          <span className="font-mono text-[11px] text-steel-300 uppercase tracking-wide">o coordiná el pago por WhatsApp</span>
          <div className="flex-1 border-t border-plate-200" />
        </div>

        <Button type="submit" variant="whatsapp" size="lg" disabled={sending} className="w-full">
          {sending ? 'Enviando...' : 'Coordinar pedido por WhatsApp'}
        </Button>
        <p className="text-xs text-steel-400 text-center -mt-2">
          Para pagar por transferencia o efectivo. Primero coordinamos el pago por WhatsApp y recién después se confirma el envío.
        </p>
      </form>
        </div>
      )}
    </div>
  );
}
