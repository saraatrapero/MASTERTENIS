import type { PaperBet } from "./types"

/** El cierre solo vale si se miró en la última hora antes de empezar. */
export const CLOSE_WINDOW_MIN = 60
export const MIN_VERDICT = 300
export const MIN_SEGMENT = 50
/**
 * El veredicto se consulta tras cada apuesta, y mirar muchas veces acaba dando
 * falsos positivos con el 1,96 habitual. Con 3 siguen siendo raros (hay prueba).
 */
export const Z_GREEN = 3
const Z_OFF = 2.6

export type VerdictState = "aprendiendo" | "sin-ventaja" | "ventaja" | "perdida"
export interface Measure { n: number; mean: number; lo: number; hi: number }
export interface Segment extends Measure { key: string; label: string; off: boolean }
export interface Evaluation {
  state: VerdictState
  needed: number
  /** Valor medio frente al cierre, solo con casas comprobadas y grupos encendidos. */
  close: Measure
  /** Lo mismo con todas las apuestas, para orientarse mientras se aprende. */
  all: Measure
  money: { n: number; staked: number; profit: number; lo: number; hi: number }
  segments: Segment[]
  total: number
}

export const closeEv = (b: PaperBet): number | null => {
  if (b.close_prob === null || b.close_at === null || b.result === "nula") return null
  const min = (Date.parse(b.starts_at) - Date.parse(b.close_at)) / 60_000
  return min >= 0 && min <= CLOSE_WINDOW_MIN ? b.close_prob * b.net_odds - 1 : null
}

export function measure(xs: number[], z = 1.96): Measure {
  const n = xs.length
  if (!n) return { n: 0, mean: 0, lo: 0, hi: 0 }
  const mean = xs.reduce((a, b) => a + b, 0) / n
  const se = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : Infinity
  return { n, mean, lo: n > 1 ? mean - z * se : 0, hi: n > 1 ? mean + z * se : 0 }
}

export function segmentsOf(b: { tour: string; odds: number; sport_key: string; tournament: string }) {
  const band = b.odds < 1.7 ? ["cuota:baja", "Cuotas de menos de 1,70"] : b.odds <= 2.5 ? ["cuota:media", "Cuotas de 1,70 a 2,50"] : ["cuota:alta", "Cuotas de más de 2,50"]
  return [
    { key: `circuito:${b.tour}`, label: `Circuito ${b.tour}` },
    { key: band[0], label: band[1] },
    { key: `torneo:${b.sport_key}`, label: b.tournament },
  ]
}

export function evaluate(bets: PaperBet[]): Evaluation {
  const groups = new Map<string, { label: string; xs: number[] }>()
  for (const b of bets) {
    const x = closeEv(b)
    if (x === null) continue
    for (const s of segmentsOf(b)) {
      const g = groups.get(s.key) ?? { label: s.label, xs: [] }
      g.xs.push(x)
      groups.set(s.key, g)
    }
  }
  const segments = [...groups].map(([key, g]): Segment => {
    const m = measure(g.xs, Z_OFF)
    return { key, label: g.label, ...m, off: m.n >= MIN_SEGMENT && m.hi < 0 }
  }).sort((a, b) => b.n - a.n)

  const valid = (list: PaperBet[]) => list.map(closeEv).filter((x): x is number => x !== null)
  // Quién cuenta se decidió al apuntar la apuesta, nunca al ver el resultado.
  const counted = bets.filter((b) => b.verified && !b.blocked_by.length)
  const close = measure(valid(counted), Z_GREEN)

  const done = counted.filter((b) => b.stake > 0 && (b.result === "ganada" || b.result === "perdida"))
  const staked = done.reduce((s, b) => s + b.stake, 0)
  const gain = (b: PaperBet) => (b.result === "ganada" ? b.stake * (b.net_odds - 1) : -b.stake)
  const profit = done.reduce((s, b) => s + gain(b), 0)
  const y = staked ? profit / staked : 0
  const se = done.length > 1 ? Math.sqrt((done.reduce((s, b) => s + (gain(b) - y * b.stake) ** 2, 0) * done.length) / (done.length - 1)) / staked : 0
  const money = { n: done.length, staked, profit, lo: y - 1.96 * se, hi: y + 1.96 * se }

  const state: VerdictState =
    close.n < MIN_VERDICT ? "aprendiendo"
    : close.hi < 0 ? "perdida"
    // Si el dinero contradice al cierre, manda la prudencia.
    : close.lo > 0 && !(money.n >= 100 && money.hi < 0) ? "ventaja"
    : "sin-ventaja"
  return { state, needed: Math.max(0, MIN_VERDICT - close.n), close, all: measure(valid(bets)), money, segments, total: bets.length }
}

export const offKeys = (e: Evaluation | null) => new Set(e?.segments.filter((s) => s.off).map((s) => s.key) ?? [])
