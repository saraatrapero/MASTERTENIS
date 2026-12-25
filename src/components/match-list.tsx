"use client"
import { useState } from "react"
import { when } from "@/core/format"
import type { View } from "@/server/gate"
import { MatchPanel } from "./match-panel"

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

export function MatchList({ view, reference, proven }: { view: View; reference: string; proven: boolean }) {
  const [tour, setTour] = useState("todos")
  const [q, setQ] = useState("")
  const [only, setOnly] = useState(false)
  const fits = (m: { tour: string; home: string; away: string; tournament: string }) =>
    (tour === "todos" || m.tour === tour) && norm(`${m.home} ${m.away} ${m.tournament}`).includes(norm(q.trim()))
  const signalOf = (id: string) => view.signals.find((s) => s.matchId === id)
  const open = view.open.filter((m) => fits(m) && (!only || signalOf(m.id)))
  const locked = only ? [] : view.locked.filter(fits)

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] items-end gap-3 sm:grid-cols-[1fr_auto_auto]">
        <label className="field">Jugador o torneo<input value={q} onChange={(e) => setQ(e.target.value)} type="search" /></label>
        <label className="field">Circuito<select value={tour} onChange={(e) => setTour(e.target.value)}><option value="todos">Todos</option><option>ATP</option><option>WTA</option></select></label>
        <label className="col-span-2 flex min-h-11 items-center gap-2 sm:col-span-1"><input type="checkbox" className="size-5" checked={only} onChange={(e) => setOnly(e.target.checked)} />Solo por encima de lo justo</label>
      </div>
      <div className="mt-5 grid gap-4">
        {open.map((m) => <MatchPanel key={m.id} m={m} signal={signalOf(m.id)} reference={reference} proven={proven} />)}
        {!open.length && !locked.length && <p className="py-8 text-soft">Ningún partido coincide. Quita algún filtro o vuelve más tarde: la mayoría de los días no hay cuotas que merezcan la pena.</p>}
      </div>
      {locked.length > 0 && (
        <section className="mt-8">
          <h2>{locked.length} partidos más con Pro</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {locked.map((m) => <li key={m.id} className="flex justify-between gap-4 py-2.5"><span>{m.home} – {m.away}</span><span className="shrink-0 text-soft">{when(m.start)}</span></li>)}
          </ul>
          <a className="btn mt-4" href="/cuenta">Ver el plan Pro</a>
        </section>
      )}
    </>
  )
}
