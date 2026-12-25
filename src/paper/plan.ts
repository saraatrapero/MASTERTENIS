import type { PaperBet, Query, QueryKind } from "./types"

/** Torneos con resultados en The Odds API, según su web el 24/12/2026. */
export const WITH_SCORES = new Set([
  ...["canadian_open", "china_open", "cincinnati_open", "japan_open", "shanghai_masters", "swiss_indoors", "us_open", "vienna_open", "washington_open"].map((x) => `tennis_atp_${x}`),
  ...["canadian_open", "china_open", "cincinnati_open", "guadalajara_open", "monterrey_open", "ningbo_open", "pan_pacific_open", "singapore_open", "us_open", "washington_open", "wuhan_open"].map((x) => `tennis_wta_${x}`),
])
export const CREDITS: Record<QueryKind, number> = { descubrir: 1, cierre: 1, resultado: 2 }
const MIN = 60_000

/**
 * Qué consultar en esta pasada sin salirse del cupo mensual. El cierre tiene
 * prioridad: sin él, una apuesta ya apuntada no sirve para medir nada.
 */
export function plan(o: { now: Date; sports: string[]; open: PaperBet[]; monthQueries: Query[]; cap: number; discoverHours: number }) {
  const t = o.now.getTime()
  let used = o.monthQueries.reduce((s, q) => s + q.credits, 0)
  const out: { sport: string; kind: QueryKind }[] = []
  const last = (sport: string, kinds: QueryKind[]) =>
    Math.max(-Infinity, ...o.monthQueries.filter((q) => q.sport_key === sport && kinds.includes(q.kind)).map((q) => Date.parse(q.at)))
  const push = (sport: string, kind: QueryKind, limit: number) => {
    if (used + CREDITS[kind] > limit) return
    used += CREDITS[kind]
    out.push({ sport, kind })
  }

  const closing = new Set(o.open.filter((b) => {
    const left = Date.parse(b.starts_at) - t
    const seen = b.close_at ? Date.parse(b.starts_at) - Date.parse(b.close_at) : Infinity
    return left > 0 && left <= 25 * MIN && seen > 25 * MIN
  }).map((b) => b.sport_key))
  for (const s of closing) push(s, "cierre", o.cap)

  const results = new Set(o.open.filter((b) => {
    const since = t - Date.parse(b.starts_at)
    return WITH_SCORES.has(b.sport_key) && since > 4 * 60 * MIN && since < 3 * 24 * 60 * MIN
  }).map((b) => b.sport_key))
  for (const s of results) if (t - last(s, ["resultado"]) > 20 * 60 * MIN) push(s, "resultado", o.cap * 0.9)

  for (const s of o.sports)
    if (!closing.has(s) && t - last(s, ["descubrir"]) >= o.discoverHours * 60 * MIN - 5 * MIN) push(s, "descubrir", o.cap * 0.7)
  return out
}

/**
 * Ganador por sets. Si no hay un final normal (retirada, formato raro) devuelve
 * null: es mejor dejarla pendiente que inventar un resultado.
 */
export function winnerFrom(e: { sport_key: string; home: string; away: string; completed: boolean; scores: { name: string; score: string }[] | null }): "home" | "away" | null {
  if (!e.completed || !e.scores) return null
  const n = (name: string) => {
    const s = e.scores!.find((x) => x.name === name)?.score
    return s !== undefined && /^\d$/.test(s) ? Number(s) : NaN
  }
  const [h, a] = [n(e.home), n(e.away)]
  const need = /^tennis_atp_(aus_open|french_open|wimbledon|us_open)/.test(e.sport_key) ? 3 : 2
  if (h === need && a < need) return "home"
  if (a === need && h < need) return "away"
  return null
}
