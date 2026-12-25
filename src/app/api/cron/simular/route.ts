import { createHash, timingSafeEqual } from "node:crypto"
import { env, paperReady } from "@/server/env"
import { runPaper } from "@/server/paper"

export const maxDuration = 60
const h = (s: string) => createHash("sha256").update(s).digest()

export async function POST(req: Request) {
  if (!paperReady) return new Response("Simulación sin configurar", { status: 503 })
  if (!timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${env.cronSecret}`))) return new Response("No autorizado", { status: 401 })
  try {
    return Response.json(await runPaper())
  } catch (e) {
    console.error("simular", e instanceof Error ? e.message : e)
    return new Response("La pasada ha fallado", { status: 500 })
  }
}
