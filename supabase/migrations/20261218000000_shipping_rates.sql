-- Shipping rates by zone and weight, editable from /admin/envios

-- Weight with its packaging, in grams
alter table public.products
  add column weight_grams int not null default 500 check (weight_grams between 1 and 100000);

update public.products p
set weight_grams = case
  when c.slug = 'laptops' then 3000
  when p.slug = 'wayra-gamer-7' then 700
  when p.slug = 'inti-keys' then 1200
  when p.slug = 'inti-power-20k' then 600
  when p.slug = 'inti-watch-s' then 300
  when p.slug = 'inti-mouse-pro' then 300
  when p.slug = 'inti-charge-65' then 300
  when p.slug = 'wayra-buds' then 200
  else 500
end
from public.categories c
where c.id = p.category_id;

create table public.shipping_zones (
  id bigint generated always as identity primary key,
  name text not null unique check (length(name) between 2 and 60),
  base_cents int not null check (base_cents between 0 and 100000), -- includes the first kilo
  extra_kg_cents int not null check (extra_kg_cents between 0 and 100000), -- each additional kilo or fraction
  min_days int not null check (min_days between 1 and 60), -- business days
  max_days int not null check (max_days between 1 and 60),
  check (max_days >= min_days)
);

-- One row per department: each one always belongs to exactly one zone, so no
-- address is left without a rate. A zone in use cannot be deleted.
create table public.shipping_departments (
  name text primary key,
  zone_id bigint not null references public.shipping_zones (id)
);
create index shipping_departments_zone_idx on public.shipping_departments (zone_id);

-- Single row. Null = there is no free shipping
create table public.shipping_settings (
  id boolean primary key default true check (id),
  free_from_cents int check (free_from_cents between 1 and 100000000)
);

insert into public.shipping_zones (name, base_cents, extra_kg_cents, min_days, max_days) values
  ('Lima y Callao', 1500, 200, 1, 2),
  ('Costa', 2000, 300, 2, 4),
  ('Sierra', 2500, 400, 3, 5),
  ('Selva', 3500, 700, 5, 8);

insert into public.shipping_departments (name, zone_id)
select d.name, z.id
from (values
  ('Lima', 'Lima y Callao'), ('Callao', 'Lima y Callao'),
  ('Áncash', 'Costa'), ('Ica', 'Costa'), ('La Libertad', 'Costa'), ('Lambayeque', 'Costa'),
  ('Moquegua', 'Costa'), ('Piura', 'Costa'), ('Tacna', 'Costa'), ('Tumbes', 'Costa'),
  ('Apurímac', 'Sierra'), ('Arequipa', 'Sierra'), ('Ayacucho', 'Sierra'), ('Cajamarca', 'Sierra'),
  ('Cusco', 'Sierra'), ('Huancavelica', 'Sierra'), ('Huánuco', 'Sierra'), ('Junín', 'Sierra'),
  ('Pasco', 'Sierra'), ('Puno', 'Sierra'),
  ('Amazonas', 'Selva'), ('Loreto', 'Selva'), ('Madre de Dios', 'Selva'), ('San Martín', 'Selva'), ('Ucayali', 'Selva')
) as d(name, zone)
join public.shipping_zones z on z.name = d.zone;

insert into public.shipping_settings (free_from_cents) values (50000);

alter table public.shipping_zones enable row level security;
alter table public.shipping_departments enable row level security;
alter table public.shipping_settings enable row level security;

create policy "shipping_zones: lectura publica" on public.shipping_zones for select using (true);
create policy "shipping_zones: admin escribe" on public.shipping_zones for all
  using (public.is_admin()) with check (public.is_admin());
create policy "shipping_departments: lectura publica" on public.shipping_departments for select using (true);
create policy "shipping_departments: admin actualiza" on public.shipping_departments for update
  using (public.is_admin()) with check (public.is_admin());
create policy "shipping_settings: lectura publica" on public.shipping_settings for select using (true);
create policy "shipping_settings: admin actualiza" on public.shipping_settings for update
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.shipping_zones, public.shipping_departments, public.shipping_settings from anon, authenticated;
grant select on public.shipping_zones, public.shipping_departments, public.shipping_settings to anon, authenticated;
grant insert, update, delete on public.shipping_zones to authenticated;
-- Departments and settings are fixed rows: only their values change
grant update (zone_id) on public.shipping_departments to authenticated;
grant update (free_from_cents) on public.shipping_settings to authenticated;
grant all on public.shipping_zones, public.shipping_departments, public.shipping_settings to service_role;

-- Texts with the old rates. Only the original text is touched, not an edited one
update public.faqs
set answer = 'Sí. Enviamos a los 25 departamentos. El costo y el plazo dependen de tu departamento y del peso del pedido: los ves al elegir tu dirección, antes de pagar.'
where answer = 'Sí. Enviamos a los 25 departamentos. En Lima Metropolitana y Callao el envío cuesta S/ 15 y llega en 24 a 48 horas hábiles; en provincias cuesta S/ 25 y llega en 3 a 5 días hábiles.';

update public.banners
set subtitle = 'A todo el Perú'
where subtitle = 'A todo el Perú, en 24 a 72 horas';
