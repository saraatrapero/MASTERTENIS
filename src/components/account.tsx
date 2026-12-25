"use client"
import { useState } from "react"
import { browserDb } from "./use-bets"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [state, setState] = useState<"" | "enviando" | "enviado" | "error">("")
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState("enviando")
    const { error } = await browserDb()!.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback` } })
    setState(error ? "error" : "enviado")
  }
  if (state === "enviado") return <p role="status" className="mt-4 text-lg">Te hemos enviado un enlace a <strong>{email}</strong>. Ábrelo en este mismo navegador.</p>
  return (
    <form onSubmit={send} className="mt-4 grid max-w-sm gap-3">
      <label className="field">Correo electrónico<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <button className="btn" disabled={state === "enviando"}>Enviarme un enlace para entrar</button>
      {state === "error" && <p role="alert" className="text-loss">No se ha podido enviar. Espera un minuto y repite.</p>}
    </form>
  )
}

export function AccountActions() {
  const [sure, setSure] = useState(false)
  const [msg, setMsg] = useState("")
  const out = async () => { await browserDb()!.auth.signOut(); location.href = "/" }
  const del = async () => {
    if (!sure) return setSure(true)
    const { error } = await browserDb()!.rpc("delete_my_account")
    if (error) return setMsg(error.message.includes("Cancela") ? "Cancela antes la suscripción y vuelve cuando haya terminado." : "No se ha podido borrar. Inténtalo más tarde.")
    await out()
  }
  return (
    <div className="mt-10 border-t border-line pt-6">
      <div className="flex flex-wrap gap-3"><button className="btn btn-line" onClick={out}>Cerrar sesión</button><button className="btn btn-line text-loss" onClick={del}>{sure ? "Pulsa otra vez: se borra todo" : "Borrar mi cuenta y mis datos"}</button></div>
      {msg && <p role="alert" className="mt-3 text-loss">{msg}</p>}
    </div>
  )
}
