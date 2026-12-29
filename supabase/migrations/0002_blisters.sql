-- Blisters: solo la fecha de la primera pastilla. El resto se calcula.
create table public.blisters (
  id uuid primary key default gen_random_uuid(),
  inicio date not null unique,
  creado_at timestamptz not null default now()
);

-- Igual que las demás tablas: solo accede el servidor.
alter table public.blisters enable row level security;
grant select, insert, update, delete on public.blisters to service_role;
