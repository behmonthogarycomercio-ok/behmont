'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { updateStockAndPrice, deleteProduct } from '@/lib/actions';
import { getProductCode } from '@/lib/product-display';
import DeleteButton from './DeleteButton';

type Row = {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  active: boolean;
  images: string[] | null;
  ml_item_id: string | null;
  specs: { label: string; value: string }[];
  category: { name: string } | null;
  brand: { name: string } | null;
};

export default function ProductsTable({ products }: { products: Row[] }) {
  const [rows, setRows] = useState(products);
  const [pending, startTransition] = useTransition();
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleChange(id: string, field: 'price' | 'stock', value: number) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }

  function handleSave(row: Row) {
    setErrors((prev) => ({ ...prev, [row.id]: '' }));
    startTransition(async () => {
      const result = await updateStockAndPrice(row.id, row.stock, row.price);
      if (result?.error) {
        setErrors((prev) => ({ ...prev, [row.id]: result.error! }));
        return;
      }
      setSavedId(row.id);
      setTimeout(() => setSavedId(null), 1200);
    });
  }

  return (
    <div className="overflow-x-auto rounded-xl2 border border-plate-200 bg-white shadow-card">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-plate-200 text-left text-steel-500">
            <th className="p-1.5 font-medium">Marca</th>
            <th className="p-1.5 font-medium">Producto</th>
            <th className="p-1.5 font-medium">Código</th>
            <th className="p-1.5 font-medium">Categoría</th>
            <th className="p-1.5 font-medium">Precio</th>
            <th className="p-1.5 font-medium">Stock</th>
            <th className="p-1.5 font-medium">Estado</th>
            <th className="p-1.5"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-plate-100 last:border-0">
              <td className="p-1.5 text-steel-600">{row.brand?.name || '—'}</td>
              <td className="p-1.5 max-w-[180px]">
                <div className="flex items-center gap-2">
                  <div className="relative h-7 w-7 rounded bg-white overflow-hidden shrink-0">
                    {row.images?.[0] && (
                      <Image src={row.images[0]} alt={row.name} fill sizes="28px" className="object-contain" />
                    )}
                  </div>
                  <span className="font-medium text-steel-900 line-clamp-1">
                    {row.name} {row.ml_item_id && <span title="Sincronizado con MercadoLibre">🛒</span>}
                  </span>
                </div>
              </td>
              <td className="p-1.5 font-mono text-[11px] text-steel-500">{getProductCode(row) ?? row.sku}</td>
              <td className="p-1.5 text-steel-600">{row.category?.name || '—'}</td>
              <td className="p-1.5">
                <input
                  type="number"
                  step="0.01"
                  value={row.price}
                  onChange={(e) => handleChange(row.id, 'price', Number(e.target.value))}
                  className="w-20 rounded border border-plate-200 px-1.5 py-1 text-xs"
                />
              </td>
              <td className="p-1.5">
                <input
                  type="number"
                  value={row.stock}
                  onChange={(e) => handleChange(row.id, 'stock', Number(e.target.value))}
                  className="w-14 rounded border border-plate-200 px-1.5 py-1 text-xs"
                />
              </td>
              <td className="p-1.5">
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    row.active ? 'bg-emerald-100 text-emerald-700' : 'bg-plate-100 text-steel-500'
                  }`}
                >
                  {row.active ? 'Activo' : 'Inactivo'}
                </span>
              </td>
              <td className="p-1.5 text-right whitespace-nowrap">
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => handleSave(row)}
                    disabled={pending}
                    className="rounded bg-steel-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-steel-800 disabled:opacity-40"
                  >
                    {savedId === row.id ? '✓' : 'Guardar'}
                  </button>
                  <a href={`?edit=${row.id}`} className="text-steel-600 hover:text-amber-600 text-[11px] font-semibold">
                    Editar
                  </a>
                  <DeleteButton id={row.id} action={deleteProduct} label="producto" />
                </div>
                {errors[row.id] && (
                  <p role="alert" className="text-[11px] font-medium text-danger-600">{errors[row.id]}</p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
