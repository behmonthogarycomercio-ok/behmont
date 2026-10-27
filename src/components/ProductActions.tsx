'use client';

import { useState } from 'react';
import { Minus, Plus, MessageCircle, ShoppingCart } from 'lucide-react';
import { useCart } from '@/lib/cart-context';
import { useLocation } from '@/lib/location-context';
import { buildQuickInquiryMessage, buildWhatsAppLink } from '@/lib/whatsapp';
import { buttonClasses } from '@/components/ui/Button';
import { getProductCode } from '@/lib/product-display';
import type { Product } from '@/lib/types';

export default function ProductActions({
  product,
  whatsappNumber,
  whatsappNumber2,
}: {
  product: Product;
  whatsappNumber: string;
  whatsappNumber2?: string;
}) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { addItem } = useCart();
  const { allowed } = useLocation();

  const inquiryLink = buildWhatsAppLink(
    whatsappNumber,
    buildQuickInquiryMessage()
  );
  const inquiryLink2 = whatsappNumber2
    ? buildWhatsAppLink(whatsappNumber2, buildQuickInquiryMessage())
    : null;

  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      <div className="flex items-center gap-3 rounded-lg border border-plate-200 px-2 py-2 w-fit">
        <button
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="grid h-7 w-7 place-items-center rounded-md transition active:scale-[0.95] hover:bg-plate-100"
          aria-label="Restar cantidad"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-6 text-center text-sm font-medium">{qty}</span>
        <button
          onClick={() => setQty((q) => q + 1)}
          className="grid h-7 w-7 place-items-center rounded-md transition active:scale-[0.95] hover:bg-plate-100"
          aria-label="Sumar cantidad"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        onClick={() => {
          addItem({ sku: getProductCode(product) ?? product.sku, name: product.name, qty, price: product.price, image: product.images?.[0] });
          setAdded(true);
          setTimeout(() => setAdded(false), 1800);
        }}
        disabled={product.stock <= 0}
        className={buttonClasses({ variant: 'tactile-navy', size: 'lg', className: 'flex-1' })}
      >
        <ShoppingCart className="h-4 w-4" />
        <span aria-live="polite">{added ? 'Agregado ✓' : 'Agregar al pedido'}</span>
      </button>

      <a
        href={inquiryLink}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: inquiryLink2 ? 'brand-red' : 'whatsapp', size: 'lg' })}
      >
        <MessageCircle className="h-4 w-4" /> {inquiryLink2 ? 'Consultar con Lucas' : 'Consultar'}
      </a>

      {inquiryLink2 && (
        <a
          href={inquiryLink2}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ variant: 'whatsapp', size: 'lg' })}
        >
          <MessageCircle className="h-4 w-4" /> Consultar con Luz
        </a>
      )}

      {allowed && (
        <div className="flex flex-col gap-1">
          <a
            href={`/financiacion?amount=${product.price}&products=${encodeURIComponent(product.name)}`}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-steel-200 px-4 py-2.5 text-sm font-semibold text-steel-700 hover:bg-plate-50 transition-colors"
          >
            Financiar
          </a>
          <p className="font-mono text-[10px] text-steel-400 text-center leading-snug">
            Concordia · Federación · Federal · Chajarí<br />
            Concepción del Uruguay · Gualeguaychú · Villaguay
          </p>
        </div>
      )}
    </div>
  );
}
