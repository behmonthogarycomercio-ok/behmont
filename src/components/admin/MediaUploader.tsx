'use client';

import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

/** Como ImageUploader pero para un solo archivo (imagen o video), pensado
 * para campos tipo "la imagen del Hero" o "el video de esta sección" donde
 * no tiene sentido un array reordenable. */
export default function MediaUploader({
  value,
  onChange,
  accept = 'image/*',
}: {
  value: string;
  onChange: (url: string) => void;
  accept?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(value);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const supabase = createClient();
    const path = `${Date.now()}-${file.name.replace(/\s+/g, '-')}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file);
    if (!error) {
      const { data } = supabase.storage.from('product-images').getPublicUrl(path);
      onChange(data.publicUrl);
    }
    setUploading(false);
  }

  return (
    <div>
      {value && (
        <div className="relative mb-2 h-28 w-full max-w-xs overflow-hidden rounded-lg border border-plate-200 bg-plate-50">
          {isVideo ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video src={value} className="h-full w-full object-cover" muted />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          )}
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            aria-label="Quitar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-dashed border-plate-300 px-4 py-2 text-sm text-steel-600 hover:border-amber-500 hover:text-amber-600">
        <Upload className="h-4 w-4" />
        {uploading ? 'Subiendo...' : value ? 'Cambiar archivo' : 'Subir archivo'}
        <input
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </label>
    </div>
  );
}
