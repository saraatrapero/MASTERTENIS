"use client"
import { useEffect, useState } from "react"
import { betsToCsv } from "@/core/csv"
import { eur, num, parseNum, pct, signedPct } from "@/core/format"
import { MIN_SAMPLE, betProfit, summarize, type Verdict } from "@/core/stats"
import type { Bet, BetResult } from "@/core/types"
import { useBets } from "./use-bets"

const LIMIT_KEY = "tenis.limite"
const VERDICT: Record<Verdict, [string, string]> = {
  "sin-datos": ["Aún no hay nada que medir", "Apunta tus apuestas, también las que pierdes. Con las ganadas solas el resultado no vale."],
  "muestra-corta": ["Es pronto para saberlo", `Con menos de ${MIN_SAMPLE} apuestas cerradas, la suerte pesa más que cualquier método.`],
  "sin-evidencia": ["No se distingue de la suerte", "El margen de error incluye el cero: tus resultados encajan con no tener ventaja."],
  ventaja: ["Hay indicios de ventaja", "El margen de error queda por encima de cero. Puede dejar de cumplirse."],
  desventaja: ["Estás perdiendo de forma consistente", "No es mala racha: el margen de error queda por debajo de cero. Lo sensato es parar."],
}
const empty = { match: "", pick: "", odds: "", stake: "" }
const uuid = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16))

export function Journal() {
  const { bets, cloud, error, localCount, add, update, remove, upload } = useBets()
  const [f, setF] = useState(empty)
  const [msg, setMsg] = useState<string | null>(null)
  const [limit, setLimit] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => { try { setLimit(localStorage.getItem(LIMIT_KEY) ?? "") } catch {} }, [])

  if (!bets) return <p className="mt-6 text-soft">Cargando el diario…</p>
  const s = summarize(bets)
  const month = new Date().toISOString().slice(0, 7)
  const spent = bets.filter((b) => b.placed_at.startsWith(month)).reduce((x, b) => x + b.stake, 0)
  const cap = parseNum(limit)
  const [title, text] = VERDICT[s.verdict]

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const odds = parseNum(f.odds)
    const stake = parseNum(f.stake)
    if (!f.match.trim() || !f.pick.trim()) return setMsg("Escribe el partido y a quién has apostado.")
    if (!odds || odds <= 1 || odds >= 1000) return setMsg("La cuota tiene que ser mayor que 1, por ejemplo 1,85.")
    if (!stake || stake >= 1_000_000) return setMsg("El importe tiene que ser mayor que 0.")
    if (cap !== null && spent + stake > cap) return setMsg(`Con esta apuesta pasas tu límite de ${eur(cap)} al mes. Llevas ${eur(spent)}.`)
    setMsg(null)
    setBusy(true)
    const ok = await add({ id: uuid(), placed_at: new Date().toISOString(), match: f.match.trim(), pick: f.pick.trim(), odds, stake, closing_odds: null, result: "pendiente" })
    setBusy(false)
    if (ok) setF(empty)
  }
  function download() {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([betsToCsv(bets!)], { type: "text/csv;charset=utf-8" }))
    a.download = "diario-tenis.csv"
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  return (
    <>
      <section className="mt-6 rounded-md bg-court p-5 text-white">
        <h2>{title}</h2>
        <p className="mt-2 max-w-prose text-white/90">{text}</p>
        {s.n > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Stat label="Resultado" value={eur(s.profit)} />
            <Stat label="Rendimiento" value={signedPct(s.yieldPct)} note={s.ci && s.n >= 10 ? `entre ${signedPct(s.ci[0], 0)} y ${signedPct(s.ci[1], 0)}` : undefined} />
            <Stat label="Acierto" value={pct(s.hitRate, 0)} note={`${s.n} cerradas, ${s.pending} abiertas`} />
            <Stat label="Frente al cierre" value={s.clv === null ? "Sin datos" : signedPct(s.clv)} note={s.clvCount ? `${s.clvCount} con cuota de cierre` : undefined} />
            <Stat label="Peor bajón" value={eur(s.drawdown)} />
          </dl>
        )}
      </section>

      {error && <p role="alert" className="mt-4 border-l-4 border-loss bg-white px-4 py-3">{error}</p>}
      {cloud && localCount > 0 && <p className="mt-4 bg-white px-4 py-3">Hay {localCount} apuestas guardadas solo en este navegador. <button className="font-semibold underline" onClick={upload}>Subirlas a mi cuenta</button></p>}

      <form onSubmit={submit} className="mt-8">
        <h2>Apuntar una apuesta</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="field col-span-2">Partido<input value={f.match} onChange={set("match")} maxLength={200} /></label>
          <label className="field col-span-2">A quién apuestas<input value={f.pick} onChange={set("pick")} maxLength={120} /></label>
          <label className="field">Cuota<input value={f.odds} onChange={set("odds")} inputMode="decimal" placeholder="1,85" /></label>
          <label className="field">Importe en euros<input value={f.stake} onChange={set("stake")} inputMode="decimal" placeholder="10" /></label>
          <label className="field col-span-2">Límite mensual en euros
            <input value={limit} inputMode="decimal" placeholder="Sin límite" onChange={(e) => { setLimit(e.target.value); try { localStorage.setItem(LIMIT_KEY, e.target.value) } catch {} }} />
          </label>
        </div>
        {msg && <p role="alert" className="mt-3 text-loss">{msg}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-4"><button className="btn" disabled={busy}>Apuntar apuesta</button><span className="text-soft">Este mes: {eur(spent)}{cap !== null && ` de ${eur(cap)}`}</span></div>
      </form>

      {bets.length > 0 && (
        <section className="mt-10">
          <div className="flex items-end justify-between gap-3"><h2>Tus apuestas</h2><button className="btn btn-line" onClick={download}>Descargar CSV</button></div>
          <ul className="mt-3 border-t border-line">{bets.map((b) => <Row key={b.id} b={b} update={update} remove={remove} />)}</ul>
        </section>
      )}
      <p className="mt-8 text-sm text-soft">{cloud ? "El diario se guarda en tu cuenta." : "El diario se guarda solo en este navegador. Si borras sus datos, se pierde: descarga una copia."}</p>
    </>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div><dt className="text-sm text-white/80">{label}</dt><dd className="text-xl font-semibold">{value}</dd>{note && <dd className="text-sm text-white/80">{note}</dd>}</div>
}

