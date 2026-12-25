import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { beforeAll, describe, expect, it } from "vitest"
import { rng } from "@/core/stats"
import type { Match } from "@/core/types"
import { MIN_VERDICT, closeEv, evaluate, type Evaluation } from "@/paper/evaluate"
import { plan, winnerFrom } from "@/paper/plan"
import { tick, type Score, type Store } from "@/paper/tick"
import type { PaperBet, Query } from "@/paper/types"

const T0 = Date.parse("2026-08-20T08:00:00Z")
const iso = (min: number) => new Date(T0 + min * 60_000).toISOString()
const S = "tennis_atp_us_open"
let seq = 0
const bet = (o: Partial<PaperBet> = {}): PaperBet => ({
  id: `b${++seq}`, event_id: `e${seq}`, sport_key: S, tour: "ATP", tournament: "US Open", home: "Ana", away: "Eva", side: "home", book: "c", title: "C",
  odds: 2, net_odds: 2, prob: 0.52, ev: 0.04, stake: 10, verified: true, blocked_by: [], starts_at: iso(100), created_at: iso(0), close_prob: 0.5, close_at: iso(90), result: "pendiente", ...o,
})
const many = (n: number, edge: number, r = rng(5), o: Partial<PaperBet> = {}) => Array.from({ length: n }, () => bet({ close_prob: (1 + edge + (r() - 0.5) * 0.12) / 2, ...o }))

describe("evaluador", () => {
  it("solo acepta un cierre visto en la última hora", () => {
    expect(closeEv(bet())).toBeCloseTo(0, 10)
    expect(closeEv(bet({ close_at: iso(20) }))).toBeNull()
    expect(closeEv(bet({ close_at: iso(101) }))).toBeNull()
    expect(closeEv(bet({ result: "nula" }))).toBeNull()
  })
  it("aprende, aprueba, suspende", () => {
    expect(evaluate(many(MIN_VERDICT - 1, 0.03)).state).toBe("aprendiendo")
    expect(evaluate(many(400, 0.03)).state).toBe("ventaja")
    expect(evaluate(many(400, 0)).state).toBe("sin-ventaja")
    expect(evaluate(many(400, -0.03)).state).toBe("perdida")
  })
  it("sin casas comprobadas no hay veredicto positivo", () => expect(evaluate(many(1000, 0.05, rng(1), { verified: false })).state).toBe("aprendiendo"))
  it("si el dinero lo desmiente, no aprueba", () => {
    const xs = many(400, 0.03).map((b, i) => ({ ...b, result: i % 4 ? "perdida" as const : "ganada" as const }))
    expect(evaluate(xs).state).toBe("sin-ventaja")
  })
  it("apaga el grupo que pierde y deja el resto", () => {
    const e = evaluate([...many(200, 0.03), ...many(80, -0.05, rng(2), { tour: "WTA", odds: 3, sport_key: "w", tournament: "W" })])
    expect(e.segments.filter((s) => s.off).map((s) => s.key).sort()).toEqual(["circuito:WTA", "cuota:alta", "torneo:w"])
  })
  it("mirando el veredicto muchas veces sin ventaja, casi nunca se enciende", () => {
    const r = rng(9)
    let wrong = 0
    for (let k = 0; k < 300; k++) {
      let s = 0, s2 = 0, hit = false
      for (let n = 1; n <= 3000; n++) {
        const x = (r() - 0.5) * 0.12
        s += x; s2 += x * x
        if (n >= MIN_VERDICT && s / n > 3 * Math.sqrt((s2 / n - (s / n) ** 2) / n)) hit = true
      }
      if (hit) wrong++
    }
    expect(wrong / 300).toBeLessThan(0.03)
  })
})

describe("plan de consultas", () => {
  const base = { sports: [S, "tennis_wta_x"], open: [] as PaperBet[], monthQueries: [] as Query[], cap: 480, discoverHours: 12 }
  it("busca cada 12 horas y no antes", () => {
    expect(plan({ ...base, now: new Date(T0) })).toHaveLength(2)
    const q = [{ sport_key: S, kind: "descubrir" as const, credits: 1, at: iso(0) }]
    expect(plan({ ...base, monthQueries: q, now: new Date(T0 + 6 * 36e5) }).map((x) => x.sport)).toEqual(["tennis_wta_x"])
    expect(plan({ ...base, monthQueries: q, now: new Date(T0 + 12 * 36e5) })).toHaveLength(2)
  })
  it("mira el cierre una vez, y con el cupo casi agotado solo hace eso", () => {
    const open = [bet({ starts_at: iso(20), close_at: null, close_prob: null })]
    const spent = [{ sport_key: "z", kind: "descubrir" as const, credits: 470, at: iso(0) }]
    expect(plan({ ...base, open, monthQueries: spent, now: new Date(T0) })).toEqual([{ sport: S, kind: "cierre" }])
    expect(plan({ ...base, open: [{ ...open[0], close_at: iso(0) }], monthQueries: spent, now: new Date(T0) })).toEqual([])
    expect(plan({ ...base, open, monthQueries: [{ ...spent[0], credits: 480 }], now: new Date(T0) })).toEqual([])
  })
})

