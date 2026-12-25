import type { Bet } from "./types"

export const betProfit = (b: Pick<Bet, "odds" | "stake" | "result">) =>
  b.result === "ganada" ? b.stake * (b.odds - 1) : b.result === "perdida" ? -b.stake : 0

export type Verdict = "sin-datos" | "muestra-corta" | "sin-evidencia" | "ventaja" | "desventaja"

export const MIN_SAMPLE = 100

export function summarize(bets: Bet[]) {
  const done = bets.filter((b) => b.result === "ganada" || b.result === "perdida")
  const staked = done.reduce((s, b) => s + b.stake, 0)
  const profit = done.reduce((s, b) => s + betProfit(b), 0)
  const n = done.length
  const yieldPct = staked ? profit / staked : 0

  // Error estándar del yield como cociente beneficio/apostado.
  let ci: [number, number] | null = null
  if (n >= 2 && staked) {
    const ss = done.reduce((s, b) => s + (betProfit(b) - yieldPct * b.stake) ** 2, 0)
    const se = Math.sqrt((ss * n) / (n - 1)) / staked
    ci = [yieldPct - 1.96 * se, yieldPct + 1.96 * se]
  }

  const closed = bets.filter((b) => b.closing_odds && b.closing_odds > 1 && b.result !== "nula")
  const clv = closed.length ? closed.reduce((s, b) => s + (b.odds / b.closing_odds! - 1), 0) / closed.length : null

  let peak = 0, acc = 0, drawdown = 0
  for (const b of [...done].sort((x, y) => x.placed_at.localeCompare(y.placed_at))) {
    acc += betProfit(b)
    peak = Math.max(peak, acc)
    drawdown = Math.max(drawdown, peak - acc)
  }

  const verdict: Verdict =
    n === 0 ? "sin-datos"
    : n < MIN_SAMPLE || !ci ? "muestra-corta"
    : ci[0] > 0 ? "ventaja"
    : ci[1] < 0 ? "desventaja"
    : "sin-evidencia"

  return {
    n, staked, profit, yieldPct, ci, clv, clvCount: closed.length, drawdown, verdict,
    pending: bets.filter((b) => b.result === "pendiente").length,
    hitRate: n ? done.filter((b) => b.result === "ganada").length / n : 0,
  }
}

/** Apuestas necesarias para distinguir una ventaja del azar (95 % confianza, 80 % potencia). */
export function sampleNeeded(edge: number, odds: number): number {
  if (!(Math.abs(edge) > 0) || !(odds > 1)) return Infinity
  const p = (1 + edge) / odds
  if (p <= 0 || p >= 1) return Infinity
  const variance = p * (1 - p) * odds ** 2
  return Math.ceil(((1.96 + 0.8416) ** 2 * variance) / edge ** 2)
}

/** Generador con semilla: la misma simulación da siempre el mismo resultado. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function simulate(o: { edge: number; odds: number; stake: number; bets: number; runs?: number; seed?: number }) {
  const p = Math.min(1, Math.max(0, (1 + o.edge) / o.odds))
  const runs = o.runs ?? 1000
  const rand = rng(o.seed ?? 7)
  const paths: number[][] = []
  const step = Math.max(1, Math.floor(o.bets / 50))
  for (let r = 0; r < runs; r++) {
    let bank = 1
    const path = [1]
    for (let i = 1; i <= o.bets; i++) {
      const s = bank * o.stake
      bank += rand() < p ? s * (o.odds - 1) : -s
      if (i % step === 0 || i === o.bets) path.push(bank)
    }
    paths.push(path)
  }
  const at = (q: number) => paths[0].map((_, i) => {
    const xs = paths.map((x) => x[i]).sort((a, b) => a - b)
    return xs[Math.min(xs.length - 1, Math.floor(q * xs.length))]
  })
  const ends = paths.map((x) => x[x.length - 1])
  return {
    p5: at(0.05), p50: at(0.5), p95: at(0.95),
    losing: ends.filter((x) => x < 1).length / runs,
    halved: ends.filter((x) => x < 0.5).length / runs,
  }
}
