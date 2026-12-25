import type { Metadata } from "next"
import { DEFAULTS } from "@/agents/pipeline"
import { MatchList } from "@/components/match-list"
import { currentView } from "@/server/view"

export const metadata: Metadata = { title: "Partidos" }
export const dynamic = "force-dynamic"

export default async function Page() {
  const v = await currentView()
  return (
    <>
      <h1 className="!text-3xl">Partidos</h1>
      <p className="mt-2 max-w-prose text-soft">La línea blanca es el precio justo. A la derecha, las casas que pagan de más; a la izquierda, las que pagan de menos.</p>
      {v.mode === "prueba" && <p className="mt-4 border-l-4 border-ball bg-white px-4 py-3"><strong>Datos de prueba.</strong> Los jugadores, los partidos y las cuotas son inventados.</p>}
      {v.mode === "error" && <p role="alert" className="mt-4 border-l-4 border-loss bg-white px-4 py-3"><strong>No se han podido leer las cuotas.</strong> Vuelve a intentarlo en unos minutos. El motivo está en Agentes.</p>}
      {v.mode !== "error" && <div className="mt-6"><MatchList view={v} proven={v.evidence === "ventaja"} reference={v.mode === "prueba" ? "ref" : DEFAULTS.reference} /></div>}
    </>
  )
}