it("solo da ganador con un final normal", () => {
  const w = (h: string, a: string, sport_key = "tennis_wta_us_open", completed = true) => winnerFrom({ sport_key, home: "Ana", away: "Eva", completed, scores: [{ name: "Ana", score: h }, { name: "Eva", score: a }] })
  expect(w("2", "1")).toBe("home")
  expect(w("0", "2")).toBe("away")
  expect(w("1", "0")).toBeNull()
  expect(w("2", "1", S)).toBeNull()
  expect(w("3", "1", S)).toBe("home")
  expect(w("6", "4")).toBeNull()
  expect(w("2", "0", undefined, false)).toBeNull()
})

it("ciclo completo: avisa, apunta, ve el cierre, liquida y no duplica", async () => {
  const bets: PaperBet[] = [], queries: Query[] = []
  let state: Evaluation | null = null
  const store: Store = {
    openBets: async () => bets.filter((b) => b.result === "pendiente"), allBets: async () => bets, monthQueries: async () => queries,
    logQuery: async (q) => void queries.push(q), saveSnapshot: async () => {},
    addBets: async (n) => { const f = n.filter((x) => !bets.some((b) => b.event_id === x.event_id)); bets.push(...f.map((x) => ({ ...x, id: x.event_id, created_at: "", close_prob: null, close_at: null, result: "pendiente" as const }))); return f.length },
    updateBet: async (id, p) => void Object.assign(bets.find((b) => b.id === id)!, p),
    evaluation: async () => state, saveState: async (e) => { state = e },
  }
  let min = 0, home = 2.1, ref: [number, number] = [1.95, 1.95], start = 300, scores: Score[] = []
  const odds = async (): Promise<Match[]> => [{ id: "e1", sportKey: S, tour: "ATP", tournament: "US Open", start: iso(start), home: "Ana", away: "Eva", quotes: [["pinnacle", ...ref], ["c", home, 1.75]].map(([b, h, a]) => ({ book: b as string, title: b as string, home: h as number, away: a as number, updatedAt: iso(min - 1) })) }]
  const go = (m: number) => { min = m; return tick({ now: new Date(T0 + m * 60_000), store, source: { sports: async () => [S], odds, scores: async () => scores }, cfg: { verifiedBooks: ["c"] }, elo: null, cap: 480, discoverHours: 12 }) }

  expect(await go(0)).toMatchObject({ queries: 1, added: 1, errors: [] })
  expect(bets[0]).toMatchObject({ book: "c", odds: 2.1, verified: true })
  expect(await go(15)).toMatchObject({ queries: 0 })
  // El partido se retrasa: el cierre se vuelve a mirar a la nueva hora.
  start = 400; ref = [1.85, 2.06]; home = 1.9
  expect(await go(285)).toMatchObject({ queries: 1, closed: 1, added: 0 })
  expect(bets[0].starts_at).toBe(iso(400))
  expect(await go(385)).toMatchObject({ queries: 1, closed: 1 })
  expect(closeEv(bets[0])!).toBeGreaterThan(0.05)
  expect(bets[0].odds).toBe(2.1)
  scores = [{ id: "e1", home: "Ana", away: "Eva", completed: true, scores: [{ name: "Ana", score: "3" }, { name: "Eva", score: "1" }] }]
  expect(await go(400 + 300)).toMatchObject({ settled: 1 })
  expect(bets).toHaveLength(1)
  expect(state!.money.profit).toBeCloseTo(bets[0].stake * 1.1, 8)
})

describe("historial en Postgres", () => {
  const db = new PGlite()
  beforeAll(async () => {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to authenticated, service_role")
    await db.exec(readFileSync("supabase/migrations/0002_simulacion.sql", "utf8"))
    await db.exec(`set role service_role; insert into public.paper_bets (event_id, sport_key, tour, tournament, home, away, side, book, title, odds, net_odds, prob, ev, stake, verified, starts_at)
      values ('e', 's', 'ATP', 't', 'a', 'b', 'home', 'c', 'C', 2.1, 2.1, 0.5, 0.05, 10, true, now())`)
  })
  it("deja anotar cierre y resultado, pero no retocar ni borrar la predicción", async () => {
    await db.exec("update public.paper_bets set close_prob = 0.5, close_at = now(), result = 'perdida'")
    await expect(db.exec("update public.paper_bets set odds = 3")).rejects.toThrow(/no se modifica/)
    await expect(db.exec("update public.paper_bets set verified = false")).rejects.toThrow(/no se modifica/)
    await expect(db.exec("delete from public.paper_bets")).rejects.toThrow(/no se borra/)
  })
  it("los usuarios no pueden leer los avisos pendientes", async () => {
    await db.exec("reset role; set role authenticated")
    await expect(db.query("select * from public.paper_bets")).rejects.toThrow(/permission denied/)
    await db.exec("reset role")
  })
})
