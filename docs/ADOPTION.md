# Mappa dell'adozione

Questo file porta i documenti esistenti del progetto nei documenti del workflow. Si cancella alla
chiusura dell'adozione.

I vecchi documenti stanno in `docs-legacy/`, in sola lettura. Comprendono le modifiche che non
erano ancora in un commit quando l'adozione è partita (piani e ticket di `pipeline` e `compiler`,
ticket web 4.13 e 4.14, aggiornamenti a `web.md`, `web-piano.md` e a 12 ticket web).

Sigle delle destinazioni: **IDEA** = `docs/ideation/IDEA.md`, **ARCH** =
`docs/skeleton/ARCHITECTURE.md`, **ROAD** = `docs/skeleton/ROADMAP.md`, **GLOS** = `GLOSSARY.md`,
**ADR-n** = `docs/adr/000n-...md`, **AGENTS** = `AGENTS.md`. «Dn» rimanda a una domanda qui sotto.

## Fonti

### `README.md` (fuori da `docs-legacy/`: si decide al Close)

- Titolo e prima frase («Scrivere un documento LaTeX senza conoscere LaTeX») → IDEA (problema).
- «L'idea di fondo» → IDEA (visione), ARCH (flusso).
- «Il progetto è in sviluppo» → scartato: lo stato lo dice ROAD.
- «Documentazione» → AGENTS (mappa dei documenti). Il link ad `architettura-generale.md` resta
  rotto fino al Close.

### `AGENTS.md` (vecchio, nella radice: si riscrive come ultima voce)

- Introduzione → AGENTS, ARCH.
- «Documenti» → AGENTS, rifatta sui documenti del workflow.
- Struttura delle cartelle (componente con codice, configurazione e test; in radice `scripts/`,
  `tests/`, `docs/`) → ARCH; `scripts/` e `tests/`: D6.
- «Lingua» → AGENTS (D7).
- «Spiegare il lavoro» → AGENTS.
- «Il percorso di un task» → AGENTS, adattato al workflow (D2, D3, D4). La regola «una dipendenza
  nuova si chiede all'utente prima di aggiungerla» → AGENTS.
- «Nomi»: forma di commit e titoli PR (Conventional Commits) → AGENTS; forma dei branch → D2.
- `main` protetto, PR approvata e controlli verdi → AGENTS (D2).
- Descrizione della PR → AGENTS.

### `CONTEXT.md` (fuori da `docs-legacy/`: si decide al Close)

- Tutte le voci (Componente, Blocco, Job, Backend, LLM finto, test mode) → GLOS. Dalle altre fonti
  si aggiungono: modalità *pass*, skeleton, esito del job (riuscito, riuscito con avvisi, fallito),
  avviso nel documento.

### `.github/pull_request_template.md` (si decide al Close)

- Le tre sezioni → AGENTS (cosa contiene una PR). L'esempio di percorso di un ticket va aggiornato
  al Close (D4).

### `docs-legacy/architettura-generale.md`

- Introduzione e «bozza del 2026-11-24, da far approvare al professore» → D1.
- Legenda [deciso] / [proposta] / [aperto] → scartata: la sostituisce la collocazione (deciso in
  ARCH o ADR; proposta e aperto come domande in ROAD), secondo D1.
- §1 Cosa realizziamo → IDEA (visione, cosa la rende diversa). Le funzioni della pagina (chat,
  controlli del modello, documento) → ROAD, sotto le milestone che le realizzano. «Uso locale, un
  utente alla volta, senza login» → ARCH (vincolo) e IDEA (fuori scope: login, più utenti).
- §2 Vincoli del corso → AGENTS (regole: Conventional Commits, PR revisionata, CI con linter, tipi,
  formatter e test, coverage 90%, lingua). Voci «da fare» (E2E con Playwright nella CI, workflow
  ghcr.io) → ROAD. Riferimento `UNICT-Quality-Development/qd-starter-pack` → IDEA (strumenti) e
  AGENTS.
- §3 Componenti → ARCH (diagramma, responsabilità, reti Docker). «`llm` è un modulo della pipeline,
  `ollama` un container di terzi» → ARCH e GLOS.
- §4 Flusso di una richiesta → ARCH (come parlano le componenti). Esiti del job → ROAD
  (comportamento, D1).
