import "server-only"
import { COLLECTOR, runAgents, type AgentReport } from "@/agents/pipeline"
import type { EloFile } from "@/core/elo"
import type { Match } from "@/core/types"
import { demoMatches } from "@/data/demo"
import eloJson from "@/data/elo.json"
import { fetchMatches } from "@/data/odds-api"
import { env } from "./env"

export type Mode = "prueba" | "real" | "error"

export async function analyze(now = new Date()) {
  let mode: Mode = "prueba"
  let matches: Match[] = []
  let collector: Omit<AgentReport, "id" | "name">
  if (!env.oddsKey) {
    matches = demoMatches(now)
    collector = { status: "aviso", summary: "Partidos de prueba: falta la clave de cuotas", details: [] }
  } else {
    try {
      const r = await fetchMatches(env.oddsKey, env.oddsTtl)
      mode = "real"
      matches = r.matches
      collector = {
        status: r.failed.length ? "aviso" : "ok",
        summary: `${r.matches.length} partidos en ${r.tournaments} torneos`,
        details: r.failed.map((t) => `${t}: sin respuesta`),
      }
    } catch (e) {
      // Nunca se sustituyen datos reales por los de prueba: se dice que no hay.
      mode = "error"
      const why = e instanceof Error && e.name === "Error" ? e.message : "sin conexión o respuesta inesperada"
      collector = { status: "bloqueo", summary: "No se han podido leer las cuotas", details: [why] }
    }
  }
  const cfg = {
    verifiedBooks: env.verifiedBooks,
    maxAgeMin: env.oddsTtl / 60 + 30,
    ...(mode === "prueba" ? { reference: "ref" } : {}),
  }
  const out = runAgents(matches, { now, cfg, elo: eloJson as EloFile | null })
  return { ...out, mode, now: now.toISOString(), reports: [{ id: COLLECTOR.id, name: COLLECTOR.name, ...collector }, ...out.reports] }
}
