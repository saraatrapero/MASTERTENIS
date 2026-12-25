import type { Metadata } from "next"
import { Simulator } from "@/components/simulator"

export const metadata: Metadata = { title: "Simulador" }
export default function Page() {
  return <><h1 className="!text-3xl">Simulador</h1><p className="mt-2 max-w-prose text-soft">Qué puede pasarle a tu banca según la ventaja que tengas de verdad, no la que creas tener.</p><Simulator /></>
}
