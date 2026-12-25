"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

const TABS = [["/app", "Partidos"], ["/app/diario", "Diario"], ["/app/simulador", "Simulador"], ["/app/agentes", "Agentes"], ["/cuenta", "Cuenta"]] as const

export function AppNav() {
  const path = usePathname()
  return (
    <header className="bg-court-deep text-white">
      <div className="mx-auto max-w-5xl px-4 pt-3">
        <Link href="/" className="text-lg font-bold">Tenis v3</Link>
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
