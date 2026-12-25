"use client"
import { createBrowserClient } from "@supabase/ssr"
import { useCallback, useEffect, useMemo, useState } from "react"
import type { Bet } from "@/core/types"

const KEY = "tenis.apuestas"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

const readLocal = (): Bet[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

export const browserDb = () => (url && key ? createBrowserClient(url, key) : null)

/** Con sesión, el diario vive en la nube; sin ella, en este navegador. */
export function useBets() {
  const db = useMemo(browserDb, [])
  const [bets, setBets] = useState<Bet[] | null>(null)
  const [cloud, setCloud] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localCount, setLocalCount] = useState(0)

  useEffect(() => {
    let live = true
    ;(async () => {
      const local = readLocal()
      const user = db ? (await db.auth.getUser()).data.user : null
      if (!live) return
      if (!db || !user) return setBets(local)
      const { data, error } = await db.from("bets").select("id, placed_at, match, pick, odds, stake, closing_odds, result").order("placed_at", { ascending: false })
      if (!live) return
      setCloud(true)
      setLocalCount(local.length)
      if (error) { setError("No se ha podido cargar el diario. Recarga la página."); setBets([]) }
      else setBets(data.map((b) => ({ ...b, odds: Number(b.odds), stake: Number(b.stake), closing_odds: b.closing_odds === null ? null : Number(b.closing_odds) })) as Bet[])
    })()
    return () => { live = false }
  }, [db])

  const saveLocal = (next: Bet[]) => {
    try { localStorage.setItem(KEY, JSON.stringify(next)); setBets(next); setError(null); return true }
    catch { setError("Este navegador no deja guardar datos. Prueba fuera del modo privado."); return false }
  }
  const fail = () => { setError("No se ha guardado. Comprueba la conexión y repite."); return false }

  const add = useCallback(async (b: Bet) => {
    if (!cloud) return saveLocal([b, ...(bets ?? [])])
    const { error } = await db!.from("bets").insert(b)
    if (error) return fail()
    setBets((x) => [b, ...(x ?? [])]); setError(null)
    return true
  }, [bets, cloud, db])

  const update = useCallback(async (id: string, patch: Partial<Bet>) => {
    const next = (bets ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b))
    if (!cloud) return saveLocal(next)
    const { error } = await db!.from("bets").update(patch).eq("id", id)
    if (error) return fail()
    setBets(next); setError(null)
    return true
  }, [bets, cloud, db])

  const remove = useCallback(async (id: string) => {
    const next = (bets ?? []).filter((b) => b.id !== id)
    if (!cloud) return saveLocal(next)
    const { error } = await db!.from("bets").delete().eq("id", id)
    if (error) return fail()
    setBets(next); setError(null)
    return true
  }, [bets, cloud, db])

  /** Sube las apuestas de este navegador. Repetirlo no las duplica: conservan su id. */
  const upload = useCallback(async () => {
    const local = readLocal()
    const { error } = await db!.from("bets").upsert(local, { onConflict: "id", ignoreDuplicates: true })
    if (error) return fail()
    try { localStorage.removeItem(KEY) } catch {}
    setLocalCount(0)
    setBets((x) => [...(x ?? []), ...local.filter((l) => !(x ?? []).some((b) => b.id === l.id))].sort((a, b) => b.placed_at.localeCompare(a.placed_at)))
    return true
  }, [db])

  return { bets, cloud, error, localCount, add, update, remove, upload }
}
