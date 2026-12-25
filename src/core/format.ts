const nf = (d: number) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d })
export const num = (x: number, d = 2) => nf(d).format(x)
export const pct = (x: number, d = 1) => `${nf(d).format(x * 100)} %`
export const signedPct = (x: number, d = 1) => `${x > 0 ? "+" : ""}${pct(x, d)}`
export const eur = (x: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(x)
export const when = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))
/** Acepta «1,85» y «1.85». Devuelve null si no es un número. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(",", ".")
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  return Number(t)
}
