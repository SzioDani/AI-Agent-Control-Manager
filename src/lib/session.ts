import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient, envProblem } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export interface SessionContext {
  supabase: SupabaseClient;
  userId: string;
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("anonymous") || lower.includes("disabled")) {
    return "Accesso ospite non attivo. In Supabase apri Authentication > Providers e attiva \"Anonymous sign-ins\".";
  }
  if (lower.includes("fetch") || lower.includes("network")) {
    return "Impossibile raggiungere Supabase: controlla NEXT_PUBLIC_SUPABASE_URL.";
  }
  if (lower.includes("api key") || lower.includes("invalid")) {
    return "Chiave anonima di Supabase non valida: controlla NEXT_PUBLIC_SUPABASE_ANON_KEY.";
  }
  return `Errore di autenticazione: ${message}`;
}

/**
 * Garantisce una sessione valida: ospite (utente anonimo) o registrato.
 * Deve essere chiamata solo da Server Action o Route Handler, perché può
 * scrivere i cookie di sessione.
 */
export async function requireSession(): Promise<{ ok: true; ctx: SessionContext } | { ok: false; error: string }> {
  const problem = envProblem();
  if (problem) return { ok: false, error: problem };

  const supabase = await createClient();

  let user = (await supabase.auth.getUser()).data.user;

  if (!user) {
    const anonymous = await supabase.auth.signInAnonymously();
    if (anonymous.error) {
      return { ok: false, error: friendlyAuthError(anonymous.error.message) };
    }
    user = anonymous.data.user;
  }

  if (!user) return { ok: false, error: "Impossibile creare la sessione ospite." };

  // Profilo creato al primo utilizzo (nessun trigger sulla tabella auth.users).
  await supabase.from("profiles").upsert({ id: user.id }, { onConflict: "id" });

  return { ok: true, ctx: { supabase, userId: user.id } };
}

/** Sessione per i Route Handler: l'utente deve già esistere, altrimenti 401. */
export async function readSession(): Promise<{ ok: true; ctx: SessionContext } | { ok: false; error: string }> {
  const problem = envProblem();
  if (problem) return { ok: false, error: problem };

  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return { ok: false, error: "Sessione non valida." };
  return { ok: true, ctx: { supabase, userId: user.id } };
}

export type EnsureSessionResult = ActionResult<{ userId: string }>;