- §5.1 Pagina e pipeline → ARCH (HTTP, SSE, un job alla volta, elenco delle richieste). `409` con
  modello occupato e «rigenera = nuovo job con lo stesso testo» → ROAD.
- §5.2 Pipeline e compilatore → ADR-0001 e ARCH.
- §6.1 Decisioni sull'LLM → ARCH (client dentro la pipeline dietro `LlmClient`, container `ollama`,
  SDK `openai` approvato) e ADR-0002 (solo il corpo, blocco per blocco, in JSON con schema;
  preambolo fisso). «Blocco non valido = avviso, niente repair loop» → ROAD.
- §6.2 Esperimenti → IDEA (ipotesi e strumenti: repo di prova privata, `qwen2.5:3b`, prompt `v1` e
  `v2`, protocollo nativo di Ollama).
- §6.3 LLM finto e test mode → ARCH (come si accende, a cosa serve) e ROAD (log `FAKE LLM ACTIVE`,
  `test_mode` in `/api/status`, badge «test mode»).
- §6.4 Domande L1–L9 → IDEA (ipotesi da verificare: L1, L2, L4, L6, L7) e ROAD (domande sotto la
  milestone dell'LLM: L3, L5, L8, L9).
- §7 Pipeline → ARCH (moduli, contratto con l'LLM, prompt versionati, template fisso). Regole di
  segmentazione, ordine dei controlli, testo dell'avviso, cosa ferma il job → ROAD (milestone della
  conversione). «Si porta dalla repo di prova un pezzo alla volta» → ROAD e IDEA (strumenti).
- §8 Compilatore e sicurezza → ARCH (rischi e difese) e ROAD (milestone del compilatore: obiettivi
  di isolamento e test che li dimostrano).
- §9 Pagina web → ARCH (React e TypeScript, nginx, inoltro di `/api/*`) e ROAD (comportamenti).
- §10 Qualità e test → AGENTS (regole) e ROAD (E2E, immagini su ghcr.io). Vitest e il criterio del
  corso → D9.
- §11 A3–A6 → ROAD, sotto le milestone che le chiudono. A4 e A6 sono chiuse per lo skeleton da
  `pipeline.md` (solo l'ultimo risultato; forma dell'API dello skeleton) → ARCH per quella parte.
- §12 Passi successivi → ROAD (D5); passo 1 → D1.

### `docs-legacy/web.md`

- Introduzione → scartata (solo un rimando).
- Stack → ARCH e AGENTS.
- Container → ARCH (Dockerfile in due fasi, porta pubblicata solo su `127.0.0.1` perché non c'è
  login) e AGENTS (comandi).
- File → ARCH, a livello di cartelle; l'elenco dei singoli file è scartato perché si legge dal
  codice.
- Dipendenze, Comandi → AGENTS.
- Animazioni → ARCH (codice decorativo separato dal codice React, in `web/public/animations/`) e
  AGENTS (niente unit test, coverage e tipi lì; prova a mano nel browser con la lista di controlli;
  colori ripetuti in `theme.js`, `App.css` e `mascot.html`; JavaScript solo nei file `.js`).
- Stato → ARCH (cosa c'è oggi, verificato sul codice) e ROAD (nello skeleton il PDF arriva come
  allegato in chat; finestra di anteprima rimandata).
- Aperto → D9.

### `docs-legacy/web-piano.md`

- Introduzione e regole della lista → scartate: le sostituisce il `PLAN.md` di ogni milestone (D4).
- Sezione «Skeleton» (ordine tra componenti) → ROAD, milestone da `m01` a `m04`.
- Fasi 1–4: voci fatte → ARCH (stato attuale); voci da fare → ROAD (D5).
- «Da chiarire» → D1, D9.

### `docs-legacy/pipeline.md`

- Introduzione e «per adesso è uno skeleton» → ROAD `m01` e `m03`.
- Modalità *pass* → ROAD `m03` (comportamento) e GLOS.
- Stack (FastAPI, Uvicorn, httpx) e struttura prevista dei file → ARCH.
- API verso `web` → ARCH (richieste e risposte) e ROAD `m03` (un solo evento `succeeded`, `404` per
  un job precedente, si conserva solo l'ultimo risultato).
- API verso `compiler` e variabile `COMPILER_URL` → ARCH.
- «Fuori dallo skeleton» → ROAD, milestone successive.
- «Comandi» → scartato: non ancora scritti.
- «Aperto» (lista dei PDF della sessione) → scartato (D8).

### `docs-legacy/pipeline-piano.md`

- Fase 1 → ROAD (ticket 1.1 in `m01`, 1.2 in `m03`). Fasi successive (LLM finto e `LlmClient`, passaggio della
  logica dalla repo di prova) → ROAD. Regole della lista → scartate (D4).

### `docs-legacy/compiler.md`

- Introduzione e «restituisce sempre il PDF fisso» → ROAD `m01`.
- Stack, struttura prevista dei file, `POST /compile`, `422` riservato → ARCH.
- «Il PDF fisso» (compilato su Overleaf dal `.tex` della pipeline; se cambia uno si rigenera
  l'altro) → ROAD `m01` e poi AGENTS quando i file esistono.
- «Fuori dallo skeleton» → ROAD (milestone del compilatore); rete senza internet già nel compose →
  ROAD `m01`.
- «Comandi» → scartato: non ancora scritti.

### `docs-legacy/compiler-piano.md`

- Fase 1 → ROAD `m01`; fasi successive (TeX Live, compilazione vera, isolamento) → ROAD. Regole
  della lista → scartate (D4).

### `docs-legacy/python.md`

- Dipendenze con uv (workspace, un solo `uv.lock`, gruppo `dev` nella radice, `uv sync --package`
  nelle immagini) → AGENTS e ARCH (workspace uv).
- Comandi → AGENTS.
- «Per ora nessun codice Python» → verificato vero (`members = []`); ARCH.

### `docs-legacy/testing.md`

- Cosa si testa, eccezione delle animazioni → AGENTS.
- Dove stanno i test → ARCH (cartelle) e AGENTS (regole: `test_<file>`, `testpaths`, immagini
  senza test). `tests/unit/scripts/` → D6.
- Controlli prima di pubblicare, comandi Python e `web` → AGENTS.
- Sulla PR (tre workflow, cosa eseguono) → AGENTS e ARCH.
- End-to-end lanciati a mano, esito nella PR → AGENTS (vale fino a `m04`, che li porta nella CI).

### `docs-legacy/new-component.md`

- Sequenza specifica → piano → ticket → scartata: la sostituiscono Refine e Plan (D4).
- Passo 3 (cartella, dipendenze, primo file con test, `Dockerfile`, `.dockerignore`, `members`,
  `testpaths`) e passo 4 (workflow nuovo senza filtro `paths`; l'admin rende obbligatorio il
  controllo) → AGENTS, come lista per una componente nuova.
- Passo 5 (comandi documentati) → AGENTS.

### `docs-legacy/agents/issue-tracker.md`

- Tutto → scartato: ticket e liste di check sono sostituiti dal workflow (D4).

### `docs-legacy/tickets/web/` fatti: 1.1, 1.4, 2.1, 2.2, 2.6, 2.7, 2.8

- Cosa è stato fatto → ARCH (stato attuale, verificato sul codice).
- Note che valgono ancora (controllo obbligatorio senza filtro per cartella; dipendenza approvata
  prima di aggiungerla) → AGENTS.
- Storia della PR («erano tre task», «la stessa PR ha portato...») → scartata.

### `docs-legacy/tickets/web/` da fare, `tickets/pipeline/`, `tickets/compiler/`

- Cosa fare, «Finito quando», «Bloccato da», note → ROAD, sotto la milestone di D5. I criteri
  «Finito quando» diventano materiale per il Refine della milestone.
- `compiler` 1.1, testo del `.tex` fisso → ROAD `m01`.
- `pipeline` 1.1, «avvisare chi lavora alla logica della pipeline» → ROAD `m01` (nota).

### `docs-legacy/scheletro_chat.html` (non è Markdown)

- Mockup della pagina: lo citano i ticket web e i commenti nel codice di `web/`. ROAD lo cita
  come riferimento per le milestone della pagina; il file si decide al Close.

## Verificato sul codice

- `web`: React, Vite, Vitest con soglie al 90%, Biome, nginx non privilegiato sulla porta 8080,
  Dockerfile in due fasi, nessun inoltro di `/api/*` in `nginx.conf`. Barra con casella e quattro
  pulsanti senza effetto, storico vuoto, mascotte in `iframe`, loader caricato da `index.html`,
  layout a colonna sotto gli 800 px. Corrisponde a `web.md`, sezione «Stato».
- CI: `lint.yml`, `test.yml` (salta pytest finché non ci sono file `.py`), `web.yml`, tutti senza
  filtro `paths`. Corrisponde a `testing.md`.
- Python: `pyproject.toml` con workspace vuoto, `fail_under = 90`, `testpaths = ["tests/unit"]`.
  Nessun file `.py` nel repo. Vedi D6.
- `pipeline/` e `compiler/` non esistono ancora; `compose.yaml` neanche.

## Domande

Ogni domanda ha la risposta raccomandata; la risposta dell'utente si scrive sotto.

**D1. L'architettura è stata approvata dal professore?** `architettura-generale.md` si dice bozza
del 2026-11-24 da far approvare; `web-piano.md` lo ripete tra le cose da chiarire.
Raccomandata: non ancora. Le scelte [deciso] vanno in ARCH e negli ADR come decise; le [proposta]
vanno in ROAD come domande da confermare sotto la prima milestone che le usa; l'approvazione del
professore è una voce aperta in ROAD.
Risposta: sì, approvata. Anche le scelte [proposta] sono decise e vanno in ARCH (o negli ADR se ne
superano i criteri); nessuna voce aperta per l'approvazione. Restano aperte solo le domande
marcate [aperto] e quelle delle tabelle L1–L9 e A3–A6.

**D2. Quale modello di branch e PR?** Oggi: un branch `<tipo>/<componente>-...` e una PR per task
verso `main`, approvata dal collega e unita in squash. Il workflow: branch di milestone `mNN-slug`
da `main`, ogni task entra nel branch di milestone come un solo commit (squash), la milestone entra
in `main` con un merge che conserva la storia (`--no-ff`). Il corso chiede che ogni modifica a
`main` passi da una PR revisionata.
Raccomandata: il modello del workflow, con la milestone che entra in `main` tramite PR approvata
dal collega e unita con «merge commit» (non squash). I commit restano in Conventional Commits.
L'admin deve permettere i merge commit nella protezione di `main`.
Risposta: il modello del workflow, con una PR anche per ogni task. Il task entra nel branch di
milestone con una sua PR, revisionata dal collega e unita in squash; la milestone entra in `main`
con una PR approvata dal collega e unita con «merge commit». Commit in Conventional Commits.

**D3. Il collega (Andrea-P18, revisore in `CODEOWNERS`) segue anche lui il workflow?** Lavora nella
stessa repo, e un ticket dice che qualcuno lavora alla logica della pipeline.
Raccomandata: `AGENTS.md` descrive un solo modo di lavorare, valido per chiunque lavori nella repo;
va concordato con lui prima del merge dell'adozione.
Risposta: come raccomandato. `AGENTS.md` descrive un solo modo di lavorare per tutta la repo;
l'utente lo concorda con il collega prima del merge dell'adozione su `main`.

**D4. Che fine fanno ticket e liste di check?** Il workflow non ha ticket: ogni milestone passa da
`REQUIREMENTS.md` (Refine) e `PLAN.md` con la lista dei task (Plan).
Raccomandata: i ticket da fare alimentano le milestone di ROAD (comportamenti e domande, per il
Refine); quelli fatti alimentano ARCH; `issue-tracker.md`, i tre `*-piano.md` e la sequenza di
`new-component.md` sono sostituiti. I file si decidono al Close; il template della PR si aggiorna al
Close.
Risposta: come raccomandato. Ticket e liste di check sono sostituiti dal workflow.

**D5. Quali milestone, in che ordine?** Le fonti danno l'ordine solo per lo skeleton; per il resto
c'è la lista di §12 dell'architettura e le fasi dei piani.
Raccomandata:
- `m01` Skeleton end-to-end (lavoro in corso): `pipeline` 1.1 e 1.2, `compiler` 1.1, web 4.1, 4.2,
  2.3, 4.5, 4.6, 4.13 (con 4.9 e il download di 4.10), 3.1, 3.2. Sono più di 5 task: il Refine
  proporrà di dividerla.
- `m02` LLM finto e test mode: `LlmClient`, LLM finto, `test_mode` e badge.
- `m03` Conversione vera: prova di `ollama` in container (L1–L3, L7), poi passaggio della logica
  dalla repo di prova (segmentazione, controlli, assemblaggio, client verso Ollama e OpenAI).
- `m04` Compilatore vero e isolato: TeX Live, motore (A3), isolamento e test di §8.
- `m05` Controllo del job dalla pagina: 2.9, 4.3, 4.4, 4.7, 4.11, 4.12, 4.14.
- `m06` Documento nella pagina: 2.4, 2.5, 2.10, 4.8, vista del sorgente di 4.10.
- `m07` Immagini su ghcr.io: 3.3 esteso a tutte le componenti (A5).
Risposta: divise già ora, perché ognuna consegni un comportamento a sé e stia sotto i ~5 task (stima
dai ticket; il Refine la verifica comunque):
- `m01` Container collegati (in corso): `pipeline` 1.1, `compiler` 1.1, web 4.1 compose, 4.2
  inoltro di `/api/*`.
- `m02` Chat nella pagina: 2.3 messaggi, 2.5 comandi `/help`, `/clear` e frecce.
- `m03` Dal testo al PDF allegato (modalità *pass*): `pipeline` 1.2, 4.5 invio, 4.6 evento di fine,
  4.13 allegato (con 4.9 e il download di 4.10).
- `m04` End-to-end nella CI: 3.1, 3.2.
- `m05` Conversione con LLM finto: segmentazione, `LlmClient` e LLM finto, controlli,
  assemblaggio, test mode visibile (log, `test_mode`, badge). Viene prima del modello vero perché
  l'LLM finto passa per segmentazione e controlli veri.
- `m06` Modello vero: prova di `ollama` in container (L1–L3, L7), client verso Ollama e OpenAI,
  `ollama` nel compose, 4.4 selettore del backend.
- `m07` Compilatore vero e isolato: TeX Live, motore (A3), isolamento di §8 e i suoi test.
- `m08` Stato del job: 4.3 occupato e `409`, 4.14 stati intermedi, 4.7 esiti.
- `m09` Annulla e rigenera: 2.9, 4.11, 4.12.
- `m10` Documento nella pagina: 2.10 e 4.8 finestra di anteprima, vista del sorgente di 4.10,
  2.4 blocco codice con copia.
- `m11` Immagini su ghcr.io: 3.3 per le tre componenti (A5).

**D6. Le cartelle `scripts/` e `tests/` della radice esistono ancora?** `AGENTS.md` e `testing.md`
le citano (`tests/unit/scripts/` per i test degli script). In git non ci sono più: lo script
`sync_agent_skills.py` e il suo test sono stati rimossi nella PR #14; restano solo cache locali.
`testpaths = ["tests/unit"]` in `pyproject.toml` punta quindi a una cartella che non c'è.
Raccomandata: ARCH e AGENTS non citano `scripts/`. La regola «`tests/e2e/system/` per i percorsi
tra più componenti» resta come domanda di `m04` (dove va l'E2E dello skeleton, già sollevata dal
ticket 3.1). Correggere `testpaths` è lavoro di `m01` (il ticket `pipeline` 1.1 lo tocca già).
Risposta: tenere la convenzione. ARCH e AGENTS descrivono `scripts/` (strumenti del repo) e
`tests/` in radice (`tests/unit/scripts/` per i test degli script, `tests/e2e/system/` per i
percorsi tra più componenti) come posti previsti, oggi vuoti.

**D7. In che lingua resta `AGENTS.md`?** Oggi è in italiano, come README e documentazione (scelta
del team, §2 dell'architettura); identificatori, commenti, branch e commit sono in inglese.
Raccomandata: resta in italiano.
Risposta: resta in italiano.

**D8. La lista dei PDF della sessione resta una domanda aperta?** `pipeline.md` la mette tra le
cose da valutare dopo lo skeleton. Il 2026-12-04 è stata respinta la proposta di chat salvate con i
loro PDF (PR #11).
Raccomandata: resta come domanda aperta in ROAD, sotto `m10`, limitata alla sessione (niente
conservazione tra una visita e l'altra).
Risposta: scartata. Non entra in ROAD: la pipeline conserva solo l'ultimo risultato.

**D9. Vitest per `web` soddisfa il criterio del corso «unit test con pytest»?** È aperto in
`architettura-generale.md` §10, `web.md` e `web-piano.md`.
Raccomandata: non ancora chiarito; resta domanda aperta in ROAD, da chiudere con il professore
insieme a D1.
Risposta: chiuso, Vitest va bene. ARCH e AGENTS riportano Vitest per `web` come conforme al
criterio del corso; nessuna domanda aperta.

**D10. Il collega può lavorare in parallelo all'utente?** Mentre l'utente fa m01–m04, il collega
vorrebbe fare `ollama` e la pipeline vera, poi collegarli allo skeleton.
Raccomandata: sì, su due percorsi. Dopo m01 il collega fa la prova di `ollama` (fuori da `main`),
poi m05 e m06; l'ultimo task di m05 sostituisce la modalità *pass* dopo aver portato nel branch
`main` con m03 e m04. ROAD aggiunge per ogni milestone le dipendenze e l'ambito.
Risposta: come raccomandato. Ogni milestone si assegna a una persona con tutte le sue parti, pagina
compresa, così ognuno lavora nel proprio ambito; si inizia una milestone quando quelle da cui
dipende sono su `main`. La prova di `ollama` esce da m06 e va prima di m05.

**D11. «Frammento» è un termine del glossario?** `CONTEXT.md` lo mette tra le parole da evitare per
il Blocco, ma `architettura-generale.md` (§4, §6.3) e la voce «LLM finto» lo usano per il LaTeX
prodotto per un blocco.
Raccomandata: voce a sé in GLOS; «frammento» resta da evitare solo come sinonimo di Blocco.
Risposta: come raccomandato.

**D12. `uv run pytest` va tra i comandi di AGENTS?** Oggi fallisce: nessun test Python, coverage 0%
sotto la soglia del 90%. La CI lo salta finché non c'è un file `.py`.
Raccomandata: scriverlo, con la nota che fallisce fino al primo test Python.
Risposta: come raccomandato.

**D13. I comandi non verificati (`npm run dev`, `docker build`, `docker run`) vanno in AGENTS?**
Non si lanciano nell'audit: uno resta acceso, gli altri hanno effetti fuori dal progetto.
Raccomandata: sì, segnati «(non verificato)».
Risposta: come raccomandato.

**D14. In che lingua e forma va il merge commit di una milestone su `main`?** Il workflow vuole il
messaggio in italiano; il corso chiede commit in inglese e in Conventional Commits; una milestone
tocca più componenti.
Raccomandata: in inglese, titolo `<tipo>(repo): ...`; il corpo dice cosa è stato consegnato, come
verificarlo e cosa resta aperto.
Risposta: come raccomandato.

## ADR

Superano i tre criteri (difficile da cambiare, sorprendente senza contesto, frutto di una scelta
tra alternative) e hanno il perché scritto nelle fonti:

- **ADR-0001** Il compilatore è un servizio HTTP sempre acceso, non un container creato a ogni
  richiesta: l'alternativa chiede alla pipeline l'accesso al socket Docker (§5.2).
- **ADR-0002** L'LLM produce solo il corpo del documento, un blocco alla volta, in JSON con schema;
  il preambolo è fisso e l'LLM non lo vede (§6.1, §8).

Scartati: client LLM dentro la pipeline e SSE (il perché non è scritto); LLM finto acceso da
variabile d'ambiente, inoltro `/api/*` da nginx, porta su `127.0.0.1`, animazioni fuori da React
(non difficili da cambiare: vanno in ARCH o AGENTS).

## Checklist

- [x] `docs/ideation/IDEA.md`
- [x] `docs/skeleton/ARCHITECTURE.md`
- [x] `docs/skeleton/ROADMAP.md`
- [x] `GLOSSARY.md`
- [x] `docs/adr/` (0001, 0002)
- [x] `AGENTS.md`
