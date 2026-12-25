import { describe, expect, it } from "vitest"
import { betsToCsv } from "@/core/csv"
import { evaluateElo, runElo, type Result } from "@/core/elo"
import { parseNum } from "@/core/format"
import { expectedValue, fairFromMarket, kelly, margin, netOdds, noVig, parlay } from "@/core/odds"
import { rng, sampleNeeded, simulate, summarize } from "@/core/stats"
import type { Bet, Quote } from "@/core/types"

const q = (book: string, home: number, away: number): Quote => ({ book, title: book, home, away, updatedAt: "" })
const bet = (i: number, over: Partial<Bet>): Bet => ({ id: `${i}`, placed_at: new Date(1e12 + i * 1e6).toISOString(), match: "m", pick: "p", odds: 2, stake: 10, closing_odds: null, result: "ganada", ...over })

describe("cuotas", () => {
  it("calcula el margen", () => expect(margin(1.9, 1.9)).toBeCloseTo(0.0526, 4))
  it("quita el margen: suma 1, es simétrico y castiga más al no favorito", () => {
    expect(noVig(1.9, 1.9)[0]).toBeCloseTo(0.5, 10)
    const [a, b] = noVig(1.2, 4.8)
    expect(a + b).toBeCloseTo(1, 10)
    expect(b).toBeLessThan(1 / 4.8 / (1 / 1.2 + 1 / 4.8))
    expect(noVig(4.8, 1.2)[0]).toBeCloseTo(b, 8)
    expect(() => noVig(1, 2)).toThrow()
  })
  it("prefiere la referencia, y excluye a la casa juzgada de la mediana", () => {
    const qs = [q("a", 2, 1.8), q("b", 2, 1.8), q("c", 2, 1.8), q("d", 2, 1.8), q("rara", 5, 1.1)]
    expect(fairFromMarket(qs, { reference: "x", exclude: "rara" })!.home).toBeCloseTo(noVig(2, 1.8)[0], 10)
    expect(fairFromMarket(qs.slice(0, 4), { reference: "x", exclude: "a" })).toBeNull()
    expect(fairFromMarket([...qs, q("x", 3, 1.4)], { reference: "x" })!.source).toBe("referencia")
  })
  it("Kelly: cero sin ventaja, fracción y tope", () => {
    expect(kelly(0.5, 1.9)).toBe(0)
    expect(kelly(0.55, 2, 0.25, 1)).toBeCloseTo(0.025, 10)
    expect(kelly(0.9, 2)).toBe(0.02)
  })
  it("comisión y combinada", () => {
    expect(netOdds(2, 0.05)).toBeCloseTo(1.95, 10)
    expect(expectedValue(0.5, 2)).toBe(0)
    const p = 1 / 1.9 / 1.05
    expect(parlay([{ odds: 1.9, prob: p }, { odds: 1.9, prob: p }]).ev).toBeCloseTo(1 / 1.05 ** 2 - 1, 10)
  })
})

describe("estadística del diario", () => {
  it("beneficio, nulas y bajón", () => {
    const s = summarize([bet(1, {}), bet(2, { result: "perdida" }), bet(3, { result: "perdida" }), bet(4, { result: "nula" }), bet(5, { result: "pendiente", closing_odds: 1.8 })])
    expect(s).toMatchObject({ n: 3, profit: -10, staked: 30, drawdown: 20, pending: 1, verdict: "muestra-corta" })
    expect(s.clv).toBeCloseTo(2 / 1.8 - 1, 10)
  })
  it("no llama ventaja a una racha corta ni a un resultado que cabe en el azar", () => {
    expect(summarize(Array.from({ length: 20 }, (_, i) => bet(i, {}))).verdict).toBe("muestra-corta")
    expect(summarize(Array.from({ length: 200 }, (_, i) => bet(i, { result: i % 2 ? "ganada" : "perdida" }))).verdict).toBe("sin-evidencia")
  })
  it("el intervalo del 95 % acierta cerca del 95 % de las veces", () => {
    const r = rng(3)
    let hit = 0
    for (let k = 0; k < 1000; k++) {
      const s = summarize(Array.from({ length: 200 }, (_, i) => bet(i, { stake: 5 + r() * 10, result: r() < 0.5 ? "ganada" : "perdida" })))
      if (s.ci![0] <= 0 && s.ci![1] >= 0) hit++
    }
    expect(hit / 1000).toBeGreaterThan(0.93)
    expect(hit / 1000).toBeLessThan(0.97)
  })
  it("muestra necesaria y simulación", () => {
    expect(sampleNeeded(0.03, 1.9)).toBeGreaterThan(5000)
    expect(sampleNeeded(0, 1.9)).toBe(Infinity)
    const o = { odds: 1.9, stake: 0.02, bets: 300 }
    expect(simulate({ ...o, edge: -0.05 }).losing).toBeGreaterThan(0.7)
    expect(simulate({ ...o, edge: 0.05 }).losing).toBeLessThan(0.3)
  })
})

describe("Elo", () => {
  const make = (marketNoise: number) => {
    const r = rng(11)
    const skill = Array.from({ length: 40 }, () => (r() - 0.5) * 600)
    return Array.from({ length: 6000 }, (_, i): Result => {
      const a = Math.floor(r() * 40)
      const b = (a + 1 + Math.floor(r() * 39)) % 40
      const p = 1 / (1 + 10 ** ((skill[b] - skill[a]) / 400))
      const m = 1 / (1 + 10 ** ((skill[b] - skill[a] + (r() - 0.5) * marketNoise) / 400))
      const aWins = r() < p
      const [w, l, mw] = aWins ? [a, b, m] : [b, a, 1 - m]
      return { date: String(i).padStart(6, "0"), winner: `j${"abcdefghij"[w % 10]}${"klmn"[w / 10 | 0]}`, loser: `j${"abcdefghij"[l % 10]}${"klmn"[l / 10 | 0]}`, surface: "", oddsW: 1 / mw / 1.03, oddsL: 1 / (1 - mw) / 1.03 }
    }).filter((x) => x.oddsW! > 1 && x.oddsL! > 1)
  }
  it("se queda apagado si el mercado ya es bueno", () => expect(evaluateElo(runElo(make(0)).preds).weight).toBe(0))
  it("se enciende si el mercado es malo y el modelo aporta", () => expect(evaluateElo(runElo(make(900)).preds).weight).toBeGreaterThan(0))
  it("no decide con pocos datos", () => expect(evaluateElo(runElo(make(900).slice(0, 300)).preds).weight).toBe(0))
})

it("lee números españoles y rechaza basura", () => {
  expect(parseNum("1,85")).toBe(1.85)
  expect(parseNum(" 1.85 ")).toBe(1.85)
  for (const x of ["", "abc", "-2", "1,8,5", "1e3"]) expect(parseNum(x)).toBeNull()
})
it("el CSV neutraliza fórmulas y usa coma decimal", () => {
  const csv = betsToCsv([bet(1, { match: '=HYPERLINK("x")', odds: 1.85 })])
  expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
  expect(csv).toContain("1,85")
})
