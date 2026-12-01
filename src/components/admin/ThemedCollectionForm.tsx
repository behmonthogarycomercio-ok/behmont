'use client';

import { useState, useTransition } from 'react';
import { upsertThemedCollection } from '@/lib/actions';
import MediaUploader from '@/components/admin/MediaUploader';
import ProductPicker from '@/components/admin/ProductPicker';
import type { ThemedCollectionRow } from '@/lib/types';

function parseSkus(skuList: string): string[] {
  return skuList.split(',').map((s) => s.trim()).filter(Boolean);
}

export default function ThemedCollectionForm({
  collection,
  onDone,
}: {
  collection?: ThemedCollectionRow;
  onDone?: () => void;
}) {
  const [eyebrow, setEyebrow] = useState(collection?.eyebrow ?? '');
  const [title, setTitle] = useState(collection?.title ?? '');
  const [promoImage, setPromoImage] = useState(collection?.promo_image ?? '');
  const [skus, setSkus] = useState<string[]>(collection ? parseSkus(collection.sku_list) : []);
  const [sortOrder, setSortOrder] = useState(collection?.sort_order ?? 0);
  const [active, setActive] = useState(collection?.active ?? true);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const formData = new FormData();
    if (collection?.id) formData.set('id', collection.id);
    formData.set('eyebrow', eyebrow);
    formData.set('title', title);
    formData.set('promo_image', promoImage);
    formData.set('sku_list', skus.join(','));
    formData.set('sort_order', String(sortOrder));
    if (active) formData.set('active', 'on');

    startTransition(async () => {
      const result = await upsertThemedCollection(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (!collection) {
        setEyebrow('');
        setTitle('');
        setPromoImage('');
        setSkus([]);
        setSortOrder(0);
        setActive(true);
      }
      onDone?.();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-plate-200 p-4">
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Eyebrow (opcional)</label>
        <input
          value={eyebrow}
          onChange={(e) => setEyebrow(e.target.value)}
          placeholder="Ej: Temporada de invierno"
          className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Título</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej: Preparate para el frío"
          className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">
          Imagen promocional (opcional — si no cargás una se muestra un cartel con las cuotas y el % OFF calculados solos)
        </label>
        <MediaUploader value={promoImage} onChange={setPromoImage} accept="image/*" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Productos de esta oferta</label>
        <ProductPicker value={skus} onChange={setSkus} />
      </div>
      <div className="flex items-center gap-6">
        <div>
          <label className="mb-1 block text-xs font-semibold text-steel-500">Orden</label>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="w-24 rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-steel-600">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Activa (visible en la home)
        </label>
      </div>
      {error && <p role="alert" className="text-xs font-medium text-danger-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-steel-900 px-4 py-2 text-sm font-semibold text-white hover:bg-steel-800 disabled:opacity-50"
      >
        {pending ? 'Guardando...' : collection ? 'Guardar cambios' : 'Crear oferta'}
      </button>
    </form>
  );
}
