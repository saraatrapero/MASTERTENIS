import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Juego responsable" }
export default function Page() {
  return (
    <main className="prose mx-auto max-w-2xl px-4 py-8">
      <Link href="/">Volver al inicio</Link>
      <h1 className="!text-3xl">Juego responsable</h1>
      <p>Apostar no es una forma de ganar un sueldo ni de recuperar dinero. Apuesta solo lo que puedas perder sin que cambie tu mes.</p>
      <h2>Señales para parar</h2>
      <ul><li>Subes el importe para recuperar lo perdido.</li><li>Ocultas a alguien cuánto apuestas.</li><li>Usas dinero que era para otra cosa.</li><li>Te cuesta pensar en algo que no sea la próxima apuesta.</li></ul>
      <h2>Hablar con alguien</h2>
      <p>La Federación Española de Jugadores de Azar Rehabilitados (FEJAR) atiende gratis en el <a href="tel:900200225">900 200 225</a>. En su web, <a href="https://fejar.org" rel="noopener">fejar.org</a>, hay más recursos.</p>
      <h2>Cerrarte el acceso</h2>
      <p>Puedes inscribirte en el Registro General de Interdicciones de Acceso al Juego (RGIAJ). Mientras estés inscrito, los operadores con licencia en España no pueden dejarte jugar. Se pide en la <a href="https://www.ordenacionjuego.es" rel="noopener">Dirección General de Ordenación del Juego</a>.</p>
    </main>
  )
}
