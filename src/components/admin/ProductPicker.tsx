'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { searchProductsForPicker } from '@/lib/actions';

type Hit = { sku: string; name: string; price: number };

/** Buscador con chips para elegir que productos entran en una oferta
 * especial. Guarda la lista como SKUs separados por coma en `value`. */
export default function ProductPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (skus: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      const results = await searchProductsForPicker(query);
      setHits(results.filter((r) => !value.includes(r.sku)));
      setOpen(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, value]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function addSku(sku: string) {
    if (!value.includes(sku)) onChange([...value, sku]);
    setQuery('');
    setHits([]);
    setOpen(false);
  }

  function removeSku(sku: string) {
    onChange(value.filter((s) => s !== sku));
  }

  return (
    <div ref={boxRef} className="relative">
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {value.map((sku) => (
            <span
              key={sku}
              className="inline-flex items-center gap-1 rounded-full bg-plate-100 px-2.5 py-1 text-xs font-medium text-steel-700"
            >
              {sku}
              <button type="button" onClick={() => removeSku(sku)} aria-label={`Quitar ${sku}`}>
                <X className="h-3 w-3 text-steel-400 hover:text-danger-600" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => hits.length > 0 && setOpen(true)}
        placeholder="Buscar producto por nombre o SKU..."
        className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
      />
      {open && hits.length > 0 && (
        <div className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-lg border border-plate-200 bg-white shadow-lg">
          {hits.map((h) => (
            <button
              key={h.sku}
              type="button"
              onClick={() => addSku(h.sku)}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-plate-50"
            >
              <span className="font-medium text-steel-900">{h.name}</span>
              <span className="ml-2 text-xs text-steel-400">SKU: {h.sku} · ${h.price.toLocaleString('es-AR')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
