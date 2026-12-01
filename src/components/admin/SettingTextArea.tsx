'use client';

import { useState, useTransition } from 'react';
import { updateSiteSetting } from '@/lib/actions';

/** Como SettingField pero con <textarea>, para subtítulos u otros textos largos. */
export default function SettingTextArea({
  settingKey,
  defaultValue,
  placeholder,
  rows = 3,
}: {
  settingKey: string;
  defaultValue: string;
  placeholder?: string;
  rows?: number;
}) {
  const [value, setValue] = useState(defaultValue);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const result = await updateSiteSetting(settingKey, value);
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
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-lg border border-plate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500"
      />
      <div className="mt-2 flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={pending}
          className="rounded-lg bg-steel-900 px-4 py-2 text-sm font-semibold text-white hover:bg-steel-800 disabled:opacity-50"
        >
          {saved ? 'Guardado ✓' : 'Guardar'}
        </button>
        {error && <p role="alert" className="text-xs font-medium text-danger-600">{error}</p>}
      </div>
    </div>
  );
}
