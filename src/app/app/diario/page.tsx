import type { Metadata } from "next"
import { Journal } from "@/components/journal"

export const metadata: Metadata = { title: "Diario" }
export default function Page() {
  return <><h1 className="!text-3xl">Diario</h1><p className="mt-2 max-w-prose text-soft">Mide si ganas por método o por suerte. La cuota de cierre, la última antes de empezar, es la mejor pista: batirla a menudo es buena señal.</p><Journal /></>
}
