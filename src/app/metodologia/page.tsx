import type { Metadata } from "next"
import Link from "next/link"
import { DEFAULTS } from "@/agents/pipeline"
import { pct } from "@/core/format"

export const metadata: Metadata = { title: "Cómo se calcula" }
export default function Page() {
  return (
    <main className="prose mx-auto max-w-2xl px-4 py-8">
      <Link href="/app">Volver a los partidos</Link>
      <h1 className="!text-3xl">Cómo se calcula</h1>
      <p>Toda cuota esconde una probabilidad y un margen. Una cuota de 1,90 a cada lado equivale a un 52,6 % más un 52,6 %: ese 5,3 % de más es lo que cobra la casa.</p>
      <h2>Precio justo</h2>
      <p>Quitamos el margen a una casa de referencia de margen bajo. Si no está, usamos la mediana de al menos {DEFAULTS.minBooks} casas, sin contar la que se está juzgando.</p>
      <h2>Cuándo avisamos</h2>
      <p>Cuando una cuota paga entre un {pct(DEFAULTS.minEv, 0)} y un {pct(DEFAULTS.maxEv, 0)} más de lo justo. Por encima de eso suele ser un error de datos y se descarta. En los mercados de intercambio descontamos un {pct(DEFAULTS.exchangeCommission, 0)} de comisión; la tuya puede ser otra.</p>
      <h2>Cuánto arriesgar</h2>
      <p>Un cuarto de lo que indica la fórmula de Kelly, con un máximo del {pct(DEFAULTS.maxStake, 0)} de la banca por apuesta.</p>
      <h2>Lo que no sabemos</h2>
      <ul>
        <li>El precio justo es una estimación del mercado, no la verdad.</li>
        <li>Las cuotas tienen retraso. Cuando llegues, puede que ya no estén.</li>
        <li>Las casas pueden limitar a quien suele coger las mejores cuotas.</li>
        <li>Si seguir los avisos da dinero. Se mide con apuestas simuladas en la sección Pruebas.</li>
      </ul>
      <h2>Modelo propio</h2>
      <p>Hay un modelo Elo que está apagado por defecto. Solo se enciende si mejora al mercado en partidos que no había visto.</p>
    </main>
  )
}
