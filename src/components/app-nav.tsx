"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

const TABS = [["/app", "Partidos"], ["/app/pruebas", "Pruebas"], ["/app/diario", "Diario"], ["/app/simulador", "Simulador"], ["/app/agentes", "Agentes"]] as const

export function AppNav() {
  const path = usePathname()
  return (
    <header className="bg-court-deep text-white">
      <div className="mx-auto max-w-5xl px-4 pt-1">
        <div className="flex items-center justify-between"><Link href="/" className="text-lg font-bold">Tenis v3</Link><Link href="/cuenta" aria-current={path === "/cuenta" ? "page" : undefined} className={`flex min-h-11 items-center underline-offset-4 ${path === "/cuenta" ? "font-semibold underline" : "text-white/85"}`}>Cuenta</Link></div>
        <nav className="-mx-4 mt-1 flex overflow-x-auto px-4" aria-label="Secciones">
          {TABS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center border-b-4 px-2 text-[0.95rem] first:pl-0 sm:px-3 ${path === href ? "border-ball font-semibold" : "border-transparent text-white/85"}`}>{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
