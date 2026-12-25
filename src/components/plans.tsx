import { FREE_MATCHES } from "@/server/gate"

export const PRICE = process.env.NEXT_PUBLIC_PRICE_LABEL || "7,99 € al mes"

export function Plans({ action }: { action: React.ReactNode }) {
  return (
    <div className="grid border-y-2 border-ink sm:grid-cols-2 sm:divide-x-2 sm:divide-ink">
      <div className="py-6 sm:pr-8">
        <h3 className="text-xl">Gratis</h3>
        <ul className="mt-3 grid gap-1.5"><li>Los {FREE_MATCHES} próximos partidos, con todas las casas</li><li>Diario sin límite de apuestas</li><li>Simulador y calculadora de combinadas</li><li>Descarga de tus datos</li></ul>
      </div>
      <div className="border-t-2 border-ink py-6 sm:border-t-0 sm:pl-8">
        <h3 className="text-xl">Pro, {PRICE}</h3>
        <ul className="mt-3 grid gap-1.5"><li>Todos los partidos ATP y WTA disponibles</li><li>Todas las cuotas por encima del precio justo</li><li>El informe completo de cada agente</li><li>Se cancela desde la cuenta, sin permanencia</li></ul>
        <div className="mt-5">{action}</div>
      </div>
    </div>
  )
}
