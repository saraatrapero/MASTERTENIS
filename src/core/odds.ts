import type { Fair, Quote } from "./types"

/** Margen de la casa: cuánto suman de más las probabilidades implícitas. */
export const margin = (a: number, b: number) => 1 / a + 1 / b - 1

/**
 * Quita el margen con el método de potencias: busca k tal que (1/a)^k + (1/b)^k = 1.
 * Reparte más margen al no favorito que el reparto proporcional, que es como
 * suele estar cargado en la práctica.
 */
export function noVig(a: number, b: number): [number, number] {
  if (!(a > 1) || !(b > 1)) throw new RangeError("Las cuotas deben ser mayores que 1")
  const pa = 1 / a
  const pb = 1 / b
  let lo = 0.01
  let hi = 50
  for (let i = 0; i < 100; i++) {
    const k = (lo + hi) / 2
    if (pa ** k + pb ** k > 1) lo = k
    else hi = k
  }
  const p = pa ** ((lo + hi) / 2)
  return [p, 1 - p]
}

export function median(xs: number[]): number {
  if (!xs.length) throw new RangeError("Mediana de una lista vacía")
  const s = [...xs].sort((x, y) => x - y)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * Probabilidad justa según el mercado. `exclude` deja fuera a la casa que se
 * evalúa: si no, una cuota desviada se validaría en parte a sí misma.
 */
export function fairFromMarket(quotes: Quote[], opts: { reference: string; exclude?: string; minBooks?: number }): Fair | null {
  const pool = quotes.filter((q) => q.book !== opts.exclude)
  const ref = pool.find((q) => q.book === opts.reference)
  if (ref) {
    const [home, away] = noVig(ref.home, ref.away)
    return { home, away, source: "referencia", books: pool.length }
  }
  if (pool.length < (opts.minBooks ?? 4)) return null
  const home = median(pool.map((q) => noVig(q.home, q.away)[0]))
  return { home, away: 1 - home, source: "mediana", books: pool.length }
}

/** Los mercados de intercambio cobran comisión sobre la ganancia. */
export const netOdds = (odds: number, commission: number) => 1 + (odds - 1) * (1 - commission)

export const expectedValue = (prob: number, odds: number) => prob * odds - 1

/** Kelly fraccionado con tope. Nunca devuelve una apuesta negativa. */
export function kelly(prob: number, odds: number, fraction = 0.25, cap = 0.02): number {
  if (!(odds > 1)) return 0
  const f = (prob * odds - 1) / (odds - 1)
  return Math.min(cap, Math.max(0, f * fraction))
}

/** Combinada: las cuotas se multiplican, y el margen que pagas también. */
export function parlay(legs: { odds: number; prob: number }[]) {
  const odds = legs.reduce((x, l) => x * l.odds, 1)
  const prob = legs.reduce((x, l) => x * l.prob, 1)
  return { odds, prob, ev: legs.length ? prob * odds - 1 : 0 }
}
