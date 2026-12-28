'use client';

import { useState } from 'react';
import { Link2, Check } from 'lucide-react';

export default function CopyPaymentLink({ orderId }: { orderId: string }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    const url = `${window.location.origin}/pedido/pagar/${orderId}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={handleClick}
      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border border-plate-200 text-steel-500 hover:border-steel-300 transition-colors"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" /> Copiado
        </>
      ) : (
        <>
          <Link2 className="h-3.5 w-3.5" /> Copiar link de pago
        </>
      )}
    </button>
  );
}
