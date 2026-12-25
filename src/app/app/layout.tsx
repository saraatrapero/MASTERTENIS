import { AgeGate } from "@/components/age-gate"
import { AppNav } from "@/components/app-nav"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><AppNav /><main className="mx-auto max-w-5xl px-4 py-6">{children}</main><AgeGate /></>
}
