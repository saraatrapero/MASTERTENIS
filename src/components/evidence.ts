import type { VerdictState } from "@/paper/evaluate"

export const VERDICT_TEXT: Record<VerdictState, [string, string]> = {
  aprendiendo: ["Todavía no se sabe si ganan", "Faltan apuestas simuladas para poder decir algo. No pongas dinero real."],
  "sin-ventaja": ["No hay ventaja demostrada", "El resultado encaja con la suerte. No pongas dinero real."],
  perdida: ["Los avisos pierden", "La simulación indica que seguirlos cuesta dinero. No apuestes."],
  ventaja: ["Hay ventaja en la simulación", "Falta lo más difícil: comprobar que esas cuotas siguen ahí cuando llegas y que la casa te deja apostar."],
}
