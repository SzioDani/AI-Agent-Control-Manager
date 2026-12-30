# Roadmap

## Fase 1 - Fondamenta e chat diretta (completata)

- Repository GitHub con CI (tipi, test, build) e keep-alive di Supabase.
- Sessione ospite privata con cookie HttpOnly e dati isolati con RLS.
- Chat diretta con streaming, selezione del modello ed endpoint personalizzati.
- Barra dei token sempre visibile: usati, contesto residuo, costo stimato.
- Ramificazione: Crea ramo, Rigenera con varianti sfogliabili.
- Command Palette con pulsante dedicato, layout mobile-first, interfaccia scura senza emoji.
- Modalità locale senza database e provider finto per le prove.

## Fase 2 - Account, modelli e risparmio token

- Login OAuth GitHub, GitLab, Google e Facebook; collegamento dell'account ospite con migrazione dei dati.
- Pannello visuale di provider e modelli (aggiungi, modifica, attiva, rimuovi) con verifica della chiave.
- Chiavi cifrate lato server per gli utenti registrati.
- Smart Router, Eco-Mode, riepilogo progressivo della memoria, prompt caching e deduplicazione.
- Budget Guardrail con pausa automatica e conferma al superamento della soglia.

## Fase 3 - Agenti, skill e Guardian

- Agenti creabili, modificabili, duplicabili, esportabili e importabili in JSON senza chiavi.
- Quattro preset di interesse e ruoli base: Architect, Builder, Reviewer, Security Guardian, reverse engineering.
- Libreria di snippet richiamabile con "/", SKILL.md assegnabili al workspace o a un agente.
- DIARIO_OPERATIVO.md e PROJECT_MEMORY.md come memoria condivisa.

## Fase 4 - Workspace e repository

- Pannello laterale adattivo, caricamento file con drag-and-drop e anteprime per documenti, codice e media.
- Accesso diretto a GitHub e GitLab: albero dei file, lettura per intervalli di righe, patch search/replace, `@nomefile`.
- Web Reader per URL, Human-in-the-Loop con anteprima delle modifiche, checkpoint e ripristino.
- Push su branch, Pull Request e Merge Request, esportazioni.

## Fase 5 - Esecuzione remota, visione e Arena

- Runner zero-config (GitHub Actions, GitLab CI, sandbox), log in tempo reale, ciclo di auto-correzione.
- Modelli per immagini e video, trascrizione audio.
- Arena a due pannelli completi con identità Modello A/B e indirizzamento selettivo; schede su smartphone.

## Proposte di miglioramento

1. Export del dataset di addestramento (opt-in): voti in Arena, correzioni e diff accettati in formato JSONL.
2. Stima dei token e del costo prima dell'invio per prompt lunghi o con file allegati.
3. Modalità "Cosa vede il modello": ispezione del contesto inviato con i token di ogni blocco.
4. Modelli locali via WebGPU come provider gratuito e offline.
5. Dettatura vocale con l'API Web Speech per l'uso a una mano.
6. Confronto affiancato in Arena con evidenziazione delle differenze.
7. App installabile con cronologia locale e invio differito.
8. Interfaccia in italiano e inglese, tema ad alto contrasto, riduzione delle animazioni.
