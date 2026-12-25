import type { Bet } from "./types"

/** Excel en español: punto y coma, coma decimal y BOM. Neutraliza fórmulas pegadas en un texto. */
export function betsToCsv(bets: Bet[]): string {
  const text = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
  const n = (x: number | null) => (x === null ? "" : String(x).replace(".", ","))
  const rows = bets.map((b) => [b.placed_at.slice(0, 10).split("-").reverse().join("/"), text(b.match), text(b.pick), n(b.odds), n(b.stake), n(b.closing_odds), b.result].join(";"))
  return "\ufeff" + ["Fecha;Partido;Apuesta;Cuota;Importe (€);Cuota de cierre;Resultado", ...rows].join("\r\n")
}
