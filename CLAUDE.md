# Tenis v3

Compara cuotas de tenis con su precio justo y mide resultados. Next.js, Supabase y Stripe.

- `src/core`: cálculo puro, sin red ni React.
- `src/agents/pipeline.ts`: los agentes que analizan cada partido. El orden importa.
- `src/server`: claves, sesión, pagos y recorte por plan. Nunca se importa desde el navegador (salvo `gate.ts`, que no tiene secretos).
- `src/data`: fuentes de cuotas. `demo.ts` es inventado y siempre se avisa.

Reglas:
1. Ninguna cifra de rendimiento inventada. Si no hay datos, se dice.
2. Lo que es de pago se recorta en el servidor.
3. Un modelo no influye hasta batir al mercado fuera de muestra.
4. Textos en español de España, coma decimal, sin prometer ganancias.
5. `pnpm check` en verde antes de subir.
