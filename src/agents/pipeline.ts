import type { EloFile } from "@/core/elo"
import { blend, eloProb, normName } from "@/core/elo"
import { expectedValue, fairFromMarket, kelly, netOdds } from "@/core/odds"
import type { Fair, Match, Signal } from "@/core/types"

export interface Config {
  reference: string
  minBooks: number
  minEv: number
  /** Por encima de esto lo normal es un error de datos, no un regalo. */
  maxEv: number
  kellyFraction: number
  maxStake: number
  maxAgeMin: number
  exchangeCommission: number
  /** Operadores que tú has comprobado que tienen licencia. */
  verifiedBooks: string[]
}

export const DEFAULTS: Config = {
  reference: "pinnacle", minBooks: 4, minEv: 0.02, maxEv: 0.12,
  kellyFraction: 0.25, maxStake: 0.02, maxAgeMin: 60, exchangeCommission: 0.05, verifiedBooks: [],
}

export type AgentStatus = "ok" | "aviso" | "bloqueo"
export interface AgentReport { id: string; name: string; status: AgentStatus; summary: string; details: string[] }
export interface AnalyzedMatch extends Match { fair: Fair | null }

export interface Context {
  now: Date
  cfg: Config
  matches: AnalyzedMatch[]
  signals: Signal[]
  elo: EloFile | null
}

interface Agent { id: string; name: string; role: string; run(c: Context): Omit<AgentReport, "id" | "name"> }

