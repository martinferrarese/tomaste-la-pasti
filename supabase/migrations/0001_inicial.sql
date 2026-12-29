-- Tomas: una fila por día en que se tomó la pastilla.
create table public.tomas (
  id uuid primary key default gen_random_uuid(),
  fecha date not null unique,
  marcada_at timestamptz not null default now()
);

-- Configuración compartida: una sola fila.
create table public.configuracion (
  id int primary key default 1 check (id = 1),
  hora_recordatorio time not null default '23:00',
  hora_atrasado time not null default '09:00',
  inicio_uso date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date
);

insert into public.configuracion (id) values (1);

-- Dispositivos suscriptos a push.
create table public.push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creada_at timestamptz not null default now()
);

-- Registro de avisos enviados, para no repetirlos.
create table public.notificaciones_enviadas (
  tipo text not null check (tipo in ('recordatorio', 'atrasado')),
  fecha_objetivo date not null,
  enviada_at timestamptz not null default now(),
  primary key (tipo, fecha_objetivo)
);

-- RLS sin políticas: solo la clave de servicio (servidor) accede.
alter table public.tomas enable row level security;
alter table public.configuracion enable row level security;
alter table public.push_suscripciones enable row level security;
alter table public.notificaciones_enviadas enable row level security;

-- Permisos explícitos: no depender de que el proyecto exponga las tablas nuevas automáticamente.
grant usage on schema public to service_role;
grant select, insert, update, delete on
  public.tomas,
  public.configuracion,
  public.push_suscripciones,
  public.notificaciones_enviadas
to service_role;
