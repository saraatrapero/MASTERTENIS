import type { Match, Quote } from "@/core/types"
import { rng } from "@/core/stats"

/** Partidos inventados con jugadores inventados: sirven para probar la app, no describen nada real. */
const FIXTURES: [Match["tour"], string, string, string, number, number][] = [
  ["ATP", "Torneo de prueba Norte", "Iker Valdemoro", "Tomas Lindqvist", 0.62, 5],
  ["WTA", "Torneo de prueba Sur", "Marta Olivenza", "Jana Kovarik", 0.48, 8],
  ["ATP", "Torneo de prueba Norte", "Luca Ferrandi", "Pau Requesens", 0.71, 11],
  ["WTA", "Torneo de prueba Sur", "Nora Altamira", "Chloe Vasseur", 0.35, 26],
  ["ATP", "Torneo de prueba Norte", "Emil Sorensen", "Diego Arrabal", 0.55, 29],
  ["WTA", "Torneo de prueba Sur", "Alba Robledal", "Irina Petrescu", 0.81, 33],
]
const BOOKS: [string, string, number][] = [
  ["ref", "Referencia", 0.022], ["casa_a", "Casa A", 0.05], ["casa_b", "Casa B", 0.055],
  ["casa_c", "Casa C", 0.06], ["casa_d", "Casa D", 0.045], ["casa_e", "Casa E", 0.065],
]

export function demoMatches(now: Date): Match[] {
  const rand = rng(20261225)
  return FIXTURES.map(([tour, tournament, home, away, p, hours], i) => ({
    id: `demo-${i + 1}`, tour, tournament, home, away,
    start: new Date(now.getTime() + hours * 3_600_000).toISOString(),
    quotes: BOOKS.map(([book, title, m]): Quote => {
      const noise = book === "ref" ? 0 : (rand() - 0.5) * 0.05
      const q = Math.min(0.95, Math.max(0.05, p + noise))
      const r = (x: number) => Math.max(1.01, Math.round(x * 100) / 100)
      return { book, title, home: r(1 / (q * (1 + m))), away: r(1 / ((1 - q) * (1 + m))), updatedAt: new Date(now.getTime() - 6 * 60_000).toISOString() }
    }),
  }))
}
