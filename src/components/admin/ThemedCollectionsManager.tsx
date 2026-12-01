'use client';

import { useState, useTransition } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { deleteThemedCollection } from '@/lib/actions';
import ThemedCollectionForm from '@/components/admin/ThemedCollectionForm';
import type { ThemedCollectionRow } from '@/lib/types';

export default function ThemedCollectionsManager({ collections }: { collections: ThemedCollectionRow[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta oferta especial? No se puede deshacer.')) return;
    startTransition(async () => {
      await deleteThemedCollection(id);
    });
  }

  return (
    <div className="space-y-4">
      {collections.length === 0 && !creating && (
        <p className="text-sm text-steel-400">No hay ofertas especiales todavía.</p>
      )}
      {collections.map((c) =>
        editingId === c.id ? (
          <div key={c.id}>
            <ThemedCollectionForm collection={c} onDone={() => setEditingId(null)} />
            <button onClick={() => setEditingId(null)} className="mt-2 text-xs text-steel-400 hover:underline">
              Cancelar
            </button>
          </div>
        ) : (
          <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-plate-200 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold text-steel-900">
                {c.title} {!c.active && <span className="ml-1 text-xs font-normal text-steel-400">(inactiva)</span>}
              </p>
              {c.eyebrow && <p className="truncate text-sm text-steel-500">{c.eyebrow}</p>}
              <p className="text-xs text-steel-400">
                Orden {c.sort_order} · {c.sku_list.split(',').map((s) => s.trim()).filter(Boolean).length} producto(s)
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => setEditingId(c.id)}
                className="rounded-lg border border-plate-200 p-2 text-steel-600 hover:border-amber-500 hover:text-amber-600"
                aria-label="Editar"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleDelete(c.id)}
                disabled={pending}
                className="rounded-lg border border-plate-200 p-2 text-steel-600 hover:border-danger-500 hover:text-danger-600"
                aria-label="Eliminar"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )
      )}

      {creating ? (
        <div>
          <ThemedCollectionForm onDone={() => setCreating(false)} />
          <button onClick={() => setCreating(false)} className="mt-2 text-xs text-steel-400 hover:underline">
            Cancelar
          </button>
        </div>
      ) : (
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-dashed border-plate-300 px-4 py-2 text-sm text-steel-600 hover:border-amber-500 hover:text-amber-600"
        >
          <Plus className="h-4 w-4" />
          Añadir oferta especial
        </button>
      )}
    </div>
  );
}
