#!/usr/bin/env bash
# Setup rapido di Supabase per AI Agent Control Manager (Linux / macOS / Codespaces)
# Uso: SUPABASE_PROJECT_REF=<riferimento> SUPABASE_ACCESS_TOKEN=<token> ./scripts/supabase/setup.sh
# Il token di accesso personale si crea su https://supabase.com/dashboard/account/tokens

set -euo pipefail

if [ -z "${SUPABASE_PROJECT_REF:-}" ] || [ -z "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  echo "Imposta SUPABASE_PROJECT_REF e SUPABASE_ACCESS_TOKEN prima di eseguire lo script." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js non trovato. Installalo da https://nodejs.org e riprova." >&2
  exit 1
fi

cd "$(dirname "$0")/../.."

echo "1. Controllo di Node.js"
node --version

echo "2. Applicazione delle migrazioni SQL e abilitazione dell'accesso ospite"
node scripts/supabase/apply-migrations.mjs --enable-anonymous

echo "3. Creazione del file .env.local"
if [ ! -f .env.local ]; then
  cp .env.example .env.local
  echo "   File creato. Inserisci NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (Impostazioni progetto > API)."
else
  echo "   .env.local esiste gia: nessuna modifica."
fi

echo "Setup completato."
