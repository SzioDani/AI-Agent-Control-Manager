import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const ACCESS_COOKIE = "acm-at";
export const REFRESH_COOKIE = "acm-rt";

const YEAR_SECONDS = 60 * 60 * 24 * 365;

export function hasSupabaseEnv(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function envProblem(): string | null {
  if (hasSupabaseEnv()) return null;
  return "Supabase non configurato: inserisci NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY nelle variabili d'ambiente.";
}

/**
 * Client Supabase lato server con sessione conservata in cookie HttpOnly.
 * Il token non è mai leggibile dagli script del browser: ogni accesso ai dati
 * passa da Server Action o Route Handler, dove la policy RLS usa auth.uid().
 *
 * Il "jar" mantiene in memoria i cookie aggiornati nella stessa richiesta,
 * così dopo il login anonimo il client vede subito la nuova sessione.
 */
export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Variabili d'ambiente Supabase mancanti.");
  }

  const cookieStore = await cookies();
  const jar = new Map<string, string>();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name === ACCESS_COOKIE || cookie.name === REFRESH_COOKIE) {
      jar.set(cookie.name, cookie.value);
    }
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (listToSet) => {
        for (const { name, value } of listToSet) {
          jar.set(name, value);
          try {
            cookieStore.set(name, value, {
              path: "/",
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
              maxAge: value ? YEAR_SECONDS : 0,
            });
          } catch {
            // Fuori da Server Action o Route Handler i cookie non si possono scrivere:
            // in quel caso la sessione resta valida solo per la richiesta corrente.
          }
        }
      },
    },
  });
}
