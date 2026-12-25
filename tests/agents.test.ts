import { describe, expect, it } from "vitest"
import { AGENTS, runAgents } from "@/agents/pipeline"
import type { Match } from "@/core/types"
import { demoMatches } from "@/data/demo"
import { fetchMatches } from "@/data/odds-api"
import { FREE_MATCHES, viewFor } from "@/server/gate"

const now = new Date("2026-12-25T10:00:00Z")
const fresh = "2026-12-25T09:55:00Z"
const match = (over: Partial<Match> = {}, extra: [string, number, number][] = []): Match => ({
  id: "m1", tour: "ATP", tournament: "T", start: "2026-12-25T18:00:00Z", home: "Ana", away: "Eva",
  quotes: [["pinnacle", 1.95, 1.95], ["a", 1.9, 1.9], ["b", 1.88, 1.92], ...extra].map(([book, home, away]) => ({ book: book as string, title: book as string, home: home as number, away: away as number, updatedAt: fresh })),
  ...over,
})
const run = (m: Match[], o = {}) => runAgents(m, { now, ...o })

describe("agentes", () => {
  it("sin cuotas buenas no inventa señales", () => expect(run([match()]).signals).toHaveLength(0))
  it("detecta una cuota por encima de la justa y limita el importe", () => {
    const [s] = run([match({}, [["c", 2.1, 1.75]])]).signals
    expect(s).toMatchObject({ book: "c", side: "home", odds: 2.1 })
    expect(s.ev).toBeCloseTo(0.05, 6)
    expect(s.stake).toBeLessThanOrEqual(0.02)
  })
  it("retira lo que parece un error de datos", () => {
    const r = run([match({}, [["c", 2.4, 1.6]])])
    expect(r.signals).toHaveLength(0)
    expect(r.reports.find((x) => x.id === "auditor")!.status).toBe("aviso")
  })
  it("descuenta la comisión de los mercados de intercambio", () => {
    expect(run([match({}, [["betfair_ex_eu", 2.05, 1.9]])]).signals).toHaveLength(0)
    expect(run([match({}, [["c", 2.05, 1.9]])]).signals).toHaveLength(1)
  })
  it("descarta partidos empezados, fechas ilegibles y cuotas viejas", () => {
    expect(run([match({ start: "2026-12-25T09:00:00Z" }), match({ id: "x", start: "nada" })]).matches).toHaveLength(0)
    const old = match({}, [["c", 2.1, 1.75]])
    old.quotes.at(-1)!.updatedAt = "2026-12-25T01:00:00Z"
    expect(run([old]).signals).toHaveLength(0)
  })
  it("si un agente falla no se publica nada", () => {
    const broken = { id: "roto", name: "Roto", role: "", run() { throw new Error("x") } }
    const r = run([match({}, [["c", 2.1, 1.75]])], { agents: [...AGENTS.slice(0, 5), broken] })
    expect(r.signals).toHaveLength(0)
    expect(r.reports.at(-1)!.status).toBe("bloqueo")
  })
  it("el modelo solo influye con peso", () => {
    const ratings = { ana: { r: 1900, n: 50 }, eva: { r: 1500, n: 50 } }
    const base = { createdAt: "", matches: 1, ratings }
    expect(run([match()], { elo: { ...base, weight: 0 } }).matches[0].fair!.home).toBeCloseTo(0.5, 8)
    expect(run([match()], { elo: { ...base, weight: 0.2 } }).matches[0].fair!.home).toBeGreaterThan(0.55)
  })
  it("no toca los datos de entrada", () => {
    const m = match()
    const copy = structuredClone(m)
    run([m])
    expect(m).toEqual(copy)
  })
  it("la exposición conjunta no pasa del 6 %", () => {
    const many = Array.from({ length: 10 }, (_, i) => match({ id: `m${i}` }, [["c", 2.18, 1.7]]))
    expect(run(many).signals.reduce((x, s) => x + s.stake, 0)).toBeLessThanOrEqual(0.06 + 1e-9)
  })
})

it("el plan gratuito no filtra nada de los partidos de pago", () => {
  const a = runAgents(demoMatches(now), { now, cfg: { reference: "ref" } })
  const v = viewFor("free", a)
  expect(v.open).toHaveLength(FREE_MATCHES)
  expect(JSON.stringify(v.locked)).not.toMatch(/quotes|fair/)
  const ids = v.open.map((m) => m.id)
  expect(v.signals.every((s) => ids.includes(s.matchId))).toBe(true)
  expect(v.signals.length + v.lockedSignals).toBe(a.signals.length)
  expect(v.reports.every((r) => !r.details.length)).toBe(true)
})

describe("The Odds API", () => {
  const event = { id: "e", sport_title: "ATP X", commence_time: "2026-12-26T10:00:00Z", home_team: "Ana", away_team: "Eva", bookmakers: [{ key: "a", title: "A", last_update: fresh, markets: [{ key: "h2h", outcomes: [{ name: "Eva", price: 2.2 }, { name: "Ana", price: 1.7 }] }] }] }
  const sports = [{ key: "tennis_atp_x", title: "X", active: true, has_outrights: false }, { key: "tennis_wta_y", title: "Y", active: true }, { key: "soccer_epl", title: "F", active: true }]
  const fake = (odds: (u: string) => Response) => (async (u: string) => (u.includes("/odds/") ? odds(u) : Response.json(sports))) as unknown as typeof fetch
  it("asigna cada cuota a su jugador aunque venga en otro orden", async () => {
    const r = await fetchMatches("k", 60, fake((u) => Response.json(u.includes("_atp_") ? [event] : [])))
    expect(r).toMatchObject({ tournaments: 2, failed: [] })
    expect(r.matches[0]).toMatchObject({ tour: "ATP", quotes: [{ home: 1.7, away: 2.2 }] })
  })
  it("sigue si cae un torneo; falla si caen todos, sin enseñar la clave", async () => {
    const r = await fetchMatches("k", 60, fake((u) => (u.includes("_wta_") ? new Response("", { status: 500 }) : Response.json([event]))))
    expect(r.failed).toEqual(["Y"])
    const e = await fetchMatches("SECRETA", 60, fake(() => new Response("", { status: 401 }))).catch((x) => x as Error)
    expect((e as Error).message).toMatch(/clave rechazada/)
    expect((e as Error).message).not.toContain("SECRETA")
  })
})
