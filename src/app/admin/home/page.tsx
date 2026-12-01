import AdminShell from '@/components/admin/AdminShell';
import SettingField from '@/components/admin/SettingField';
import SettingTextArea from '@/components/admin/SettingTextArea';
import HeroImageField from '@/components/admin/HeroImageField';
import HomeSectionsManager from '@/components/admin/HomeSectionsManager';
import { createServerSupabase } from '@/lib/supabase/server';
import type { HomeSection } from '@/lib/types';

export default async function AdminHomePage() {
  const supabase = createServerSupabase();
  const [{ data: settingsRows }, { data: sectionsRows }] = await Promise.all([
    supabase.from('site_settings').select('key, value'),
    supabase.from('home_sections').select('*').order('sort_order'),
  ]);

  const settings = Object.fromEntries((settingsRows || []).map((r) => [r.key, r.value]));
  const sections = (sectionsRows || []) as HomeSection[];

  return (
    <AdminShell>
      <div className="mb-5 flex items-center justify-between flex-wrap gap-3">
        <h1 className="font-display text-2xl font-bold text-steel-950">Inicio del sitio</h1>
      </div>

      {/* ── Hero ── */}
      <div className="mb-8 rounded-xl2 border border-plate-200 bg-white p-5 shadow-card">
        <h2 className="font-display font-semibold text-steel-900 mb-1">Portada (Hero)</h2>
        <p className="mb-4 text-sm text-steel-500">
          Se muestra así solo cuando no hay promociones activas de tipo &quot;hero&quot; cargadas en
          Promociones — si hay alguna activa, el carrusel de promociones reemplaza esta portada.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-steel-500">Título principal</label>
            <SettingField
              settingKey="hero_title"
              defaultValue={settings.hero_title || ''}
              placeholder="Tu rincón del negocio."
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-steel-500">Subtítulo</label>
            <SettingTextArea
              settingKey="hero_subtitle"
              defaultValue={settings.hero_subtitle || ''}
              placeholder="Equipamiento comercial y electrodomésticos con financiación propia."
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-steel-500">Imagen de fondo</label>
            <HeroImageField defaultValue={settings.hero_image || ''} />
          </div>
        </div>
      </div>

      {/* ── Horarios ── */}
      <div className="mb-8 rounded-xl2 border border-plate-200 bg-white p-5 shadow-card">
        <h2 className="font-display font-semibold text-steel-900 mb-1">Horarios de atención</h2>
        <p className="mb-4 text-sm text-steel-500">
          Se muestra junto al mapa en la home y en el pie de página.
        </p>
        <SettingTextArea
          settingKey="business_hours"
          defaultValue={settings.business_hours || ''}
          placeholder="Lunes a Viernes: de 08:00 a 12:00 hs y de 16:30 a 20:30 hs. Sábados: de 08:00 a 12:30 hs."
          rows={3}
        />
      </div>

      {/* ── Secciones dinámicas ── */}
      <div className="rounded-xl2 border border-plate-200 bg-white p-5 shadow-card">
        <h2 className="font-display font-semibold text-steel-900 mb-1">Secciones de la home</h2>
        <p className="mb-4 text-sm text-steel-500">
          Bloques con título, subtítulo e imagen o video que se muestran uno debajo del otro en la
          home, después de la franja de marcas. Se ordenan por el número de &quot;Orden&quot; (menor primero).
        </p>
        <HomeSectionsManager sections={sections} />
      </div>
    </AdminShell>
  );
}
