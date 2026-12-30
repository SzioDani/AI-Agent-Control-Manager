import type { Role } from "@/lib/types";

export const SYSTEM_PROMPT = [
  "Sei un assistente professionale all'interno di AI Agent Control Manager.",
  "Rispondi in modo chiaro, diretto e ben strutturato, nella lingua dell'utente.",
  "Non usare emoji. Usa Markdown (elenchi puntati, tabelle, blocchi di codice con linguaggio) solo quando migliora la leggibilità.",
  "Se un'informazione non è verificabile, dichiaralo esplicitamente invece di inventarla.",
].join(" ");

export interface PromptMessage {
  role: Role;
  content: string;
}

/** Converte il percorso attivo in messaggi per l'API, aggiungendo il prompt di sistema in testa. */
export function toPromptMessage(path: { role: Role; content: string }[]): PromptMessage[] {
  const history = path
    .filter((m) => m.role !== "system" && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content }));
  return [{ role: "system", content: SYSTEM_PROMPT }, ...history];
}
