import Image from 'next/image';
import type { HomeSection } from '@/lib/types';

// Secciones de la home armadas desde el admin (/admin/home) -- cada una con
// titulo, subtitulo opcional y una imagen o video. Se muestran en el orden
// que el admin les dio (sort_order), una debajo de la otra.
export default function DynamicSections({ sections }: { sections: HomeSection[] }) {
  if (sections.length === 0) return null;

  return (
    <>
      {sections.map((s) => (
        <section key={s.id} className="border-y border-plate-200 bg-white py-12 lg:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
              <div className={s.media_url ? '' : 'lg:col-span-2 text-center'}>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-steel-950 tracking-tight">
                  {s.title}
                </h2>
                {s.subtitle && (
                  <p className="mt-3 text-steel-500 leading-relaxed whitespace-pre-line">{s.subtitle}</p>
                )}
              </div>
              {s.media_url && (
                <div className="relative aspect-video w-full overflow-hidden rounded-xl2 bg-plate-100">
                  {s.media_type === 'video' ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <video src={s.media_url} className="h-full w-full object-cover" controls playsInline />
                  ) : (
                    <Image src={s.media_url} alt={s.title} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
