# Fuentes de datos

| Fuente | Uso | ¿Uso comercial? |
|---|---|---|
| [The Odds API](https://the-odds-api.com/terms-and-conditions.html) | Cuotas | Sí, si los datos no son el producto que se revende. Se pueden mostrar y calcular valores a partir de ellos, no redistribuirlos |
| [Jeff Sackmann / Tennis Abstract](https://www.tennisabstract.com/blog/tennis-abstract-copyright-and-database-rights/) | Históricos | **No sin su permiso** (CC BY-NC-SA). No está en este repo |
| [TML-Database](https://github.com/Tennismylife/TML-Database) | Históricos | **No sin su permiso** |

Consultado el 25/12/2026.

## Cobertura
The Odds API cubre Grand Slams, ATP y WTA 1000 y 500. Los torneos pequeños no aparecen, y hay semanas con pocos partidos o ninguno.

## Gasto de créditos
Cada torneo activo gasta 1 crédito por consulta. Con 4 torneos:

| `ODDS_TTL` | Créditos al mes | Plan |
|---|---|---|
| 21600 (6 h) | 480 | Gratis (500) |
| 3600 (1 h) | 2.880 | 20.000 créditos |
| 900 (15 min) | 11.520 | 20.000 créditos |

Es un máximo: solo se consulta cuando alguien visita la app. Con cuotas de hasta 6 horas los avisos sirven para probar, no para vender.

## Activar el modelo Elo
`pnpm elo resultados.csv`, con un histórico cuya licencia te lo permita y cuotas de cierre. El comando decide solo si el modelo merece influir.
