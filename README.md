# Monti (app para fundadores)

Next.js 16 + Supabase + Claude. Gastos con foto del recibo, presupuesto por porcentaje, metas con plan semanal y metas compartidas en pareja.

## Puesta en marcha

1. **Supabase**: crea un proyecto en supabase.com. En *SQL Editor*, pega y ejecuta, en orden, `supabase/migrations/0001_init.sql` y `0002_goal_guests.sql`.
2. En Supabase → *Authentication → URL Configuration*:
   - *Site URL*: la URL de la app (local: `http://localhost:3000`).
   - *Redirect URLs*: agrega `http://localhost:3000/auth/callback` y `https://TU-DOMINIO/auth/callback`.
3. **Correo con código**: en Supabase → *Authentication → Emails → Magic Link*, cambia el asunto y el cuerpo para que incluyan el código:
   - Asunto: `Tu código para entrar a Monti`
   - Cuerpo: `<h2>Tu código es {{ .Token }}</h2><p>Escríbelo en Monti para entrar. Vence en 1 hora.</p>`
   Sin `{{ .Token }}` el correo solo trae el link y en iPhone abre Safari en vez de la app instalada.
4. **Claude**: crea una API key en console.anthropic.com.
5. Copia `.env.example` a `.env.local` y llena las tres variables.
6. `npm install` y luego `npm run dev`. Abre http://localhost:3000.

## Publicar (Vercel)

1. Sube la carpeta a un repositorio de GitHub e impórtalo en vercel.com.
2. En *Settings → Environment Variables* agrega las mismas tres variables.
3. Agrega la URL de Vercel en las *Redirect URLs* de Supabase.

## Cobros (Recurrente)

Membresía de fundador en quetzales: Q45 al mes o Q449 al año (cámbialos en `src/lib/pricing.ts`). Quien ya usaba la app recibe 30 días gratis a partir del día en que corres la migración 0003. Los invitados a metas no pagan.

Orden importante: **primero la base de datos, después subir el código**. Si el código sube antes de la migración, todos quedan bloqueados.

1. **Base de datos**: en Supabase → *SQL Editor*, ejecuta `supabase/migrations/0003_billing.sql`. Ahí empieza la prueba de 30 días.
2. **Secreto del servidor**: en el mismo editor ejecuta
   `insert into public.billing_config (webhook_secret) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) returning webhook_secret;`
   y copia el valor que devuelve a `BILLING_DB_SECRET` (en `.env.local` y en Vercel). Solo el servidor lo conoce.
3. **Llave de Recurrente**: en Recurrente → *Configuración → Desarrolladores → Sandbox* crea un Sandbox y copia su llave `sk_test_...` a `RECURRENTE_SECRET_KEY` en `.env.local`.
4. **Productos y webhook** (guardan los ids en `.env.local` sin mostrar secretos):
   - `node --env-file=.env.local scripts/recurrente-setup.mts check`
   - `node --env-file=.env.local scripts/recurrente-setup.mts products`
   - `node --env-file=.env.local scripts/recurrente-setup.mts webhook https://TU-DOMINIO/api/webhooks/recurrente`
5. **Vercel**: copia a *Environment Variables* `RECURRENTE_SECRET_KEY`, `RECURRENTE_PRICE_MONTHLY`, `RECURRENTE_PRICE_YEARLY`, `RECURRENTE_WEBHOOK_SECRET` y `BILLING_DB_SECRET`. Sube el código y haz *Redeploy*.
6. **Prueba**: en la app ve a Ajustes → Suscribirme y paga con la tarjeta de prueba `4242 4242 4242 4242`. Debe volver a la app con la membresía activa. La tarjeta `4000 0000 0000 0002` simula un rechazo.
7. **Pasar a real**: pon la llave `sk_live_...` en `RECURRENTE_SECRET_KEY`, corre otra vez `products --force` y `webhook ...` (los ids y el webhook son distintos en el ambiente real), actualiza las variables en Vercel y haz *Redeploy*.

Cómo funciona: `src/app/suscripcion/` (pantalla de planes y regreso del pago), `src/app/api/webhooks/recurrente/route.ts` (recibe los avisos firmados de Recurrente), `src/lib/billing.ts` (cliente de la API) y `src/lib/pricing.ts` (precios y regla de acceso). El estado de la suscripción se guarda en `profiles` y solo cambia desde el servidor, con la función `billing_apply` y el secreto de `BILLING_DB_SECRET`; así la app nunca usa la llave de servicio de Supabase.

## Cómo está armado

- `src/app/(app)/`: pantallas con sesión (inicio, presupuesto, agregar, metas, gastos, ajustes).
- `src/app/api/scan/route.ts`: recibe la foto, la guarda en Storage y la lee con Claude.
- `src/lib/receipt.ts`: lectura del recibo. Usa `claude-haiku-5-5` y pasa a `claude-sonnet-5-5` solo si la confianza es menor a 80%.
- `src/app/actions.ts`: todas las escrituras (gastos, reglas, presupuesto, metas, aportes, invitaciones).
- `supabase/migrations/0001_init.sql`: tablas, reglas de acceso (RLS) y funciones para metas compartidas.
