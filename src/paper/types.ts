import type { BetResult, Match, Side } from "@/core/types"

export interface PaperBet {
  id: string
  event_id: string
  sport_key: string
  tour: string
  tournament: string
  home: string
  away: string
  side: Side
  book: string
  title: string
  odds: number
  net_odds: number
  prob: number
  ev: number
  /** Euros simulados sobre una banca fija de 1.000 €. */
  stake: number
  verified: boolean
  /** Grupos apagados en el momento de apuntarla. Se sigue midiendo, pero no cuenta en el veredicto. */
  blocked_by: string[]
  starts_at: string
  created_at: string
  close_prob: number | null
  close_at: string | null
  result: BetResult
}
export type NewPaperBet = Omit<PaperBet, "id" | "created_at" | "close_prob" | "close_at" | "result">
export type QueryKind = "descubrir" | "cierre" | "resultado"
export interface Query { sport_key: string; kind: QueryKind; credits: number; at: string }
export interface Snapshot { sport_key: string; matches: Match[]; fetched_at: string }
export const PAPER_BANK = 1000
