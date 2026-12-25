# Publicar en Amazon (AWS Amplify)

Consultado en la documentación de AWS el 25/12/2026. La consola está cambiando de versión: puede que veas unos campos u otros.

## Primera publicación, sin claves
1. Entra en la consola de AWS con tu usuario, abre **Amplify** y elige **Create new app**.
2. Elige **GitHub**, autoriza el acceso solo al repo `MASTERTENIS` y la rama `main`.
3. Si te pide la configuración:

   | Campo | Valor |
   |---|---|
   | Root directory | `./` |
   | Install command | `npm install -g pnpm@10.28.0 && pnpm install --frozen-lockfile` |
   | Build command | `pnpm build` |
   | Output directory | `.next` |

   Si no te la pide, se usa el archivo `amplify.yml` del repo.
4. Pulsa **Save and deploy**. Al terminar tendrás una dirección acabada en `amplifyapp.com` o `amplify.app`.

Debe abrirse con partidos inventados y el aviso «Datos de prueba».

## Después, las claves
1. En la app de Amplify, apartado de variables de entorno, añade las de `.env.example` que vayas a usar. Las que no empiezan por `NEXT_PUBLIC_` son secretas: si la consola ofrece marcarlas como secreto, hazlo.
2. `NEXT_PUBLIC_SITE_URL` es tu dirección de Amplify, sin barra final.
3. Usa solo letras y números en `CRON_SECRET`.
4. **Vuelve a publicar.** Los cambios de variables no se aplican hasta la siguiente publicación.
5. Pon esa misma dirección en Supabase (`https://TU-DIRECCION/auth/callback`), en la tarea de `docs/SIMULACION.md` y, si activas pagos, en Stripe.

## Gasto
- Mira qué plan te asigna la consola y sus límites: [precios de Amplify](https://aws.amazon.com/amplify/pricing/).
- Crea un aviso en **Billing and Cost Management, Budgets**, por ejemplo de 5 $ al mes. Un presupuesto avisa, no corta el gasto.
- Activa la verificación en dos pasos en la cuenta de AWS y no crees claves de acceso: no hacen falta.
