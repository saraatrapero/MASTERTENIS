/**
 * Entrena el Elo con un CSV tuyo y decide si merece influir en la app.
 *   pnpm elo resultados.csv
 * Columnas: date,winner,loser,surface,odds_w,odds_l (fecha aaaa-mm-dd; cuotas opcionales).
 * Antes de usar un histórico en una app de pago, comprueba que su licencia permite uso comercial.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { evaluateElo, runElo, type Result } from "../src/core/elo"

const file = process.argv[2]
if (!file) { console.error("Uso: pnpm elo resultados.csv"); process.exit(1) }
const [head, ...rows] = readFileSync(file, "utf8").trim().split(/\r?\n/)
const cols = head.split(",").map((s) => s.trim())
for (const c of ["date", "winner", "loser"]) if (!cols.includes(c)) { console.error(`Falta la columna ${c}`); process.exit(1) }
const results: Result[] = rows.map((line, i) => {
  const v = line.split(",")
  if (v.length !== cols.length) throw new Error(`Línea ${i + 2}: ${v.length} columnas, se esperaban ${cols.length}`)
  const r = Object.fromEntries(cols.map((c, j) => [c, v[j].trim()]))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) throw new Error(`Línea ${i + 2}: fecha no válida`)
  return { date: r.date, winner: r.winner, loser: r.loser, surface: r.surface ?? "", oddsW: Number(r.odds_w) || undefined, oddsL: Number(r.odds_l) || undefined }
})
const { ratings, preds } = runElo(results)
const ev = evaluateElo(preds)
writeFileSync("src/data/elo.json", JSON.stringify({ createdAt: new Date().toISOString(), matches: results.length, weight: ev.weight, ratings }))
console.log(`Partidos: ${results.length}. Prueba: ${ev.tested}.`)
console.log(`Error del modelo: ${ev.modelLoss.toFixed(4)}. Error del mercado: ${ev.marketLoss.toFixed(4)}. z = ${ev.z.toFixed(2)}`)
console.log(`${ev.reason}. Peso en la app: ${ev.weight}`)
