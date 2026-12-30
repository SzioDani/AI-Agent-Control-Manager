#!/usr/bin/env node
/**
 * Applica le migrazioni SQL di supabase/migrations a un progetto Supabase
 * tramite l'API di gestione, senza dover installare la CLI.
 *
 * Uso:
 *   SUPABASE_ACCESS_TOKEN=xxxx SUPABASE_PROJECT_REF=abcdefgh node scripts/supabase/apply-migrations.mjs
 *
 * Il token di accesso personale si crea su https://supabase.com/dashboard/account/tokens
 * Il riferimento del progetto compare in Impostazioni progetto > API (e nell'URL del progetto).
 * In alternativa, ogni file si può incollare direttamente nell'editor SQL di Supabase.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const migrationsDir = path.join(root, "supabase", "migrations");
const token = process.env.SUPABASE_ACCESS_TOKEN;
const projectRef = process.env.SUPABASE_PROJECT_REF;
const enableAnonymous = process.argv.includes("--enable-anonymous");

if (!token || !projectRef) {
  console.error("Imposta SUPABASE_ACCESS_TOKEN e SUPABASE_PROJECT_REF prima di eseguire lo script.");
  process.exit(1);
}

async function api(route, init = {}) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}${route}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${route}: HTTP ${response.status} ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}

const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
console.log(`Trovate ${files.length} migrazioni.`);

for (const file of files) {
  const query = await readFile(path.join(migrationsDir, file), "utf8");
  process.stdout.write(`- ${file} ... `);
  try {
    await api("/database/query", { method: "POST", body: JSON.stringify({ query }) });
    console.log("ok");
  } catch (error) {
    console.log("errore");
    console.error(error.message);
    process.exit(1);
  }
}

if (enableAnonymous) {
  process.stdout.write("Abilitazione accesso ospite (Anonymous sign-ins) ... ");
  try {
    await api("/config/auth", {
      method: "PATCH",
      body: JSON.stringify({ external_anonymous_users_enabled: true }),
    });
    console.log("ok");
  } catch (error) {
    console.log("non completato");
    console.warn(`Attiva manualmente: Authentication > Providers > Anonymous sign-ins. (${error.message})`);
  }
}

console.log("Migrazioni applicate.");
