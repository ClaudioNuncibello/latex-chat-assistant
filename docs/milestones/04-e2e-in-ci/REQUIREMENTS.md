# m04 End-to-end nella CI: requisiti

## Context

Quarta milestone dello **Skeleton** (`docs/skeleton/ROADMAP.md`, m04), in `tests/e2e/system/` e nella CI: introduce il primo test **end-to-end** (E2E) con Playwright in TypeScript sul percorso completo dello skeleton avviato con Docker Compose, e lo esegue automaticamente su ogni Pull Request. Dipende da m03, già chiusa.

Fuori scope: test dei comandi della chat (`/help`, `/clear`), verifica del secondo invio che disattiva le azioni del primo allegato, test su browser diversi da Chromium, pubblicazione delle immagini su ghcr.io (m11), conversione con LLM finto (m05) e compilazione reale (m07).

## Verified codebase facts

Letti al commit `0660ef4`, il 2026-12-22; il codice può essere cambiato da allora.

- `compose.yaml` avvia `web`, `pipeline` e `compiler`; solo `web` pubblica una porta (`127.0.0.1:8080`), `web` aspetta che `pipeline` superi l'healthcheck (`GET /api/status`) e `pipeline` aspetta `compiler`.
- `web/public/animations/loader.js` imposta `minMs: 2800` e `maxMs: 12000` e alla fine lancia `asciiloader:done` su `window`, evento atteso dalla chat per mostrare il saluto e attivare la casella di testo.
- `web/src/Attachment.tsx` mostra `documento.pdf` e le tre azioni: `apri` (`target="_blank"` verso `/api/jobs/{id}/pdf`), `scarica PDF` (`download="documento.pdf"`) e `scarica .tex` (`download="documento.tex"`).
- `compiler/fixtures/document.pdf` e `pipeline/fixtures/document.tex` sono i due file fissi restituiti nello skeleton.
- `tests/` non esiste ancora nella radice del repo. `web/vite.config.ts` esegue solo gli unit test in `web/tests/unit`.
- `.github/workflows/` contiene `lint.yml`, `test.yml` e `web.yml`, tutti senza filtro `paths` sui trigger `pull_request` e `push` su `main`.
- `AGENTS.md`, «Comandi», elenca i comandi di `pipeline`, `compiler`, `web` e Docker Compose, ma non ha ancora un comando per gli end-to-end.

## Requirements

### Test end-to-end dello skeleton

1. I test end-to-end che attraversano più componenti risiedono in `tests/e2e/system/` e sono scritti in TypeScript con `@playwright/test`. (Roadmap, Architecture, Grilling)
2. Il primo test verifica il percorso principale dello skeleton contro il sistema avviato con `docker compose` su `http://127.0.0.1:8080`, usando Chromium: (Roadmap, Grilling)
   - all'apertura della pagina, attende la fine del loader, la comparsa del saluto e l'attivazione della casella di testo;
   - invia un testo non vuoto (che non inizia con `/`) tramite il pulsante `invia`;
   - verifica che nella chat compaiano la riga dell'utente, la risposta `ecco il tuo documento:` e il riquadro dell'allegato `documento.pdf` con le tre azioni `apri`, `scarica PDF`, `scarica .tex`, senza ricaricare la pagina.
3. Il test verifica tutte e tre le azioni dell'allegato sul risultato prodotto: (Roadmap, Grilling)
   - `apri` apre una nuova scheda che riceve risposta `200` con tipo `application/pdf`;
   - `scarica PDF` scarica un file chiamato `documento.pdf` i cui byte coincidono con `compiler/fixtures/document.pdf`;
   - `scarica .tex` scarica un file chiamato `documento.tex` il cui contenuto UTF-8 coincide con `pipeline/fixtures/document.tex` (lettere accentate comprese).

### Esecuzione locale e documentazione

4. Il test end-to-end è eseguibile in locale contro il sistema avviato da `docker compose`. (Roadmap)
5. Il comando per eseguire i test end-to-end in locale è documentato in `AGENTS.md`, nella sezione `## Comandi`. (Roadmap, AGENTS.md, Grilling)

### CI su GitHub Actions

6. Un workflow dedicato in `.github/workflows/` (su `ubuntu-latest`) si attiva su ogni `pull_request` e `push` su `main`, senza filtro `paths`. (Roadmap, AGENTS.md, Grilling)
7. Il workflow avvia i container con `docker compose`, esegue i test end-to-end con Chromium in modalità headless e fallisce se i test falliscono, arrestando i container al termine dell'esecuzione. (Roadmap, Grilling)
8. Nessun test o immagine Docker di produzione (`web`, `pipeline`, `compiler`) include Playwright o i test di `tests/e2e/system/`. (AGENTS.md)

## Deviations

Nessuna.

## Open questions

Nessuna.

## Acceptance criteria

- [ ] `@playwright/test` è presente come dipendenza per i test E2E in TypeScript; `web/Dockerfile`, `pipeline/Dockerfile` e `compiler/Dockerfile` continuano a non includere test né Playwright.
- [ ] In `tests/e2e/system/` è presente il test dello skeleton che copre apertura pagina, saluto, invio testo, comparsa allegato, `apri` (`200` `application/pdf` in nuova scheda), `scarica PDF` (byte uguali a `compiler/fixtures/document.pdf`) e `scarica .tex` (testo UTF-8 uguale a `pipeline/fixtures/document.tex`).
- [ ] Con `docker compose up --build -d` avviato in locale, il comando documentato in `AGENTS.md` («Comandi») esegue il test su Chromium e passa.
- [ ] Il workflow in `.github/workflows/` parte su ogni `pull_request` (e `push` su `main`) senza filtro `paths`, avvia il sistema con Docker Compose ed esegue con successo il test end-to-end sulla PR.
- [ ] `npm run check`, `npm run test`, `npm run typecheck`, `npm run build` in `web/` e `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`, `uv run ty check` in `pipeline/` e `compiler/` continuano a passare senza regressioni.
