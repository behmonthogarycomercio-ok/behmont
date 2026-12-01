'use client';

import { useState, useTransition } from 'react';
import { updateSiteSetting } from '@/lib/actions';
import MediaUploader from '@/components/admin/MediaUploader';

export default function HeroImageField({ defaultValue }: { defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save(url: string) {
    setValue(url);
    setError(null);
    startTransition(async () => {
      const result = await updateSiteSetting('hero_image', url);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    });
  }

  return (
    <div>
      <MediaUploader value={value} onChange={save} accept="image/*" />
      {pending && <p className="mt-1 text-xs text-steel-400">Guardando...</p>}
      {saved && <p className="mt-1 text-xs font-medium text-emerald-600">Guardado ✓</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-danger-600">{error}</p>}
    </div>
  );
}
