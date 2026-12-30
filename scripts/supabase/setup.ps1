# Setup rapido di Supabase per AI Agent Control Manager (Windows / PowerShell)
# Uso: .\scripts\supabase\setup.ps1 -ProjectRef <riferimento> -AccessToken <token>
# Il token di accesso personale si crea su https://supabase.com/dashboard/account/tokens

param(
  [Parameter(Mandatory = $true)] [string] $ProjectRef,
  [Parameter(Mandatory = $true)] [string] $AccessToken
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
Set-Location $root

Write-Host "1. Controllo di Node.js"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js non trovato. Installalo da https://nodejs.org e riprova."
}
node --version

Write-Host "2. Applicazione delle migrazioni SQL e abilitazione dell'accesso ospite"
$env:SUPABASE_ACCESS_TOKEN = $AccessToken
$env:SUPABASE_PROJECT_REF = $ProjectRef
node scripts/supabase/apply-migrations.mjs --enable-anonymous

Write-Host "3. Creazione del file .env.local"
if (-not (Test-Path ".env.local")) {
  Copy-Item ".env.example" ".env.local"
  Write-Host "   File creato. Inserisci NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (Impostazioni progetto > API)."
} else {
  Write-Host "   .env.local esiste gia: nessuna modifica."
}

Write-Host "Setup completato."
