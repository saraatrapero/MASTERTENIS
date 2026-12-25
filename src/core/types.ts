export type Tour = "ATP" | "WTA"
export type Side = "home" | "away"

export interface Quote {
  book: string
  title: string
  home: number
  away: number
  updatedAt: string
}

export interface Match {
  id: string
  sportKey?: string
  tour: Tour
  tournament: string
  start: string
  home: string
  away: string
  quotes: Quote[]
}

export interface Fair {
  home: number
  away: number
  /** De dónde sale la probabilidad de referencia. */
  source: "referencia" | "mediana"
  books: number
}

export interface Signal {
  matchId: string
  side: Side
  player: string
  book: string
  title: string
  odds: number
  /** Cuota tras descontar la comisión, si es un mercado de intercambio. */
  netOdds: number
  prob: number
  fairOdds: number
  ev: number
  /** Fracción de banca (0,01 = 1 %). */
  stake: number
}

export type BetResult = "pendiente" | "ganada" | "perdida" | "nula"

export interface Bet {
  id: string
  placed_at: string
  match: string
  pick: string
  odds: number
  stake: number
  closing_odds: number | null
  result: BetResult
}
