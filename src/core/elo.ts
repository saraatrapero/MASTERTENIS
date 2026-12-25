import { noVig } from "./odds"

export interface Result {
  date: string
  winner: string
  loser: string
  surface: string
  /** Cuotas de cierre, si se tienen: permiten comparar el modelo con el mercado. */
  oddsW?: number
  oddsL?: number
}

export interface EloFile {
  createdAt: string
  matches: number
  /** Peso del modelo frente al mercado. 0 = no ha demostrado que aporte nada. */
  weight: number
  ratings: Record<string, { r: number; n: number }>
}

const K = (n: number) => 250 / (n + 5) ** 0.4
export const eloProb = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400))
export const normName = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim()

/** Recorre los partidos en orden; cada predicción usa solo partidos anteriores. */
export function runElo(results: Result[]) {
  const all = new Map<string, { r: number; n: number }>()
  const get = (k: string) => {
    let v = all.get(k)
    if (!v) all.set(k, (v = { r: 1500, n: 0 }))
    return v
  }
  const preds: { model: number; market: number | null; ready: boolean }[] = []
  for (const m of [...results].sort((a, b) => a.date.localeCompare(b.date))) {
    const w = get(normName(m.winner))
    const l = get(normName(m.loser))
    const p = eloProb(w.r, l.r)
    preds.push({
      model: p,
      market: m.oddsW && m.oddsL && m.oddsW > 1 && m.oddsL > 1 ? noVig(m.oddsW, m.oddsL)[0] : null,
      ready: w.n >= 10 && l.n >= 10,
    })
    w.r += K(w.n) * (1 - p)
    l.r -= K(l.n) * (1 - p)
    w.n++
    l.n++
  }
  return { ratings: Object.fromEntries(all), preds }
}

const logLoss = (p: number) => -Math.log(Math.min(1 - 1e-9, Math.max(1e-9, p)))
export const blend = (model: number, market: number, w: number) => w * model + (1 - w) * market

/**
 * Decide cuánto pesa el modelo. El peso se elige con el 60 % más antiguo y se
 * comprueba en el 40 % más reciente: si ahí no mejora al mercado de forma
 * estadísticamente clara, el peso es 0 y el modelo no influye en nada.
 */
export function evaluateElo(preds: ReturnType<typeof runElo>["preds"]) {
  const usable = preds.filter((p) => p.ready && p.market !== null) as { model: number; market: number }[]
  const cut = Math.floor(usable.length * 0.6)
  const train = usable.slice(0, cut)
  const test = usable.slice(cut)
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
  if (test.length < 200) return { weight: 0, tested: test.length, z: 0, modelLoss: NaN, marketLoss: NaN, reason: "Hacen falta al menos 200 partidos de prueba con cuotas" }

  let best = 0, bestLoss = Infinity
  for (let w = 0; w <= 0.501; w += 0.05) {
    const loss = mean(train.map((p) => logLoss(blend(p.model, p.market, w))))
    if (loss < bestLoss) { bestLoss = loss; best = w }
  }
  const gain = test.map((p) => logLoss(p.market) - logLoss(blend(p.model, p.market, best)))
  const g = mean(gain)
  const sd = Math.sqrt(mean(gain.map((x) => (x - g) ** 2)))
  const z = sd ? g / (sd / Math.sqrt(gain.length)) : 0
  const passes = best > 0 && z > 1.96
  return {
    weight: passes ? Number(best.toFixed(2)) : 0,
    tested: test.length, z,
    modelLoss: mean(test.map((p) => logLoss(p.model))),
    marketLoss: mean(test.map((p) => logLoss(p.market))),
    reason: passes ? "Mejora al mercado fuera de muestra" : "No mejora al mercado fuera de muestra",
  }
}
