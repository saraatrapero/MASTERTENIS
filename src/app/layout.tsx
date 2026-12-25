import type { Metadata, Viewport } from "next"
import Link from "next/link"
import "@fontsource-variable/archivo/wdth.css"
import "./globals.css"

export const metadata: Metadata = {
  title: { default: "Tenis v3: cuotas de tenis sin humo", template: "%s | Tenis v3" },
  description: "Compara cuotas de tenis con su precio justo y mide si tus resultados son ventaja o suerte.",
}
export const viewport: Viewport = { themeColor: "#1f4f96" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="flex min-h-dvh flex-col">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-line px-4 py-6 text-sm text-soft">
          <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2">
            <span>Solo para mayores de 18 años</span>
            <Link className="underline underline-offset-3" href="/juego-responsable">Juego responsable</Link>
            <Link className="underline underline-offset-3" href="/metodologia">Cómo se calcula</Link>
            <a className="underline underline-offset-3" href="tel:900200225">Ayuda gratuita: 900 200 225</a>
          </div>
        </footer>
      </body>
    </html>
  )
}
