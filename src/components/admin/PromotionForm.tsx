'use client';

import { useState, useTransition } from 'react';
import { upsertPromotion } from '@/lib/actions';
import MediaUploader from '@/components/admin/MediaUploader';

export default function PromotionForm({ defaultPlacement }: { defaultPlacement: string }) {
  const [imageUrl, setImageUrl] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    formData.set('image_url', imageUrl);

    startTransition(async () => {
      const result = await upsertPromotion(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      e.currentTarget.reset();
      setImageUrl('');
    });
  }

  return (
    <form onSubmit={handleSubmit} className="h-fit rounded-xl2 border border-plate-200 bg-white p-5 shadow-card space-y-3">
      <h2 className="font-display font-semibold text-steel-900">Nueva promoción</h2>
      <input name="title" required placeholder="Título" className="input" />
      <input name="subtitle" placeholder="Subtítulo (opcional)" className="input" />
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Imagen</label>
        <MediaUploader value={imageUrl} onChange={setImageUrl} accept="image/*" />
      </div>
      <input name="cta_link" placeholder="Link (ej: /categoria/frio)" className="input" />
      <input name="cta_text" placeholder="Texto del botón" defaultValue="Ver productos" className="input" />
      <select name="placement" className="input" defaultValue={defaultPlacement || 'hero'}>
        <option value="hero">Hero (portada principal)</option>
        <option value="banner">Banner destacado (2 columnas)</option>
        <option value="strip">Franja secundaria</option>
        <option value="financiacion">Promos en financiación (carrusel)</option>
      </select>
      <input type="number" name="sort_order" placeholder="Orden" defaultValue={0} className="input" />
      <label className="flex items-center gap-2 text-sm text-steel-700">
        <input type="checkbox" name="active" defaultChecked /> Activa
      </label>
      {error && <p role="alert" className="text-xs font-medium text-danger-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-steel-900 py-2.5 text-sm font-semibold text-white hover:bg-steel-800 disabled:opacity-50"
      >
        {pending ? 'Guardando...' : 'Guardar'}
      </button>
      <style>{`.input{width:100%;border-radius:0.5rem;border:1px solid #dfe3e8;padding:0.5rem 0.75rem;font-size:0.875rem;outline:none;margin-bottom:0.25rem}`}</style>
    </form>
  );
}
