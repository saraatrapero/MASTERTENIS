import type { Metadata } from "next"
import { AccountActions, LoginForm } from "@/components/account"
import { AppNav } from "@/components/app-nav"
import { Plans } from "@/components/plans"
import { authReady, billingReady } from "@/server/env"
import { currentUser } from "@/server/supabase"

export const metadata: Metadata = { title: "Cuenta" }
export const dynamic = "force-dynamic"

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; pago?: string }> }) {
  const q = await searchParams
  const user = await currentUser()
  return (
    <>
      <AppNav />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="!text-3xl">Cuenta</h1>
        {q.error === "enlace" && <p role="alert" className="mt-4 border-l-4 border-loss bg-white px-4 py-3">Ese enlace ha caducado o se abrió en otro navegador. Pide uno nuevo.</p>}
        {q.error === "pagos" && <p role="alert" className="mt-4 border-l-4 border-loss bg-white px-4 py-3">No se ha podido abrir el pago. No se te ha cobrado nada.</p>}
        {q.pago === "ok" && user?.plan !== "pro" && <p role="status" className="mt-4 bg-white px-4 py-3">Pago recibido. El plan Pro se activa en unos segundos; recarga la página.</p>}
        {!authReady ? (
          <p className="mt-4 max-w-prose">Las cuentas aún no están activadas en esta instalación. Mientras tanto, todo está abierto y el diario se guarda en tu navegador.</p>
        ) : !user ? (
          <><p className="mt-3 max-w-prose text-soft">Entra con tu correo, sin contraseña, para tener el diario en todos tus dispositivos.</p><LoginForm /></>
        ) : (
          <p className="mt-3">{user.email}. Plan <strong>{user.plan === "pro" ? "Pro" : "Gratis"}</strong>.</p>
        )}
        <div className="mt-10">
          <h2 className="mb-4">Planes</h2>
          <Plans action={
            !billingReady ? <p className="text-soft">Los pagos aún no están activados.</p>
            : !user ? <p className="text-soft">Entra primero con tu correo.</p>
            : <form method="post" action={user.plan === "pro" ? "/api/portal" : "/api/checkout"}><button className="btn">{user.plan === "pro" ? "Gestionar la suscripción" : "Suscribirme a Pro"}</button></form>
          } />
          <p className="mt-4 max-w-prose text-soft">Pagas por comparar y medir mejor. Pro no garantiza ganancias: apostando puedes perder todo lo que pongas.</p>
        </div>
        {user && <AccountActions />}
      </main>
    </>
  )
}
