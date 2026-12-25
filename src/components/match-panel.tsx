import type { AnalyzedMatch } from "@/agents/pipeline"
import { num, pct, when } from "@/core/format"
import { margin } from "@/core/odds"
import type { Side, Signal } from "@/core/types"
import { NetLine } from "./net-line"

export function MatchPanel({ m, signal, reference, proven }: { m: AnalyzedMatch; signal?: Signal; reference: string; proven: boolean }) {
  const side = (s: Side) => {
    // La casa de referencia fija el precio justo; no compite por la mejor cuota.
    const prices = m.quotes.filter((q) => q.book !== reference).map((q) => ({ title: q.title, odds: q[s] }))
    const top = [...prices].sort((a, b) => b.odds - a.odds)[0]
    if (!top || !m.fair) return { prices, best: null }
    // Si hay aviso en este lado se enseña su cifra, para que panel y aviso no difieran.
    if (signal?.side === s) return { prices, best: { title: signal.title, odds: signal.odds, ev: signal.ev } }
    return { prices, best: { ...top, ev: m.fair[s] * top.odds - 1 } }
  }
  return (
    <article className="overflow-hidden rounded-md bg-court text-white">
      <div className="px-4 pt-3 text-sm text-white/85">{m.tournament}, {m.tour}. {when(m.start)}</div>
      {m.fair ? (
        <div className="grid gap-5 px-4 py-4 sm:grid-cols-2 sm:gap-8">
          {(["home", "away"] as const).map((s) => <NetLine key={s} player={m[s]} prob={m.fair![s]} {...side(s)} />)}
        </div>
      ) : (
        <p className="px-4 py-4"><strong>{m.home} – {m.away}</strong><br />Faltan casas para calcular un precio justo.</p>
      )}
      {signal && (
        <p className="bg-ball px-4 py-3 text-sm text-ink">
          <strong>{signal.player} a {num(signal.odds)} en {signal.title}</strong> paga un {pct(signal.ev)} más de lo justo según el mercado
          {signal.netOdds !== signal.odds && " (descontada la comisión)"}. {proven ? <>Como mucho, {pct(signal.stake)} de tu banca. Comprueba la cuota antes: cambia rápido.</> : <>Aviso en pruebas: no está demostrado que gane. <a className="underline" href="/app/pruebas">Ver las pruebas</a></>}
        </p>
      )}
      {m.quotes.length > 0 && (
        <details className="border-t border-white/25">
          <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-sm font-semibold">Ver las {m.quotes.length} casas</summary>
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-left text-sm">
              <thead className="text-white/80"><tr><th className="py-1 font-normal">Casa</th><th className="px-2 text-right font-normal">{m.home}</th><th className="px-2 text-right font-normal">{m.away}</th><th className="text-right font-normal">Margen</th></tr></thead>
              <tbody>
                {m.quotes.map((q) => (
                  <tr key={q.book} className="border-t border-white/20">
                    <td className="py-1.5">{q.title}</td><td className="px-2 text-right">{num(q.home)}</td><td className="px-2 text-right">{num(q.away)}</td><td className="text-right">{pct(margin(q.home, q.away))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </article>
  )
}
