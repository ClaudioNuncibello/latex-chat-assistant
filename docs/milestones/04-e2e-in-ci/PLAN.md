# m04 End-to-end nella CI: piano di implementazione

## Summary

Questo piano realizza la milestone m04 (`End-to-end nella CI`): crea un progetto npm autonomo in `tests/e2e/` con `@playwright/test`, implementa il primo test end-to-end dello skeleton in `tests/e2e/system/skeleton.spec.ts` contro il sistema avviato con `docker compose`, documenta il comando locale in `AGENTS.md` e aggiunge il workflow `.github/workflows/e2e.yml` su GitHub Actions.

## Conventions and overrides

### Conventions

- **Commit di riferimento:** `aca4e5f` (albero di lavoro pulito, 2026-12-22).
- **Lingua:** prosa dei documenti e `AGENTS.md` in italiano; codice, commenti, identificatori, nomi di file, nomi dei workflow e messaggi di commit in inglese.
- **Progetto npm autonomo:** `tests/e2e/` ha i propri `package.json`, `package-lock.json`, `tsconfig.json` e `playwright.config.ts`, separati da `web/`. `web/package.json` e i `Dockerfile` di `web`, `pipeline` e `compiler` non vanno toccati e non devono includere Playwright né i test E2E.
- **Browser ed esecuzione:** solo Chromium (`Desktop Chrome`), headless in CI, su `http://127.0.0.1:8080` (sovrascrivibile via `E2E_BASE_URL`).
- **TypeScript:** controllo dei tipi con `tsc --noEmit` (`strict: true`) in `tests/e2e/`.
- **CI:** `.github/workflows/e2e.yml` gira su `ubuntu-latest` per ogni `pull_request` e `push` su `main`, senza filtro `paths` (un controllo obbligatorio saltato resta in attesa e blocca il merge).

### Overrides

Nessuno.

## Steps

### Step 1: Inizializzare il progetto npm e Playwright in `tests/e2e/`

- **What:** Creare la configurazione npm, TypeScript e Playwright in `tests/e2e/` e generare `package-lock.json`.
- **Where:** `tests/e2e/package.json`, `tests/e2e/package-lock.json`, `tests/e2e/tsconfig.json`, `tests/e2e/playwright.config.ts`.
- **How:**
  - Creare `tests/e2e/package.json` (`"private": true`, `"type": "module"`) con gli script `"test": "playwright test"` e `"typecheck": "tsc --noEmit"`, e le `devDependencies` `@playwright/test`, `@types/node` e `typescript`.
  - Eseguire `npm install` dentro `tests/e2e/` per generare `tests/e2e/package-lock.json` (`.gitignore` esclude già `node_modules/`).
  - Creare `tests/e2e/tsconfig.json` con `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "bundler"`, `"strict": true`, `"noEmit": true`, `"types": ["node"]` e `"include": ["playwright.config.ts", "system/**/*.ts"]`.
  - Creare `tests/e2e/playwright.config.ts` con `defineConfig` da `@playwright/test`: `testDir: "./system"`, `timeout: 30_000` (il loader di `web/public/animations/loader.js` impiega tra `minMs: 2800` e `maxMs: 12000`), `retries: process.env.CI ? 1 : 0`, `use: { baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080", acceptDownloads: true, trace: "on-first-retry" }`, e un solo progetto `"chromium"` con `devices["Desktop Chrome"]`.
  - Verificare che `npm run typecheck` passi in `tests/e2e/`.
- **Depends on:** nessuno.

### Step 2: Scrivere il test end-to-end dello skeleton

- **What:** Implementare il primo test end-to-end in `tests/e2e/system/skeleton.spec.ts` e verificarlo in locale contro `docker compose`.
- **Where:** `tests/e2e/system/skeleton.spec.ts`.
- **How:**
  - Leggere le due fixture dal repo (`../../compiler/fixtures/document.pdf` come `Buffer` e `../../pipeline/fixtures/document.tex` come stringa UTF-8 tramite `readFileSync` e `resolve` su `import.meta.dirname`).
  - Nel test:
    1. Aprire `"/"`.
    2. Attendere che la casella di testo (`page.getByRole("textbox", { name: "Scrivi un messaggio" })`, definita in `web/src/PromptBar.tsx:76`) diventi abilitata (`toBeEnabled({ timeout: 15_000 })`, dopo `asciiloader:done` di `web/public/animations/loader.js:49`) e che nel log (`page.getByRole("log")`, `web/src/ChatLog.tsx:19`) compaia il saluto.
    3. Scrivere un testo non vuoto che non inizia con `/` (es. `"ciao"`) e cliccare il pulsante `invia` (`page.getByRole("button", { name: "invia" })`, `web/src/PromptBar.tsx:99`).
    4. Verificare che nel log compaiano `ciao`, `ecco il tuo documento:`, `documento.pdf` e le tre azioni `apri`, `scarica PDF`, `scarica .tex` (`web/src/Attachment.tsx:10-20`), senza ricaricare la pagina.
    5. Cliccare `apri` catturando `page.waitForEvent("popup")` (`target="_blank"`), verificare tramite `page.request.get(popup.url())` che la risposta sia `200` con header `content-type` contenente `application/pdf`, e chiudere il popup.
    6. Cliccare `scarica PDF` catturando `page.waitForEvent("download")`, verificare `suggestedFilename() === "documento.pdf"` e confrontare i byte scaricati con `compiler/fixtures/document.pdf`.
    7. Cliccare `scarica .tex` catturando `page.waitForEvent("download")`, verificare `suggestedFilename() === "documento.tex"` e confrontare il testo UTF-8 scaricato con `pipeline/fixtures/document.tex` (lettere accentate comprese).
  - Verificare `npm run typecheck` in `tests/e2e/` e lanciare il test contro `docker compose up --build -d --wait` (poi `docker compose down`).
