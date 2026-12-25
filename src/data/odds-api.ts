import { z } from "zod"
import type { Match } from "@/core/types"

const BASE = "https://api.the-odds-api.com/v4"

const Sports = z.array(z.object({ key: z.string(), title: z.string(), active: z.boolean(), has_outrights: z.boolean().optional() }))
const Events = z.array(z.object({
  id: z.string(),
  sport_title: z.string().optional(),
  commence_time: z.string(),
  home_team: z.string(),
  away_team: z.string(),
  bookmakers: z.array(z.object({
    key: z.string(),
    title: z.string(),
    last_update: z.string().optional(),
    markets: z.array(z.object({
      key: z.string(),
      last_update: z.string().optional(),
      outcomes: z.array(z.object({ name: z.string(), price: z.number() })),
    })),
  })),
}))

export function parseEvents(json: unknown, key: string, title: string): Match[] {
  return Events.parse(json).map((e) => ({
    id: e.id,
    sportKey: key,
    tour: key.includes("_wta_") ? "WTA" : "ATP",
    tournament: e.sport_title ?? title,
    start: e.commence_time,
    home: e.home_team,
    away: e.away_team,
    quotes: e.bookmakers.flatMap((b) => {
      const m = b.markets.find((x) => x.key === "h2h")
      const home = m?.outcomes.find((o) => o.name === e.home_team)?.price
      const away = m?.outcomes.find((o) => o.name === e.away_team)?.price
      const updatedAt = m?.last_update ?? b.last_update
      return home && away && updatedAt ? [{ book: b.key, title: b.title, home, away, updatedAt }] : []
    }),
  }))
}

async function get(path: string, ttl: number, fetcher: typeof fetch) {
  const res = await fetcher(`${BASE}${path}`, { ...(ttl ? { next: { revalidate: ttl } } : { cache: "no-store" }), signal: AbortSignal.timeout(10_000) } as RequestInit)
  // El mensaje no incluye la URL porque lleva la clave.
  if (!res.ok) throw new Error(res.status === 401 ? "clave rechazada o cupo agotado" : res.status === 429 ? "demasiadas peticiones" : `respuesta ${res.status}`)
  return res.json()
}

const Scores = z.array(z.object({
  id: z.string(), home_team: z.string(), away_team: z.string(), completed: z.boolean(),
  scores: z.array(z.object({ name: z.string(), score: z.coerce.string() })).nullish(),
}))

export async function listSports(apiKey: string, ttl: number, fetcher: typeof fetch = fetch) {
  return Sports.parse(await get(`/sports/?apiKey=${encodeURIComponent(apiKey)}`, ttl, fetcher))
    .filter((s) => s.active && !s.has_outrights && /^tennis_(atp|wta)_/.test(s.key))
}
export async function fetchOdds(apiKey: string, sport: string, title: string, ttl: number, fetcher: typeof fetch = fetch) {
  return parseEvents(await get(`/sports/${encodeURIComponent(sport)}/odds/?apiKey=${encodeURIComponent(apiKey)}&regions=eu&markets=h2h&oddsFormat=decimal`, ttl, fetcher), sport, title)
}
export async function fetchScores(apiKey: string, sport: string, fetcher: typeof fetch = fetch) {
  return Scores.parse(await get(`/sports/${encodeURIComponent(sport)}/scores/?apiKey=${encodeURIComponent(apiKey)}&daysFrom=3`, 0, fetcher))
    .map((e) => ({ id: e.id, home: e.home_team, away: e.away_team, completed: e.completed, scores: e.scores ?? null }))
}

/**
 * Cada torneo activo gasta 1 crédito por consulta (1 mercado × 1 región). La
 * lista de torneos no gasta. `ttl` controla cada cuánto se vuelve a consultar.
 */
export async function fetchMatches(apiKey: string, ttl: number, fetcher: typeof fetch = fetch) {
  const sports = await listSports(apiKey, ttl, fetcher)
  const settled = await Promise.allSettled(sports.map(async (s) =>
    fetchOdds(apiKey, s.key, s.title, ttl, fetcher)))
  const failed = sports.filter((_, i) => settled[i].status === "rejected").map((s) => s.title)
  if (sports.length && failed.length === sports.length) {
    const first = settled[0] as PromiseRejectedResult
    throw new Error(first.reason instanceof z.ZodError ? "formato de respuesta inesperado" : first.reason instanceof Error ? first.reason.message : "error desconocido")
  }
  return { matches: settled.flatMap((s) => (s.status === "fulfilled" ? s.value : [])), tournaments: sports.length, failed }
}
