'use client';

import { useState, useTransition } from 'react';
import { upsertHomeSection } from '@/lib/actions';
import MediaUploader from '@/components/admin/MediaUploader';
import type { HomeSection } from '@/lib/types';

export default function HomeSectionForm({
  section,
  onDone,
}: {
  section?: HomeSection;
  onDone?: () => void;
}) {
  const [title, setTitle] = useState(section?.title ?? '');
  const [subtitle, setSubtitle] = useState(section?.subtitle ?? '');
  const [mediaType, setMediaType] = useState<'image' | 'video'>(section?.media_type ?? 'image');
  const [mediaUrl, setMediaUrl] = useState(section?.media_url ?? '');
  const [sortOrder, setSortOrder] = useState(section?.sort_order ?? 0);
  const [active, setActive] = useState(section?.active ?? true);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const formData = new FormData();
    if (section?.id) formData.set('id', section.id);
    formData.set('title', title);
    formData.set('subtitle', subtitle);
    formData.set('media_type', mediaType);
    formData.set('media_url', mediaUrl);
    formData.set('sort_order', String(sortOrder));
    if (active) formData.set('active', 'on');

    startTransition(async () => {
      const result = await upsertHomeSection(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (!section) {
        setTitle('');
        setSubtitle('');
        setMediaUrl('');
        setSortOrder(0);
        setActive(true);
      }
      onDone?.();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-plate-200 p-4">
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Título</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Subtítulo (opcional)</label>
        <textarea
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">Tipo de contenido</label>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={mediaType === 'image'} onChange={() => setMediaType('image')} />
            Imagen
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={mediaType === 'video'} onChange={() => setMediaType('video')} />
            Video
          </label>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-steel-500">
          {mediaType === 'video' ? 'Video' : 'Imagen'} (opcional)
        </label>
        <MediaUploader
          value={mediaUrl}
          onChange={setMediaUrl}
          accept={mediaType === 'video' ? 'video/*' : 'image/*'}
        />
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
        {pending ? 'Guardando...' : section ? 'Guardar cambios' : 'Crear sección'}
      </button>
    </form>
  );
}
