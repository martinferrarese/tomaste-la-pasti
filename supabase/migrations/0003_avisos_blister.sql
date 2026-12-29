-- Avisos nuevos: conseguir la caja y empezar el blister.
alter table public.notificaciones_enviadas
  drop constraint notificaciones_enviadas_tipo_check,
  add constraint notificaciones_enviadas_tipo_check
    check (tipo in ('recordatorio', 'atrasado', 'caja', 'blister-nuevo'));
