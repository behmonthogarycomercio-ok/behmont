-- Migracion 138: "ofertas especiales" editables desde el admin.
--
-- Hasta ahora las vidrieras tipo "Lavarropas y secarropas" / "Preparate para
-- el frio" (componente ThemedCollection) estaban armadas a mano en
-- src/app/(public)/page.tsx: titulo fijo, imagen fija, y productos elegidos
-- por keyword/categoria/SKU hardcodeados en el código. Esta tabla permite
-- crear/editar/borrar esas vidrieras desde /admin/home sin tocar código,
-- eligiendo a mano que productos entran en cada una.
create table if not exists themed_collections (
  id uuid primary key default uuid_generate_v4(),
  eyebrow text,
  title text not null,
  promo_image text,
  sku_list text not null default '',
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table themed_collections enable row level security;

create policy "public_read_themed_collections" on themed_collections for select
  using (active = true);
create policy "admin_all_themed_collections" on themed_collections for all
  using (auth.uid() is not null) with check (auth.uid() is not null);
