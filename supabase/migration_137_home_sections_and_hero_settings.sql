-- Migracion 137: secciones dinamicas de la home + hero editable desde el admin.
--
-- Hasta ahora el texto/imagen que se ve en el Hero cuando no hay promociones
-- activas (placement='hero') estaba escrito fijo en src/components/Hero.tsx.
-- Se agregan 3 claves a site_settings para poder editarlo desde el admin sin
-- tocar código. Los valores por defecto son los que ya estaban hardcodeados,
-- asi que esto no cambia nada visualmente hasta que alguien los edite.
insert into site_settings (key, value) values
  ('hero_title', 'Equipamiento para cada rincón del negocio.'),
  ('hero_subtitle', 'Gastronomía, hogar, barbería y electrónica. Financiación propia y stock real, actualizado todos los días.'),
  ('hero_image', '/images/hero-local.webp')
on conflict (key) do nothing;

-- Secciones de la home que el admin puede agregar/quitar/reordenar, cada una
-- con titulo, subtitulo opcional, y una imagen o un video.
create table if not exists home_sections (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  subtitle text,
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  media_url text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table home_sections enable row level security;

create policy "public_read_home_sections" on home_sections for select
  using (active = true);
create policy "admin_all_home_sections" on home_sections for all
  using (auth.uid() is not null) with check (auth.uid() is not null);
