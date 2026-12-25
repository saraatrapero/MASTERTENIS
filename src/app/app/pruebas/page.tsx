import type { Metadata } from "next"
import { VERDICT_TEXT } from "@/components/evidence"
import { eur, num, signedPct, when } from "@/core/format"
import { MIN_VERDICT, closeEv } from "@/paper/evaluate"
import { env, paperReady } from "@/server/env"
import { paperState, startedBets } from "@/server/paper"
import { currentUser } from "@/server/supabase"

export const metadata: Metadata = { title: "Pruebas" }
export const dynamic = "force-dynamic"

export default async function Page() {
  return (
    <>
      <h1 className="!text-3xl">Pruebas</h1>
      <p className="mt-2 max-w-prose text-soft">La app apuesta sola con dinero ficticio y mide si sus avisos ganan a la cuota de cierre. Cada predicción queda fija al apuntarla y no se puede borrar.</p>
      {paperReady ? <Live /> : <Setup />}
    </>
  )
}

function Setup() {
  return (
    <section className="mt-6 max-w-prose rounded-md bg-court p-5 text-white">
      <h2>La simulación aún no está en marcha</h2>
      <p className="mt-2">Necesita la clave de cuotas, la base de datos y una tarea que la despierte cada 15 minutos. Los pasos están en el archivo docs/SIMULACION.md.</p>
      <p className="mt-2">Con los partidos de prueba no se mide nada: son inventados y el resultado no querría decir nada.</p>
    </section>
  )
}

async function Live() {
  let state: Awaited<ReturnType<typeof paperState>>, bets: Awaited<ReturnType<typeof startedBets>>
  try { [state, bets] = await Promise.all([paperState(), startedBets()]) }
  catch { return <p role="alert" className="mt-6 border-l-4 border-loss bg-white px-4 py-3">No se ha podido leer la simulación. Recarga en unos minutos.</p> }
  const { evaluation: e, lastRun } = state
  if (!e) return <p className="mt-6">Aún no se ha hecho ninguna pasada. La primera llega cuando se active la tarea de cada 15 minutos.</p>
  const user = await currentUser()
  const owner = !!user && env.owners.includes(user.email.toLowerCase())
  const [title, text] = VERDICT_TEXT[e.state]
  const stopped = lastRun && Date.now() - Date.parse(lastRun.at) > 2 * 3_600_000
  const y = e.money.staked ? e.money.profit / e.money.staked : 0
  return (
    <>
      {stopped && <p role="alert" className="mt-4 border-l-4 border-loss bg-white px-4 py-3">Última pasada: {when(lastRun.at)}. La tarea parece parada.</p>}
      <section className="mt-6 rounded-md bg-court p-5 text-white">
        <h2>{title}</h2>
        <p className="mt-2 max-w-prose text-white/90">{text}</p>
        <div className="mt-4 h-2.5 bg-white/25" aria-hidden="true"><div className="h-full bg-ball" style={{ width: `${Math.min(100, (e.close.n / MIN_VERDICT) * 100)}%` }} /></div>
        <p className="mt-1.5 text-sm">{e.close.n} de {MIN_VERDICT} apuestas válidas para el veredicto</p>
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><dt className="text-sm text-white/80">Frente al cierre</dt><dd className="text-xl font-semibold">{e.close.n ? signedPct(e.close.mean) : "Sin datos"}</dd>{e.close.n >= 30 && <dd className="text-sm text-white/80">entre {signedPct(e.close.lo)} y {signedPct(e.close.hi)}</dd>}</div>
          <div><dt className="text-sm text-white/80">Dinero ficticio</dt><dd className="text-xl font-semibold">{eur(e.money.profit)}</dd><dd className="text-sm text-white/80">{e.money.n} con resultado, {signedPct(y)}</dd></div>
          <div><dt className="text-sm text-white/80">Apuntadas</dt><dd className="text-xl font-semibold">{num(e.total, 0)}</dd></div>
        </dl>
      </section>
      {!env.verifiedBooks.length && <p className="mt-4 border-l-4 border-ball bg-white px-4 py-3"><strong>El veredicto no avanza todavía.</strong> Solo cuentan las casas donde puedes apostar en España, y la lista VERIFIED_BOOKS está vacía. Lo que se ve abajo es orientativo.</p>}

      {e.segments.length > 0 && (
        <section className="mt-10">
          <h2>Qué funciona y qué no</h2>
          <p className="mt-2 max-w-prose text-soft">Un grupo se apaga cuando pierde de forma clara. Se sigue midiendo por si cambia.</p>
          <table className="mt-3 w-full text-left">
            <thead className="text-sm text-soft"><tr><th className="font-normal">Grupo</th><th className="text-right font-normal">Apuestas</th><th className="pl-4 text-right font-normal">Al cierre</th></tr></thead>
            <tbody>{e.segments.map((s) => <tr key={s.key} className="border-t border-line"><td className="py-2">{s.label}{s.off && <strong className="ml-2 text-loss">Apagado</strong>}</td><td className="text-right">{s.n}</td><td className="pl-4 text-right whitespace-nowrap">{signedPct(s.mean)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {bets.length > 0 && (
        <section className="mt-10">
          <h2>Últimas apuestas simuladas</h2>
          <ul className="mt-3 border-t border-line">
            {bets.map((b) => {
              const c = closeEv(b)
              return (
                <li key={b.id} className="border-b border-line py-3">
                  <div className="flex justify-between gap-4"><span><strong>{b[b.side]}</strong> a {num(b.odds)} en {b.title}</span><span className="shrink-0">{c === null ? "Sin cierre" : signedPct(c)}</span></div>
                  <div className="text-sm text-soft">{b.home} – {b.away}. {when(b.starts_at)}. {eur(b.stake)}, {b.result}</div>
                  {owner && b.result === "pendiente" && (
                    <form method="post" action="/api/resultado" className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={b.id} />
                      {(["ganada", "perdida", "nula"] as const).map((r) => <button key={r} name="result" value={r} className="btn btn-line capitalize">{r}</button>)}
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {lastRun && <p className="mt-8 text-sm text-soft">Última pasada: {when(lastRun.at)}. Créditos este mes: {lastRun.credits} de {lastRun.cap}.{lastRun.errors.length > 0 && ` Fallos: ${lastRun.errors.join("; ")}.`}</p>}
    </>
  )
}