const n = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`
const isExchange = (book: string) => /betfair_ex|smarkets|matchbook/.test(book)
const commission = (book: string, c: Config) => (isExchange(book) ? c.exchangeCommission : 0)

const guardian: Agent = {
  id: "guardian", name: "Guardián de datos",
  role: "Descarta partidos empezados, cuotas viejas y precios imposibles.",
  run(c) {
    const details: string[] = []
    let dropped = 0
    const started = c.matches.filter((m) => !(Date.parse(m.start) > c.now.getTime())).length
    c.matches = c.matches.filter((m) => Date.parse(m.start) > c.now.getTime())
    for (const m of c.matches) {
      const seen = new Set<string>()
      m.quotes = m.quotes.filter((q) => {
        const age = (c.now.getTime() - Date.parse(q.updatedAt)) / 60_000
        const sum = 1 / q.home + 1 / q.away
        const good = q.home > 1 && q.away > 1 && age <= c.cfg.maxAgeMin && sum > 0.97 && sum < 1.25 && !seen.has(q.book)
        if (good) seen.add(q.book)
        else dropped++
        return good
      })
    }
    if (started) details.push(`${n(started, "partido ya empezado", "partidos ya empezados")}, fuera`)
    if (dropped) details.push(`${dropped} cuotas descartadas por viejas, repetidas o incoherentes`)
    return { status: dropped ? "aviso" : "ok", summary: `${c.matches.length} partidos con datos válidos`, details }
  },
}

const market: Agent = {
  id: "mercado", name: "Mercado",
  role: "Quita el margen de las casas y calcula la probabilidad justa.",
  run(c) {
    for (const m of c.matches) m.fair = fairFromMarket(m.quotes, c.cfg)
    const without = c.matches.filter((m) => !m.fair)
    const ref = c.matches.filter((m) => m.fair?.source === "referencia").length
    return {
      status: without.length ? "aviso" : "ok",
      summary: `${c.matches.length - without.length} partidos con precio justo (${ref} con casa de referencia)`,
      details: without.map((m) => `${m.home} – ${m.away}: menos de ${c.cfg.minBooks} casas, sin precio`),
    }
  },
}

const model: Agent = {
  id: "modelo", name: "Modelo Elo",
  role: "Solo corrige al mercado si ha demostrado mejorarlo en partidos que no había visto.",
  run(c) {
    if (!c.elo) return { status: "ok", summary: "Se abstiene: no hay histórico cargado", details: [] }
    if (c.elo.weight <= 0) return { status: "ok", summary: "Se abstiene: no superó al mercado en la prueba", details: [] }
    let used = 0
    for (const m of c.matches) {
      const h = c.elo.ratings[normName(m.home)]
      const a = c.elo.ratings[normName(m.away)]
      if (!m.fair || !h || !a || h.n < 10 || a.n < 10) continue
      m.fair.home = blend(eloProb(h.r, a.r), m.fair.home, c.elo.weight)
      m.fair.away = 1 - m.fair.home
      used++
    }
    return { status: "ok", summary: `Ajusta ${used} partidos con peso ${c.elo.weight}`, details: [] }
  },
}

/** Probabilidad para juzgar a una casa: sin contar su propia cuota, más el ajuste del modelo. */
function probFor(m: AnalyzedMatch, book: string, c: Context): { home: number; away: number } | null {
  const base = fairFromMarket(m.quotes, c.cfg)
  const own = fairFromMarket(m.quotes, { ...c.cfg, exclude: book })
  if (!base || !own || !m.fair) return null
  const home = Math.min(0.99, Math.max(0.01, own.home + (m.fair.home - base.home)))
  return { home, away: 1 - home }
}

const value: Agent = {
  id: "valor", name: "Valor",
  role: "Busca la mejor cuota de cada jugador y la compara con el precio justo.",
  run(c) {
    c.signals = []
    for (const m of c.matches) {
      const options: Signal[] = []
      for (const q of m.quotes) {
        if (q.book === c.cfg.reference) continue
        // Con lista de casas comprobadas, solo se avisa de esas: una cuota donde no puedes apostar no sirve.
        if (c.cfg.verifiedBooks.length && !c.cfg.verifiedBooks.includes(q.book)) continue
        const prob = probFor(m, q.book, c)
        if (!prob) continue
        for (const side of ["home", "away"] as const) {
          const net = netOdds(q[side], commission(q.book, c.cfg))
          const ev = expectedValue(prob[side], net)
          if (ev >= c.cfg.minEv) options.push({ matchId: m.id, side, player: m[side], book: q.book, title: q.title, odds: q[side], netOdds: net, prob: prob[side], fairOdds: 1 / prob[side], ev, stake: 0 })
        }
      }
      // Una señal por partido: apostar a los dos lados no tiene sentido aquí.
      options.sort((x, y) => y.ev - x.ev)
      if (options[0]) c.signals.push(options[0])
    }
    c.signals.sort((x, y) => y.ev - x.ev)
    return { status: "ok", summary: c.signals.length ? `${n(c.signals.length, "cuota", "cuotas")} por encima del precio justo` : "Ninguna cuota supera el precio justo", details: [] }
  },
}

const risk: Agent = {
  id: "riesgo", name: "Riesgo",
  role: "Limita cuánto arriesgar con un cuarto de Kelly y un tope por apuesta.",
  run(c) {
    for (const s of c.signals) s.stake = kelly(s.prob, s.netOdds, c.cfg.kellyFraction, c.cfg.maxStake)
    const total = c.signals.reduce((x, s) => x + s.stake, 0)
    const limit = 0.06
    const details: string[] = []
    if (total > limit) {
      for (const s of c.signals) s.stake *= limit / total
      details.push("Importes reducidos para no pasar del 6 % de la banca a la vez")
    }
    return { status: "ok", summary: `Tope del ${c.cfg.maxStake * 100} % de la banca por apuesta`, details }
  },
}

const auditor: Agent = {
  id: "auditor", name: "Auditor",
  role: "Vuelve a hacer las cuentas y retira las señales demasiado buenas para ser verdad.",
  run(c) {
    const details: string[] = []
    c.signals = c.signals.filter((s) => {
      const m = c.matches.find((x) => x.id === s.matchId)
      const q = m?.quotes.find((x) => x.book === s.book)
      const drop = (why: string) => { details.push(`${s.player} en ${s.title}: ${why}`); return false }
      if (!q || q[s.side] !== s.odds) return drop("la cuota no coincide con la fuente")
      if (Math.abs(s.prob * s.netOdds - 1 - s.ev) > 1e-9) return drop("las cuentas no cuadran")
      if (s.ev > c.cfg.maxEv) return drop("diferencia excesiva, probable error de datos")
      if (s.stake > c.cfg.maxStake + 1e-9 || s.stake < 0) return drop("importe fuera de límites")
      return true
    })
    return { status: details.length ? "aviso" : "ok", summary: `${n(c.signals.length, "señal aprobada", "señales aprobadas")}, ${n(details.length, "retirada", "retiradas")}`, details }
  },
}

const compliance: Agent = {
  id: "cumplimiento", name: "Cumplimiento",
  role: "Marca los operadores cuya licencia no has comprobado. La app no enlaza a ninguno.",
  run(c) {
    const books = new Map(c.matches.flatMap((m) => m.quotes.map((q) => [q.book, q.title] as const)))
    const pending = [...books].filter(([k]) => !c.cfg.verifiedBooks.includes(k)).map(([, t]) => t)
    return {
      status: pending.length ? "aviso" : "ok",
      summary: pending.length ? `${n(pending.length, "operador", "operadores")} sin licencia comprobada` : "Todos los operadores comprobados",
      details: pending.length ? [pending.join(", ")] : [],
    }
  },
}

export const COLLECTOR = { id: "recolector", name: "Recolector", role: "Descarga las cuotas de los torneos ATP y WTA en juego." }
export const EVALUATOR = { id: "evaluador", name: "Evaluador", role: "Mide los avisos con apuestas simuladas y apaga los grupos que pierden." }
export const AGENTS: Agent[] = [guardian, market, model, value, risk, auditor, compliance]

/**
 * Ejecuta los agentes en orden. Si uno falla, el proceso se corta y no se
 * publica ninguna señal: es preferible no decir nada a decir algo sin revisar.
 */
export function runAgents(matches: Match[], opts: { now: Date; cfg?: Partial<Config>; elo?: EloFile | null; agents?: Agent[] }) {
  const c: Context = {
    now: opts.now, cfg: { ...DEFAULTS, ...opts.cfg }, elo: opts.elo ?? null, signals: [],
    matches: matches.map((m) => ({ ...m, quotes: m.quotes.map((q) => ({ ...q })), fair: null })),
  }
  const reports: AgentReport[] = []
  for (const a of opts.agents ?? AGENTS) {
    try {
      reports.push({ id: a.id, name: a.name, ...a.run(c) })
    } catch (e) {
      reports.push({ id: a.id, name: a.name, status: "bloqueo", summary: "Ha fallado: no se publica ninguna señal", details: [e instanceof Error ? e.message : "Error desconocido"] })
      c.signals = []
      break
    }
  }
  c.matches.sort((a, b) => a.start.localeCompare(b.start))
  return { matches: c.matches, signals: c.signals, reports }
}
