import "server-only"
import { VERDICT_TEXT } from "@/components/evidence"
import { COLLECTOR, EVALUATOR, runAgents, type AgentReport } from "@/agents/pipeline"
import type { EloFile } from "@/core/elo"
import type { Match } from "@/core/types"
import { demoMatches } from "@/data/demo"
import eloJson from "@/data/elo.json"
import { fetchMatches } from "@/data/odds-api"
import { offKeys, segmentsOf, type Evaluation } from "@/paper/evaluate"
import { env, paperReady } from "./env"
import { paperState, snapshots } from "./paper"

export type Mode = "prueba" | "real" | "error"

export async function analyze(now = new Date()) {
  let mode: Mode = "prueba"
  let matches: Match[] = []
  let evaluation: Evaluation | null = null
  let collector: Omit<AgentReport, "id" | "name">
  if (!env.oddsKey) {
    matches = demoMatches(now)
    collector = { status: "aviso", summary: "Partidos de prueba: falta la clave de cuotas", details: [] }
  } else if (paperReady) {
    // La simulación ya guarda las cuotas: leerlas de ahí no gasta créditos por visita.
    try {
      const [snaps, state] = await Promise.all([snapshots(), paperState()])
      mode = "real"
      evaluation = state.evaluation
      matches = snaps.flatMap((s) => s.matches)
      collector = { status: "ok", summary: `Cuotas guardadas de ${snaps.length} ${snaps.length === 1 ? "torneo" : "torneos"}`, details: [] }
    } catch {
      mode = "error"
      collector = { status: "bloqueo", summary: "No se han podido leer las cuotas guardadas", details: [] }
    }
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
    maxAgeMin: paperReady ? env.discoverHours * 60 + 30 : env.oddsTtl / 60 + 30,
    ...(mode === "prueba" ? { reference: "ref" } : {}),
  }
  const out = runAgents(matches, { now, cfg, elo: eloJson as EloFile | null })
  const off = offKeys(evaluation)
  const blocked = (s: (typeof out.signals)[number]) => {
    const m = out.matches.find((x) => x.id === s.matchId)!
    return segmentsOf({ tour: m.tour, tournament: m.tournament, sport_key: m.sportKey ?? "", odds: s.odds }).some((x) => off.has(x.key))
  }
  const signals = out.signals.filter((s) => !blocked(s))
  const evidence = evaluation?.state ?? "aprendiendo"
  const evaluator: AgentReport = {
    id: "evaluador", name: EVALUATOR.name, status: evidence === "ventaja" ? "ok" : "aviso",
    summary: VERDICT_TEXT[evidence][0],
    details: evaluation ? evaluation.segments.filter((s) => s.off).map((s) => `${s.label}: apagado por pérdidas`) : [],
  }
  return { ...out, signals, evidence, mode, now: now.toISOString(), reports: [{ id: COLLECTOR.id, name: COLLECTOR.name, ...collector }, ...out.reports, evaluator] }
}
