# Architettura

## Visione

AI Agent Control Manager è un workspace web universale: chat diretta con qualsiasi modello, agenti
specializzati attivabili con un tocco, gestione visuale di modelli, chiavi, agenti, skill e snippet,
e trasparenza totale sui token. Calcolo ed elaborazione avvengono nei cloud dei provider; il client
resta leggero e pienamente utilizzabile da smartphone.

## Stack

| Livello | Scelta | Motivazione |
|---|---|---|
| Framework | Next.js 16 (App Router) con TypeScript | Un solo progetto per interfaccia, API e server; distribuzione gratuita. |
| Autenticazione | Supabase Auth | Utenti anonimi (ospiti), OAuth e collegamento identità nello stesso posto del database. |
| Database e file | Supabase Postgres, Storage, RLS, pg_cron | Isolamento dei dati per utente e manutenzione automatica. |
| Interfaccia | Tailwind CSS 4, Lucide Icons, zustand | Leggera, accessibile, adatta al mobile. |
| Contenuti | react-markdown con remark-gfm | Output dei modelli reso in modo sicuro (nessun HTML grezzo). |
| Test | Vitest | Logica verificata prima di ogni distribuzione. |
| Hosting | Vercel (piano Hobby) | Distribuzione automatica a ogni commit; compatibile anche con Cloudflare Workers. |

## Sessione ospite e isolamento dei dati

1. Al primo accesso il server crea un utente anonimo su Supabase Auth e conserva il token in cookie
   `HttpOnly` (`SameSite=Lax`, `Secure` in produzione). Gli script del browser non lo leggono.
2. Ogni accesso ai dati passa da Server Action o Route Handler, dove il client Supabase usa il token
   del cookie: le policy RLS concedono a ciascun utente solo le proprie righe.
3. In Fase 2, quando l'ospite accede con un provider OAuth, l'identità viene collegata allo stesso
   utente: l'ID non cambia e i dati migrano senza copie.
4. Una funzione pianificata rimuove gli ospiti inattivi da 30 giorni insieme ai loro dati.

## Chiavi API in modalità ospite

- Le chiavi restano solo in memoria (zustand, senza persistenza) e scadono dopo 8 ore.
- La chiamata al modello parte dal browser e va direttamente al provider: la chiave non passa dal
  nostro server.
- Se il provider blocca la chiamata diretta (CORS), l'app passa automaticamente al relay
  `/api/llm/relay`, che inoltra la richiesta senza registrarla.
- Dalla Fase 2 gli utenti registrati potranno salvare le chiavi cifrate lato server (AES-256-GCM).

## Flusso di una risposta

```
Utente scrive
  -> Server Action: messaggio salvato (tabella messages, albero con parent_id)
  -> Client: percorso attivo dal primo messaggio fino all'ultima foglia
  -> Prompt di sistema + messaggi del percorso
  -> Streaming dal provider (diretto o relay), frammenti riuniti ogni 48 ms
  -> Al termine: risposta salvata con i token riportati dal provider (o stimati)
  -> Barra dei token aggiornata: usati, contesto residuo, costo stimato
```

## Ramificazione

I messaggi formano un albero. Il percorso attivo è la catena dalla radice alla foglia selezionata.

- "Rigenera" crea un fratello della risposta: le varianti si sfogliano con le frecce.
- "Crea ramo" genera una nuova conversazione che copia i messaggi fino a quello scelto e conserva
  il riferimento all'origine (`forked_from_id`).

## Schema del database

| Tabella | Contenuto | Policy |
|---|---|---|
| `profiles` | Impostazioni dell'utente | Solo il proprietario |
| `conversations` | Conversazioni, modello predefinito, origine del ramo | Solo il proprietario |
| `messages` | Messaggi ad albero, utilizzo token | Solo il proprietario; vincolo che lega ogni messaggio a una conversazione dello stesso utente |

## Motore dei token (Fase 1)

- Token esatti quando il provider li riporta (`stream_options.include_usage`), altrimenti stima locale
  di circa 4 caratteri per token, segnalata come "stima".
- Contesto utilizzato: token del prompt dell'ultimo turno; contesto residuo rispetto alla finestra del
  modello attivo.
- Costo stimato dai prezzi indicativi del catalogo; "n/d" quando il prezzo non è noto.

Dalla Fase 2 il motore diventa un modulo isomorfo (browser per gli ospiti, server per i registrati) con
Smart Router, Eco-Mode, riepilogo progressivo della memoria, caching e Budget Guardrail.

## Comunicazione con i runner remoti (Fase 5)

Il server avvia GitHub Actions o GitLab CI tramite le rispettive API, segue i log in tempo reale e
recupera gli artefatti. Il ciclo "applica, verifica, corregge" rispetta il limite di tentativi, il
budget e l'approvazione umana (Human-in-the-Loop).

## Sviluppo nel cloud

1. I file di ogni fase arrivano in un archivio `fase-N.zip` con i percorsi del repository.
2. Le modifiche si caricano dal browser di GitHub; il workflow CI verifica tipi, test e build.
3. Codespaces sincronizza con `git pull` ed esegue l'app in anteprima.
4. Vercel ridistribuisce a ogni commit; Supabase riceve le migrazioni SQL.
