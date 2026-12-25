import { runAgents, type Config } from "@/agents/pipeline"
import type { EloFile } from "@/core/elo"
import { fairFromMarket } from "@/core/odds"
import type { Match } from "@/core/types"
import { evaluate, offKeys, segmentsOf, type Evaluation } from "./evaluate"
import { CREDITS, plan, winnerFrom } from "./plan"
import { PAPER_BANK, type NewPaperBet, type PaperBet, type Query, type Snapshot } from "./types"

export interface Store {
  openBets(): Promise<PaperBet[]>
  allBets(): Promise<PaperBet[]>
  monthQueries(now: Date): Promise<Query[]>
  logQuery(q: Query): Promise<void>
  saveSnapshot(s: Snapshot): Promise<void>
  addBets(b: NewPaperBet[]): Promise<number>
  updateBet(id: string, p: Partial<Pick<PaperBet, "close_prob" | "close_at" | "starts_at" | "result">>): Promise<void>
  evaluation(): Promise<Evaluation | null>
  saveState(e: Evaluation, run: RunLog): Promise<void>
}
export interface Score { id: string; home: string; away: string; completed: boolean; scores: { name: string; score: string }[] | null }
export interface Source { sports(): Promise<string[]>; odds(sport: string): Promise<Match[]>; scores(sport: string): Promise<Score[]> }
export interface RunLog { at: string; queries: number; added: number; closed: number; settled: number; credits: number; cap: number; errors: string[] }

/** Con menos margen, el partido podría empezar sin haber visto el cierre. */
const MIN_LEAD = 45 * 60_000

export async function tick(d: { now: Date; store: Store; source: Source; cfg: Partial<Config>; elo: EloFile | null; cap: number; discoverHours: number }): Promise<RunLog> {
  const { store, source, now } = d
  const at = now.toISOString()
  const [sports, open, monthQueries, before] = await Promise.all([source.sports(), store.openBets(), store.monthQueries(now), store.evaluation()])
  const off = offKeys(before)
  const log: RunLog = { at, queries: 0, added: 0, closed: 0, settled: 0, credits: monthQueries.reduce((s, q) => s + q.credits, 0), cap: d.cap, errors: [] }

  for (const { sport, kind } of plan({ now, sports, open, monthQueries, cap: d.cap, discoverHours: d.discoverHours })) {
    try {
      // Se anota antes de pedir: si algo falla después, el gasto ya consta.
      await store.logQuery({ sport_key: sport, kind, credits: CREDITS[kind], at })
      log.queries++
      log.credits += CREDITS[kind]
      const mine = open.filter((b) => b.sport_key === sport)

      if (kind === "resultado") {
        for (const s of await source.scores(sport)) {
          const bet = mine.find((b) => b.event_id === s.id)
          const w = bet && winnerFrom({ ...s, sport_key: sport })
          if (!bet || !w) continue
          await store.updateBet(bet.id, { result: w === bet.side ? "ganada" : "perdida" })
          log.settled++
        }
        continue
      }

      const matches = await source.odds(sport)
      await store.saveSnapshot({ sport_key: sport, matches, fetched_at: at })

      const cfg = { ...d.cfg, maxAgeMin: 10 }
      const out = runAgents(matches, { now, cfg, elo: d.elo })
      for (const b of mine) {
        const listed = matches.find((m) => m.id === b.event_id)
        if (!listed || !(Date.parse(listed.start) > now.getTime())) continue
        const clean = out.matches.find((m) => m.id === b.event_id)
        const fair = clean && fairFromMarket(clean.quotes, { reference: d.cfg.reference ?? "pinnacle", exclude: b.book })
        await store.updateBet(b.id, { starts_at: listed.start, ...(fair ? { close_prob: fair[b.side], close_at: at } : {}) })
        if (fair) log.closed++
      }

      if (out.reports.some((r) => r.status === "bloqueo")) { log.errors.push(`${sport}: un agente se ha detenido`); continue }
      const rows = out.signals.flatMap((s): NewPaperBet[] => {
        const m = out.matches.find((x) => x.id === s.matchId)!
        if (Date.parse(m.start) - now.getTime() < MIN_LEAD) return []
        const base = { sport_key: sport, tour: m.tour, tournament: m.tournament, odds: s.odds }
        return [{
          ...base, event_id: m.id, home: m.home, away: m.away, side: s.side, book: s.book, title: s.title,
          net_odds: s.netOdds, prob: s.prob, ev: s.ev, stake: Math.round(s.stake * PAPER_BANK * 100) / 100,
          verified: (d.cfg.verifiedBooks ?? []).includes(s.book),
          blocked_by: segmentsOf(base).map((x) => x.key).filter((k) => off.has(k)), starts_at: m.start,
        }]
      })
      if (rows.length) log.added += await store.addBets(rows)
    } catch (e) {
      log.errors.push(`${sport}: ${e instanceof Error && e.name === "Error" ? e.message : "respuesta inesperada"}`)
    }
  }
  await store.saveState(evaluate(await store.allBets()), log)
  return log
}
