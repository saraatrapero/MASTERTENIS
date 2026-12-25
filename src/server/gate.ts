import type { AgentReport, AnalyzedMatch } from "@/agents/pipeline"
import type { Match, Signal } from "@/core/types"

export const FREE_MATCHES = 3

export type LockedMatch = Pick<Match, "id" | "tour" | "tournament" | "start" | "home" | "away">
export interface View { open: AnalyzedMatch[]; locked: LockedMatch[]; signals: Signal[]; lockedSignals: number; reports: AgentReport[] }

/** Recorta en el servidor: lo que no entra en el plan no llega al navegador. */
export function viewFor(plan: "free" | "pro", a: { matches: AnalyzedMatch[]; signals: Signal[]; reports: AgentReport[] }): View {
  if (plan === "pro") return { open: a.matches, locked: [], signals: a.signals, lockedSignals: 0, reports: a.reports }
  const open = a.matches.slice(0, FREE_MATCHES)
  const ids = new Set(open.map((m) => m.id))
  const signals = a.signals.filter((s) => ids.has(s.matchId))
  return {
    open, signals,
    locked: a.matches.slice(FREE_MATCHES).map(({ id, tour, tournament, start, home, away }) => ({ id, tour, tournament, start, home, away })),
    lockedSignals: a.signals.length - signals.length,
    // Los detalles pueden nombrar partidos que no están en el plan.
    reports: a.reports.map((r) => ({ ...r, details: [] })),
  }
}
