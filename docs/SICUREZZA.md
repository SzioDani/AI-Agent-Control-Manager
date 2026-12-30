# Sicurezza

## Principi

- Nessun dato, chat, file o chiave è pubblico o accessibile ad altre sessioni.
- Il minimo privilegio su ogni livello: cookie, database, provider, repository.
- Le chiavi API non compaiono mai nei log, nei file di progetto o nel database in chiaro.

## Sessione

| Misura | Implementazione |
|---|---|
| Token di sessione | Cookie `HttpOnly`, `SameSite=Lax`, `Secure` in produzione, validità di un anno con rinnovo automatico |
| Lettura del token | Solo lato server (Server Action e Route Handler); il browser non lo vede |
| Ospiti inattivi | Eliminazione automatica dopo 30 giorni (funzione `acm_purge_stale_guests`, pianificata con pg_cron) |

## Database

- Row-Level Security attivo e forzato su ogni tabella: `auth.uid() = user_id`.
- Chiave esterna composita `messages (conversation_id, user_id) -> conversations (id, user_id)`: un
  messaggio può esistere solo in una conversazione dello stesso utente.
- La funzione di pulizia è `SECURITY DEFINER`, richiamabile solo dal pianificatore.

## Chiavi API

- Ospiti: solo memoria volatile, scadenza 8 ore, nessuna persistenza nel browser o nel database.
- Chiamata diretta dal browser al provider; il relay riceve la chiave solo per la singola richiesta
  e non la registra.
- Registrati (Fase 2): AES-256-GCM lato server, decifrazione solo in memoria al momento della chiamata.

## Relay (`/api/llm/relay`)

- Richiede una sessione valida; limite di 40 richieste al minuto per utente.
- Accetta solo endpoint `https:` e rifiuta indirizzi privati, locali o non risolvibili (protezione SSRF).
- Gli errori del provider vengono restituiti senza dettagli interni.

## Interfaccia

- L'output dei modelli è reso con react-markdown senza interpretare HTML: i tag nella risposta
  appaiono come testo. I link si aprono in una nuova scheda con `rel="noopener noreferrer nofollow"`.
- Intestazioni HTTP: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`.
- Indicizzazione dei motori di ricerca disattivata (`robots: noindex`).

## Previste nelle prossime fasi

- Content Security Policy con nonce (Fase 2).
- Scansione dei segreti e dei comandi prima di ogni azione degli agenti (Security Guardian, Fase 3).
- Token dei repository cifrati e permessi per repository (GitHub App, Fase 4).
