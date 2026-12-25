"use client"
import { useEffect, useRef } from "react"

const KEY = "tenis.mayor18"

export function AgeGate() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let ok = false
    try { ok = localStorage.getItem(KEY) === "si" } catch {}
    if (!ok) ref.current?.showModal()
  }, [])
  const accept = () => {
    try { localStorage.setItem(KEY, "si") } catch {}
    ref.current?.close()
  }
  return (
    <dialog ref={ref} onCancel={(e) => e.preventDefault()} className="m-auto w-[min(92vw,26rem)] rounded-md p-6 text-ink backdrop:bg-court-deep/95">
      <h2>¿Tienes 18 años o más?</h2>
      <p className="mt-3">Esta app habla de apuestas. En ellas, lo habitual a la larga es perder dinero.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="btn" onClick={accept}>Sí, tengo 18 o más</button>
        <a className="btn btn-line" href="/">No, salir</a>
      </div>
    </dialog>
  )
}
