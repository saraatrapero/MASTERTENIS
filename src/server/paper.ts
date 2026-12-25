import "server-only"
import { tick, type RunLog, type Store } from "@/paper/tick"
import type { Evaluation } from "@/paper/evaluate"
import type { PaperBet, Query, Snapshot } from "@/paper/types"
import type { EloFile } from "@/core/elo"
import eloJson from "@/data/elo.json"
import { fetchOdds, fetchScores, listSports } from "@/data/odds-api"
import { env } from "./env"
import { adminClient } from "./supabase"

const PAGE = 1000
const ok = <T>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}
const NUM = ["odds", "net_odds", "prob", "ev", "stake"] as const
const toBet = (r: Record<string, unknown>) => ({
  ...r, ...Object.fromEntries(NUM.map((k) => [k, Number(r[k])])),
  close_prob: r.close_prob === null ? null : Number(r.close_prob),
}) as PaperBet

export function supabaseStore(): Store {
  const db = adminClient()
  return {
    openBets: async () => ok(await db.from("paper_bets").select("*").eq("result", "pendiente").gte("starts_at", new Date(Date.now() - 5 * 864e5).toISOString()).limit(PAGE))!.map(toBet),
    // La API de Supabase corta en 1.000 filas: se lee por páginas.
    async allBets() {
      const out: PaperBet[] = []
      for (let i = 0; ; i += PAGE) {
        const rows = ok(await db.from("paper_bets").select("*").order("created_at").order("id").range(i, i + PAGE - 1))!
        out.push(...rows.map(toBet))
        if (rows.length < PAGE) return out
      }
    },
    async monthQueries(now) {
      const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
      const out: Query[] = []
      for (let i = 0; ; i += PAGE) {
        const rows = ok(await db.from("odds_queries").select("sport_key, kind, credits, at").gte("at", from).order("id").range(i, i + PAGE - 1))! as Query[]
        out.push(...rows)
        if (rows.length < PAGE) return out
      }
    },
    logQuery: async (q) => void ok(await db.from("odds_queries").insert(q)),
    saveSnapshot: async (s) => void ok(await db.from("odds_snapshots").upsert(s)),
    addBets: async (b) => ok(await db.from("paper_bets").upsert(b, { onConflict: "event_id", ignoreDuplicates: true }).select("id"))!.length,
    updateBet: async (id, p) => void ok(await db.from("paper_bets").update({ ...p, ...(p.result ? { settled_at: new Date().toISOString() } : {}) }).eq("id", id)),
    evaluation: async () => (ok(await db.from("paper_state").select("evaluation").eq("id", 1).maybeSingle())?.evaluation as Evaluation) ?? null,
    saveState: async (evaluation, last_run) => void ok(await db.from("paper_state").upsert({ id: 1, evaluation, last_run, updated_at: new Date().toISOString() })),
  }
}

export async function runPaper() {
  const key = env.oddsKey!
  const titles = new Map<string, string>()
  return tick({
    now: new Date(), store: supabaseStore(), cfg: { verifiedBooks: env.verifiedBooks },
    elo: eloJson as EloFile | null, cap: env.creditCap, discoverHours: env.discoverHours,
    source: {
      sports: async () => (await listSports(key, 0)).map((s) => (titles.set(s.key, s.title), s.key)),
      odds: (s) => fetchOdds(key, s, titles.get(s) ?? s, 0),
      scores: (s) => fetchScores(key, s),
    },
  })
}

export async function paperState() {
  const row = ok(await adminClient().from("paper_state").select("evaluation, last_run").eq("id", 1).maybeSingle())
  return { evaluation: (row?.evaluation as Evaluation) ?? null, lastRun: (row?.last_run as RunLog) ?? null }
}
/** Solo partidos ya empezados: los pendientes son contenido de pago. */
export async function startedBets(limit = 30) {
  return ok(await adminClient().from("paper_bets").select("*").lt("starts_at", new Date().toISOString()).order("starts_at", { ascending: false }).limit(limit))!.map(toBet)
}
export const snapshots = async () => ok(await adminClient().from("odds_snapshots").select("*"))! as Snapshot[]
