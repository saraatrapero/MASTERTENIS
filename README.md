# Tenis v3

Compara las cuotas de cada partido de tenis con su precio justo y mide si tus resultados son ventaja o suerte.

## Probarla
```bash
pnpm install
pnpm dev
```
Sin configurar nada arranca con partidos inventados, avisando de ello, y guarda el diario en el navegador.

## Ponerla en marcha
Para publicarla en Amazon, sigue [docs/AMAZON.md](docs/AMAZON.md). En tu ordenador, copia `.env.example` a `.env.local`. Rellena por fases. Cada una funciona sin la siguiente.

1. **Cuotas reales.** Clave de [The Odds API](https://the-odds-api.com) en `ODDS_API_KEY`. Cupos en [docs/DATOS.md](docs/DATOS.md).
2. **Cuentas.** Proyecto nuevo en Supabase, ejecuta `supabase/migrations/0001_inicial.sql` y rellena las tres claves. En Authentication, URL Configuration, añade `https://tu-dominio/auth/callback`.
3. **Pagos.** Producto con precio mensual en Stripe y webhook a `/api/stripe/webhook` con `checkout.session.completed` y `customer.subscription.created`, `.updated` y `.deleted`. Activa el portal de clientes. Empieza en modo de pruebas.

4. **Apuestas simuladas.** Ejecuta también `0002_simulacion.sql` y sigue [docs/SIMULACION.md](docs/SIMULACION.md). Puede hacerse sin activar los pagos.

Mientras falte alguna clave de pagos, todo queda abierto. No pongas `ODDS_API_KEY` en una web pública sin pagos: tus visitantes gastarían tu cupo.

## Agentes de la app
Recolector, Guardián de datos, Mercado, Modelo Elo, Valor, Riesgo, Auditor, Cumplimiento y Evaluador, en ese orden. Son código con reglas fijas, no una IA que opine: el mismo dato da siempre el mismo resultado y no cuestan por uso. Si uno falla, no se publica ninguna señal.

En `.claude/agents` hay otros seis para seguir desarrollándola con Claude Code: cuantitativo, datos, seguridad, cumplimiento, producto y calidad.

## Comprobaciones
`pnpm check` ejecuta tipos, pruebas y compilación. Negocio y pendientes en [docs/NEGOCIO.md](docs/NEGOCIO.md).
