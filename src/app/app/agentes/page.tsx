import type { Metadata } from "next"
import { AGENTS, COLLECTOR, EVALUATOR } from "@/agents/pipeline"
import { when } from "@/core/format"
import { currentView } from "@/server/view"

export const metadata: Metadata = { title: "Agentes" }
export const dynamic = "force-dynamic"

const LABEL = { ok: "Correcto", aviso: "Con avisos", bloqueo: "Detenido" }
const COLOR = { ok: "bg-outer text-white", aviso: "bg-ball text-ink", bloqueo: "bg-loss text-white" }

export default async function Page() {
  const v = await currentView()
  const roles = Object.fromEntries([COLLECTOR, ...AGENTS, EVALUATOR].map((a) => [a.id, a.role]))
  return (
    <>
      <h1 className="!text-3xl">Agentes</h1>
      <p className="mt-2 max-w-prose text-soft">Trabajan en este orden. Si uno falla, no se publica ninguna señal. Última pasada: {when(v.now)}.</p>
      <ol className="mt-6 border-t border-line">
        {v.reports.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[1.75rem_1fr] border-b border-line py-4">
            <span className="text-soft">{i + 1}</span>
            <div>
              <div className="flex items-baseline justify-between gap-3"><h3>{r.name}</h3><span className={`shrink-0 rounded-sm px-2 py-0.5 text-sm ${COLOR[r.status]}`}>{LABEL[r.status]}</span></div>
              <p className="text-soft">{roles[r.id]}</p>
              <p className="mt-1.5 font-medium">{r.summary}</p>
              {r.details.length > 0 && <ul className="mt-1 text-sm text-soft">{r.details.slice(0, 8).map((d, j) => <li key={j}>{d}</li>)}</ul>}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
