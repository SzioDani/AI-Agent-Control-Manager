# AI Agent Control Manager

Workspace web privato per conversare con modelli AI, orchestrare agenti e controllare i consumi in token.
Funziona interamente nel cloud: calcolo, streaming ed elaborazioni avvengono sui server dei provider,
quindi il client resta leggero e utilizzabile anche da smartphone.

## Stato del progetto

Fase 1 completata:

- Sessione ospite privata senza registrazione (cookie HttpOnly, dati isolati per utente con RLS).
- Chat diretta con streaming e selezione del modello (provider compatibili con l'API OpenAI ed endpoint personalizzati).
- Barra sempre visibile dei token usati, del contesto residuo e del costo stimato.
- Ramificazione delle conversazioni (Crea ramo, Rigenera con varianti sfogliabili).
- Command Palette raggiungibile con un tocco, layout mobile-first, interfaccia scura senza emoji con icone tattili.
- Modalità locale senza database per provare l'interfaccia prima di configurare Supabase.

La roadmap completa è in `docs/ROADMAP.md`, le decisioni tecniche in `docs/ARCHITETTURA.md` e `docs/SICUREZZA.md`.

## Requisiti

- Node.js 20 o successivo (consigliato 24)
- Un progetto Supabase gratuito (database, autenticazione ospite)
- Una chiave API di un provider di modelli (OpenAI, Groq, Z.ai, DeepSeek, OpenRouter o un endpoint compatibile)

## Avvio locale

```bash
npm install
cp .env.example .env.local     # inserisci URL e chiave anonima di Supabase
npm run dev                    # http://localhost:3000
```

Senza `.env.local` l'app parte comunque in modalità locale: la chat funziona, ma i messaggi non vengono salvati.

Per configurare Supabase dall'ambiente locale (migrazioni SQL e accesso ospite):

```bash
# Linux, macOS, Codespaces
SUPABASE_PROJECT_REF=<riferimento> SUPABASE_ACCESS_TOKEN=<token> ./scripts/supabase/setup.sh
```

```powershell
# Windows
.\scripts\supabase\setup.ps1 -ProjectRef <riferimento> -AccessToken <token>
```

Le stesse migrazioni si possono incollare a mano nell'editor SQL di Supabase, in ordine numerico,
da `supabase/migrations/`.

## Provare l'interfaccia senza chiavi API

```bash
npm run mock      # avvia un provider finto su http://localhost:3101/v1
npm run dev       # in un altro terminale
```

Nell'app scegli "Endpoint personalizzato", indirizzo `http://localhost:3101/v1`, ID modello `mock-model`
e una chiave qualsiasi.

## Script

| Comando | Descrizione |
|---|---|
| `npm run dev` | Server di sviluppo |
| `npm run build` | Build di produzione |
| `npm run start` | Server di produzione |
| `npm run typecheck` | Controllo dei tipi TypeScript |
| `npm test` | Test unitari (Vitest) |
| `npm run mock` | Provider finto per prove locali |
| `npm run supabase:apply` | Applica le migrazioni SQL tramite l'API di gestione Supabase |

## Struttura

```
src/app            pagine, Route Handler (relay), Server Action
src/components     interfaccia (ui, chat, token-bar, command-palette)
src/features/chat  logica: catalogo modelli, streaming, albero messaggi, token, store
src/lib            client Supabase lato server, sessione, utilità
supabase/migrations schema del database e policy di sicurezza
scripts/supabase   setup rapido e applicazione migrazioni
tests              test unitari e provider finto
docs               architettura, sicurezza, roadmap
```

## Privacy

- Nessuna registrazione obbligatoria; i dati di ogni sessione sono isolati a livello di database.
- In modalità ospite le chiavi API restano solo nella memoria della scheda (8 ore al massimo) e non vengono mai salvate.
- Nessuna emoji nell'interfaccia, nei messaggi di sistema o nella documentazione.