function Row({ b, update, remove }: { b: Bet; update: (id: string, p: Partial<Bet>) => Promise<boolean>; remove: (id: string) => Promise<boolean> }) {
  const [close, setClose] = useState(b.closing_odds ? num(b.closing_odds) : "")
  const [sure, setSure] = useState(false)
  const [bad, setBad] = useState(false)
  const p = betProfit(b)
  const saveClose = () => {
    const v = close.trim() ? parseNum(close) : null
    if (close.trim() && (!v || v <= 1 || v >= 1000)) return setBad(true)
    setBad(false)
    if (v !== b.closing_odds) update(b.id, { closing_odds: v })
  }
  return (
    <li className="border-b border-line py-3">
      <div className="flex justify-between gap-4">
        <div><strong>{b.pick}</strong> a {num(b.odds)}<div className="text-sm text-soft">{b.match}. {new Date(b.placed_at).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })}, {eur(b.stake)}</div></div>
        {(b.result === "ganada" || b.result === "perdida") && <strong className={p < 0 ? "text-loss" : "text-outer"}>{p > 0 ? "+" : ""}{eur(p)}</strong>}
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="field w-32">Resultado<select value={b.result} onChange={(e) => update(b.id, { result: e.target.value as BetResult })}><option value="pendiente">Pendiente</option><option value="ganada">Ganada</option><option value="perdida">Perdida</option><option value="nula">Nula</option></select></label>
        <label className="field w-32">Cuota de cierre<input value={close} aria-invalid={bad} onChange={(e) => setClose(e.target.value)} onBlur={saveClose} inputMode="decimal" /></label>
        <button className="min-h-11 text-sm text-loss underline" onBlur={() => setSure(false)} onClick={() => (sure ? remove(b.id) : setSure(true))}>{sure ? "Pulsa otra vez para borrar" : "Borrar"}</button>
      </div>
      {bad && <p role="alert" className="mt-1 text-sm text-loss">La cuota de cierre tiene que ser mayor que 1.</p>}
    </li>
  )
}
