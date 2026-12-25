import Link from "next/link"
import { NetLine } from "@/components/net-line"
import { Plans } from "@/components/plans"

export default function Home() {
  const prices = [["A", 1.94], ["B", 1.97], ["C", 1.99], ["D", 2.02], ["E", 2.11]].map(([t, odds]) => ({ title: `Casa ${t}`, odds: odds as number }))
  const prob = 1 / 2.05
  return (
    <main>
      <section className="bg-court-deep text-white">
        <div className="mx-auto max-w-5xl px-4 pt-4 pb-12">
          <div className="flex items-center justify-between"><span className="text-lg font-bold">Tenis v3</span><Link href="/app" className="flex min-h-11 items-center font-semibold underline underline-offset-4">Entrar</Link></div>
          <h1 className="mt-10 max-w-[16ch]">La red es el precio justo. Mira qué cuotas la pasan.</h1>
          <p className="mt-5 max-w-prose text-lg text-white/90">Comparamos las cuotas de cada partido con lo que valen sin el margen de la casa. Y medimos si tus resultados son método o suerte.</p>
          <div className="mt-8 max-w-2xl rounded-md border-2 border-white bg-court px-5 py-5">
            <NetLine player="Ejemplo: jugadora local" prob={prob} prices={prices} best={{ title: "Casa E", odds: 2.11, ev: prob * 2.11 - 1 }} />
          </div>
          <Link href="/app" className="btn btn-ball mt-8">Ver partidos</Link>
        </div>
      </section>
      <div className="mx-auto max-w-5xl px-4 py-12">
        <section className="max-w-prose">
          <h2>Lo que no vas a ver aquí</h2>
          <p className="mt-3">Ni «85 % de acierto» ni apuestas seguras. La mayoría de quienes apuestan pierden, y muchos días la app te dirá que no hay ninguna cuota que merezca la pena. Ese es el servicio.</p>
          <p className="mt-3">Tampoco cobramos de las casas de apuestas: no hay enlaces ni bonos, así que nos da igual si apuestas o no.</p>
        </section>
        <section className="mt-12"><h2 className="mb-4">Planes</h2><Plans action={<Link className="btn" href="/cuenta">Ver cómo suscribirse</Link>} /></section>
      </div>
    </main>
  )
}
