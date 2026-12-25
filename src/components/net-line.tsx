import { DEFAULTS } from "@/agents/pipeline"
import { num, signedPct } from "@/core/format"

const RANGE = 0.14

/**
 * La red es el precio justo. Cada pelota es una casa: a la derecha paga más de
 * lo justo; a la izquierda, menos.
 */
export function NetLine({ player, prob, prices, best }: { player: string; prob: number; prices: { title: string; odds: number }[]; best: { title: string; odds: number; ev: number } | null }) {
  const x = (ev: number) => 50 + (Math.max(-RANGE, Math.min(RANGE, ev)) / RANGE) * 46
  // Por encima del tope del auditor lo normal es un error de datos: no se resalta.
  const odd = !!best && best.ev > DEFAULTS.maxEv
  const over = !!best && best.ev > 0 && !odd
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{player}</span>
        <span className="shrink-0 text-sm">justa {num(1 / prob)}</span>
      </div>
      <div className="relative mt-1.5 h-9" role="img" aria-label={best ? `Mejor cuota ${num(best.odds)} en ${best.title}, ${signedPct(best.ev)} respecto a la justa` : "Sin cuotas"}>
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/45" />
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white" />
        {prices.map((p) => {
          const ev = prob * p.odds - 1
          const isBest = over && p.title === best?.title
          return <span key={p.title} className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${isBest ? "z-10 size-4 bg-ball" : "size-2.5 bg-white/70"}`} style={{ left: `${x(ev)}%` }} />
        })}
      </div>
      {best && (
        <p className="text-sm">
          Mejor: <strong>{num(best.odds)}</strong> en {best.title}{" "}
          <span className={over ? "font-semibold text-ball" : "text-white/80"}>({odd ? "dato dudoso" : signedPct(best.ev)})</span>
        </p>
      )}
    </div>
  )
}
