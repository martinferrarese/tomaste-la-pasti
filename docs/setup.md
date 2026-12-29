# Configuración

Pasos para poner la app en marcha. Se hacen una sola vez.

## 1. Supabase

1. Crear un proyecto en https://supabase.com (plan Free). Región: West US (Oregon), `us-west-2`. Si se elige otra, cambiar `regions` en `vercel.json` por la de Vercel más cercana: la app consulta la base varias veces por pedido.
2. SQL Editor → pegar y correr, en orden, los archivos de `supabase/migrations/`.
3. Project Settings → API Keys: copiar la URL del proyecto, la clave pública (`anon` o `publishable`) y la secreta (`service_role` o `secret`).

## 2. Google OAuth

1. En https://console.cloud.google.com crear un proyecto.
2. "APIs y servicios" → "Pantalla de consentimiento de OAuth": tipo Externo. Agregar los dos emails como usuarios de prueba.
3. Credenciales → Crear credenciales → ID de cliente OAuth → Aplicación web.
   - URI de redireccionamiento autorizado: `https://<proyecto>.supabase.co/auth/v1/callback`
4. En Supabase → Authentication → Sign In / Providers → Google: activarlo y pegar el Client ID y el Client Secret.
5. En Supabase → Authentication → URL Configuration:
   - Site URL: `https://<app>.vercel.app`
   - Redirect URLs: `https://<app>.vercel.app/auth/callback` y `http://localhost:3000/auth/callback`

## 3. Claves VAPID

Correr `npx web-push generate-vapid-keys`.

- La clave pública va en `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- La privada va en `VAPID_PRIVATE_KEY`.

No se commitean.

## 4. Vercel

1. Importar el repo de GitHub en https://vercel.com/new.
2. Cargar todas las variables de `.env.example`. Para `CRON_SECRET`, generar un valor con `openssl rand -hex 32`.
3. Hacer el deploy. Si la URL final es distinta de la que pusiste en el paso 2.5, actualizala en Supabase.

## 5. Cron en Supabase

1. Database → Extensions: activar `pg_cron` y `pg_net`.
2. En el SQL Editor, reemplazar `<app>` y `<CRON_SECRET>` y correr:

```sql
select cron.schedule(
  'recordatorios-pasti',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://<app>.vercel.app/api/cron/recordatorios',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <CRON_SECRET>',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);
```

3. Para revisar que corre:

```sql
-- Ejecuciones del cron
select * from cron.job_run_details order by start_time desc limit 10;
-- Respuestas HTTP del endpoint
select * from net._http_response order by created desc limit 10;
```

## Desarrollo local

Copiar `.env.example` a `.env.local`, completar los valores y correr `npm run dev`.

Comandos útiles:

```bash
npm test          # tests
npm run typecheck # tipos
npm run lint      # lint
npm run build     # build de producción
```
