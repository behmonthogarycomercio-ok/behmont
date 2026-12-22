'use client';

import { useState } from 'react';
import { Upload, Download, GripVertical, ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ImageUploader({
  value,
  onChange,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  function moveImage(from: number, to: number) {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    const supabase = createClient();
    const uploaded: string[] = [];

    for (const file of Array.from(files)) {
      const path = `${Date.now()}-${file.name.replace(/\s+/g, '-')}`;
      const { error } = await supabase.storage.from('product-images').upload(path, file);
      if (!error) {
        const { data } = supabase.storage.from('product-images').getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
    }

    onChange([...value, ...uploaded]);
    setUploading(false);
  }

  return (
    <div>
      {value.length > 1 && (
        <p className="text-[11px] text-steel-400 mb-2">
          Arrastrá las imágenes (o usá las flechas) para cambiar el orden. La primera es la que se muestra como principal.
        </p>
      )}
      <div className="flex flex-wrap gap-3 mb-3">
        {value.map((url, i) => (
          <div
            key={url}
            draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => {
              e.preventDefault();
              if (overIdx !== i) setOverIdx(i);
            }}
            onDragLeave={() => setOverIdx((cur) => (cur === i ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIdx !== null) moveImage(dragIdx, i);
              setDragIdx(null);
              setOverIdx(null);
            }}
            onDragEnd={() => {
              setDragIdx(null);
              setOverIdx(null);
            }}
            className={`w-24 cursor-grab active:cursor-grabbing rounded-lg transition ${
              overIdx === i && dragIdx !== null && dragIdx !== i ? 'ring-2 ring-amber-500' : ''
            } ${dragIdx === i ? 'opacity-40' : ''}`}
          >
            <div className="relative h-20 w-24 rounded-lg border border-plate-200 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="h-full w-full object-cover pointer-events-none" />
              <span className="absolute top-1 left-1 rounded bg-black/55 p-0.5 text-white">
                <GripVertical className="h-3 w-3" />
              </span>
              {i === 0 && (
                <span className="absolute bottom-1 left-1 rounded bg-amber-500 px-1 text-[9px] font-semibold text-white">
                  Principal
                </span>
              )}
            </div>
            <div className="flex items-center justify-center gap-1 mt-1">
              <button
                type="button"
                onClick={() => moveImage(i, i - 1)}
                disabled={i === 0}
                className="text-steel-500 disabled:opacity-30 disabled:cursor-not-allowed hover:text-amber-600"
                aria-label="Mover a la izquierda"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveImage(i, i + 1)}
                disabled={i === value.length - 1}
                className="text-steel-500 disabled:opacity-30 disabled:cursor-not-allowed hover:text-amber-600"
                aria-label="Mover a la derecha"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-2 mt-1 text-[11px]">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center gap-0.5 text-amber-600 underline"
              >
                <Download className="h-3 w-3" /> Bajar
              </a>
              {confirmDeleteIdx === i ? (
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(value.filter((_, idx) => idx !== i));
                      setConfirmDeleteIdx(null);
                    }}
                    className="text-red-600 underline font-semibold"
                  >
                    Sí, borrar
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteIdx(null)} className="text-steel-400 underline">
                    No
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmDeleteIdx(i)} className="text-red-600 underline">
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-dashed border-plate-300 px-4 py-2 text-sm text-steel-600 hover:border-amber-500 hover:text-amber-600">
        <Upload className="h-4 w-4" />
        {uploading ? 'Subiendo...' : 'Subir imágenes'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </label>
    </div>
  );
}