- **Depends on:** Step 1.

### Step 3: Documentare il comando locale in `AGENTS.md`

- **What:** Aggiungere i comandi per eseguire gli end-to-end in locale nella sezione `## Comandi` di `AGENTS.md`.
- **Where:** `AGENTS.md`.
- **How:**
  - Sotto `## Comandi`, aggiungere il blocco per gli end-to-end da `tests/e2e/` (Node 24): `npm ci`, `npx playwright install chromium` (solo la prima volta) e `npm test` (con `docker compose up --build -d` attivo).
- **Depends on:** Step 2.

### Step 4: Aggiungere il workflow GitHub Actions per gli end-to-end

- **What:** Creare `.github/workflows/e2e.yml` per avviare il sistema con Docker Compose ed eseguire il test Playwright su ogni PR.
- **Where:** `.github/workflows/e2e.yml`.
- **How:**
  - Seguire la struttura di `.github/workflows/web.yml:1-28`: `name: End-to-end`, trigger `pull_request` e `push` su `main` **senza filtro `paths`**, `permissions: contents: read`.
  - Job `e2e` su `ubuntu-latest` (`timeout-minutes: 15`) con i passi:
    1. `actions/checkout@v7`
    2. `actions/setup-node@v7` (`node-version: 24`, `cache: npm`, `cache-dependency-path: tests/e2e/package-lock.json`)
    3. `npm ci` in `tests/e2e`
    4. `npm run typecheck` in `tests/e2e`
    5. `npx playwright install --with-deps chromium` in `tests/e2e`
    6. `docker compose up --build -d --wait` nella radice del repo (attende gli healthcheck di `compiler`, `pipeline` e `web` definiti in `compose.yaml`)
    7. `npm test` in `tests/e2e`
    8. `if: failure()`: `docker compose logs` per facilitare la diagnosi in CI
    9. `if: always()`: `docker compose down --volumes` per pulire i container.
- **Depends on:** Step 1, Step 2.

## Acceptance criteria

- [x] **AC-1** → Step 1: `@playwright/test` è presente come dipendenza per i test E2E in TypeScript in `tests/e2e/package.json`; `web/Dockerfile`, `pipeline/Dockerfile` e `compiler/Dockerfile` continuano a non includere test né Playwright.
- [x] **AC-2** → Step 2: In `tests/e2e/system/skeleton.spec.ts` è presente il test dello skeleton che copre apertura pagina, saluto, invio testo, comparsa allegato, `apri` (`200` `application/pdf` in nuova scheda), `scarica PDF` (byte uguali a `compiler/fixtures/document.pdf`) e `scarica .tex` (testo UTF-8 uguale a `pipeline/fixtures/document.tex`).
- [x] **AC-3** → Steps 2, 3: Con `docker compose up --build -d` avviato in locale, il comando documentato in `AGENTS.md` («Comandi») esegue il test su Chromium e passa.
- [ ] **AC-4** → Step 4 `(manual — leave unticked, report as pending)`: Il workflow `.github/workflows/e2e.yml` parte su ogni `pull_request` (e `push` su `main`) senza filtro `paths`, avvia il sistema con Docker Compose ed esegue con successo il test end-to-end sulla PR.
- [x] **AC-5** → Steps 1, 2, 3, 4: `npm run check`, `npm run test`, `npm run typecheck`, `npm run build` in `web/` e `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`, `uv run ty check` in `pipeline/` e `compiler/` continuano a passare senza regressioni.

## Decisions log

When a settled decision deviates from or extends this plan, append one line — the decision and its why — to `DECISIONS.md` beside this plan, the moment it's settled.

## Tasks

### Group 1 — Suite E2E dello skeleton e workflow CI

- *Depends on* nothing
- *Try it* avviare `docker compose up --build -d --wait`, eseguire `npm test` dentro `tests/e2e/` e infine `docker compose down`

- [x] **1.1 Initialize standalone Playwright project** — Step 1
  - *Done when* `npm run typecheck` passa in `tests/e2e/` e `web/Dockerfile`, `pipeline/Dockerfile`, `compiler/Dockerfile` restano invariati.
  - *Satisfies* AC-1
  - *Commit* `chore(e2e): initialize playwright project in tests/e2e`

- [x] **1.2 Add skeleton E2E test and document local command** — Steps 2–3
  - *Done when* `npm run typecheck` e `npm test` passano in `tests/e2e/` contro `docker compose up --build -d --wait`, e `AGENTS.md` documenta il comando sotto `## Comandi`.
  - *Satisfies* AC-2, AC-3
  - *Commit* `test(e2e): add skeleton system test and document command`

- [x] **1.3 Add GitHub Actions E2E workflow** — Step 4
  - *Done when* `.github/workflows/e2e.yml` è pronto e i controlli esistenti in `web/`, `pipeline/` e `compiler/` passano (`npm run check`, `npm run test`, `npm run typecheck`, `npm run build`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`, `uv run ty check`).
  - *Satisfies* AC-4, AC-5
  - *Commit* `ci(e2e): run skeleton e2e tests on pull requests`
