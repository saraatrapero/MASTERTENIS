# Apuestas simuladas

La app apunta cada aviso con una banca ficticia de 1.000 €, vuelve a mirar la cuota justo antes del partido y calcula si aquella cuota valía la pena.

## Ponerla en marcha
1. Ejecuta `supabase/migrations/0002_simulacion.sql` después de la primera.
2. Rellena `ODDS_API_KEY`, las claves de Supabase y `CRON_SECRET`.
3. **`VERIFIED_BOOKS`**: las casas donde puedes apostar en España, con su clave de The Odds API. Comprueba la licencia en la web de la DGOJ. Sin esta lista el veredicto no avanza. Si ninguna casa de la API opera en España, los avisos no te sirven aunque salgan positivos.
4. En Supabase, activa las extensiones `pg_cron` y `pg_net` y ejecuta, con tu dominio y tu clave:

```sql
select vault.create_secret('TU_CRON_SECRET', 'cron_secret');
select cron.schedule('simular', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://TU-DOMINIO/api/cron/simular',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 60000)
$$);
```

## Cómo decide
- **Medida:** probabilidad justa al cierre × cuota apuntada − 1. No depende de quién ganó, así que necesita muchas menos apuestas que mirar el dinero.
- **Cierre válido:** visto en la última hora antes de empezar.
- **Veredicto:** desde 300 apuestas válidas, y solo positivo si queda a más de 3 errores estándar del cero.
- **Apagar un grupo:** 50 apuestas o más y pérdida clara. Sus avisos se siguen midiendo, sin contar en el veredicto.
- **Trampas que evita:** no se puede cambiar ni borrar una predicción, y qué cuenta se fija al apuntarla.

## Resultados
The Odds API da resultados en 20 de 53 torneos de tenis. No están el Open de Australia, Roland Garros ni Wimbledon. Los demás, y las retiradas, los cierra a mano quien esté en `OWNER_EMAILS`, desde Pruebas. El veredicto no espera por ellos.

## Créditos
El tope es `ODDS_MONTHLY_CREDITS`. Buscar avisos usa como mucho el 70 %; el resto se guarda para los cierres. Con el plan gratuito saldrán pocos avisos y llegar a 300 puede llevar muchos meses.

## Un veredicto positivo no basta
Antes de poner dinero, comprueba a mano 30 avisos: ¿seguía la cuota al abrir la casa?, ¿te dejaba apostar ese importe? La simulación supone que sí.
