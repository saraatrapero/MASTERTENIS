"use client"
import { useMemo, useState } from "react"
import { num, parseNum, pct, signedPct } from "@/core/format"
import { parlay } from "@/core/odds"
import { sampleNeeded, simulate } from "@/core/stats"

const BETS = 300

export function Simulator() {
  const [edge, setEdge] = useState(-5)
  const [odds, setOdds] = useState(1.9)
  const [stake, setStake] = useState(2)
  const s = useMemo(() => simulate({ edge: edge / 100, odds, stake: stake / 100, bets: BETS, runs: 600 }), [edge, odds, stake])
  const max = Math.max(1.2, ...s.p95)
  const line = (ys: number[]) => ys.map((y, i) => `${(i / (ys.length - 1)) * 100},${100 - (y / max) * 100}`).join(" ")
  const need = sampleNeeded(edge / 100, odds)

  const [legs, setLegs] = useState(["1,60", "1,75", "1,90"])
  const [m, setM] = useState(5)
  const parsed = legs.map(parseNum)
  const valid = parsed.every((x) => x !== null && x > 1)
  const combo = valid ? parlay(parsed.map((o) => ({ odds: o!, prob: 1 / o! / (1 + m / 100) }))) : null

  return (
    <>
      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        <Range label="Ventaja por apuesta" value={edge} set={setEdge} min={-10} max={10} step={1} show={signedPct(edge / 100, 0)} />
        <Range label="Cuota media" value={odds} set={setOdds} min={1.2} max={5} step={0.1} show={num(odds)} />
        <Range label="Banca por apuesta" value={stake} set={setStake} min={0.5} max={20} step={0.5} show={pct(stake / 100)} />
      </div>
      <section className="mt-6 rounded-md bg-court p-5 text-white">
        <p className="text-lg font-semibold">Tras {BETS} apuestas, {pct(s.losing, 0)} de los casos acaban perdiendo y {pct(s.halved, 0)} pierden más de la mitad de la banca.</p>
        <div className="mt-4 flex gap-2 text-sm">
          <div className="flex h-52 w-10 shrink-0 flex-col justify-between text-right text-white/80"><span>×{num(max, 1)}</span><span>0</span></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-52 min-w-0 flex-1 border-b border-l border-white/60" role="img" aria-label={`Banca mediana final: ${num(s.p50.at(-1)!)} veces la inicial`}>
            <polygon points={`${line(s.p95)} ${line(s.p5).split(" ").reverse().join(" ")}`} fill="white" opacity=".2" />
            <line x1="0" x2="100" y1={100 - 100 / max} y2={100 - 100 / max} stroke="white" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <polyline points={line(s.p50)} fill="none" stroke="var(--color-ball)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <p className="mt-3 text-sm text-white/90">Amarillo: el caso central, que acaba en ×{num(s.p50.at(-1)!)}. Banda: 9 de cada 10 casos. Discontinua: la banca inicial.</p>
      </section>
      <p className="mt-4 max-w-prose">{Number.isFinite(need) ? <>Para distinguir esa ventaja del azar harían falta unas <strong>{num(need, 0)} apuestas</strong>.</> : "Sin ventaja, ninguna gestión de la banca convierte las apuestas en rentables."}</p>
      <p className="mt-2 max-w-prose text-soft">Quien apuesta sin método pierde, a la larga, más o menos el margen de la casa. Por eso el simulador empieza en −5 %.</p>

      <section className="mt-10">
        <h2>Lo que cuesta una combinada</h2>
        <p className="mt-2 max-w-prose text-soft">Al juntar partidos se multiplica la cuota, y también el margen que te cobran.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {legs.map((l, i) => <label key={i} className="field">Cuota {i + 1}<input value={l} inputMode="decimal" onChange={(e) => setLegs(legs.map((x, j) => (j === i ? e.target.value : x)))} /></label>)}
        </div>
        <div className="mt-3 flex gap-3">
          <button className="btn btn-line" disabled={legs.length >= 8} onClick={() => setLegs([...legs, "1,80"])}>Añadir partido</button>
          <button className="btn btn-line" disabled={legs.length <= 1} onClick={() => setLegs(legs.slice(0, -1))}>Quitar</button>
        </div>
        <div className="mt-5 max-w-xs"><Range label="Margen de la casa" value={m} set={setM} min={0} max={12} step={1} show={pct(m / 100, 0)} /></div>
        <p className="mt-4 max-w-prose" aria-live="polite">{combo ? <>Cuota <strong>{num(combo.odds)}</strong>, aciertas <strong>{pct(combo.prob)}</strong> de las veces y pierdes de media <strong>{num(-combo.ev * 100, 1)} €</strong> por cada 100 € apostados.</> : "Escribe cuotas mayores que 1, por ejemplo 1,85."}</p>
      </section>
    </>
  )
}

function Range(p: { label: string; value: number; set: (n: number) => void; min: number; max: number; step: number; show: string }) {
  return <label className="grid gap-1"><span className="flex justify-between"><span className="text-soft">{p.label}</span><strong>{p.show}</strong></span><input type="range" className="h-11 w-full accent-court" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.set(Number(e.target.value))} /></label>
}
