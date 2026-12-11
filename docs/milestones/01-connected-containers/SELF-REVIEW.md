# Self-review — m01-connected-containers → main

**Esito** 3 finding: 2 rimandati, 1 respinto, nessuno corretto. Non è servito un secondo giro.

**Copertura incompleta** il revisore non ha letto il contenuto di `pipeline/uv.lock` e `compiler/uv.lock`, generati da uv, e ha controllato solo che `uv sync --locked` riesca. Ha controllato `compiler/fixtures/document.pdf` solo nel testo, senza aprirlo in un visualizzatore.

**Revisionato** `6c2534e` (`m01-connected-containers` contro `main`, diff dal merge base `0ac16cb`: 29 file, +2372 −364)

**Da** Claude Code, claude-opus-5-5 — self-review v1.0, 2026-12-10, review by claude-sonnet-5-5

**Verifiche** il revisore ha lanciato `uv run pytest`, `ruff check`, `ruff format --check` e `ty check` in `pipeline/` e `compiler/`: passano, con coverage al 100%. Docker non è stato avviato, quindi `nginx.conf` e `compose.yaml` sono stati letti ma non provati.

<details>
<summary>Dettagli della revisione (1 giro)</summary>

**Intento** `web`, `pipeline` e `compiler` partono insieme con un comando di Docker Compose. La pipeline risponde a `GET /api/status`, il compilatore a `POST /compile` con un PDF fisso (`400` per una richiesta malformata), e `web` inoltra `/api/*` alla pipeline. Solo `web` pubblica una porta, su `127.0.0.1:8080`; `compiler` sta in una rete interna senza internet ed è irraggiungibile da `web`.

**Regole del progetto** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `4b857cbef41c6320d5b5a27d0674d3eb4edd6d40`

**Metadati** `d34a3c476f25a8df154eb285033e8b383e6e2aae`

## Giro 1 — `6c2534e`, 3 finding

1. `web/nginx.conf:15` — `location /api/` lascia acceso il buffering che `ROADMAP.md` (m01) chiede spento: con gli eventi SSE di m08 arriverebbero in ritardo → **rimandato**: deviazione approvata nei requisiti di m01; nella fase Learn la riga «buffering spento» si sposta dalla sezione m01 alla sezione m08 di `ROADMAP.md` (dettagli in «Da fare nella fase Learn», punto 1)
2. `docs/skeleton/ARCHITECTURE.md:5,20-21,56,216-244` — descrive ancora `pipeline` e `compiler` come inesistenti, l'inoltro come assente e il workspace uv con `uv sync --package`, che la milestone toglie → **rimandato**: si aggiorna nella fase Learn, prima del merge, come già previsto dal piano (dettagli in «Da fare nella fase Learn», punto 2)
3. soggetto `feat(pipeline): add standalone pipeline with docker image; (#17)` — `;` di troppo rispetto al formato di `AGENTS.md`, e il commit entra in `main` con il merge → **respinto**: il commit è già sul branch della milestone pubblicato su GitHub. Correggerlo vuol dire riscrivere lo storico e fare un force push, un costo più alto del refuso, che non cambia il significato

</details>

<details>
<summary>Da fare nella fase Learn (2)</summary>

Le modifiche decise per i finding rimandati, da fare prima del merge in `main`. I numeri di riga
valgono al commit `0683b42`.

## 1. Buffering di `/api/*` da m01 a m08 (finding 1)

Fonte: `REQUIREMENTS.md`, tabella «Deviazioni», prima riga. Il codice non cambia in m01:
`web/nginx.conf` resta senza `proxy_buffering off;`.

- `docs/skeleton/ROADMAP.md`, sezione m01, righe 53-54: togliere «, con il buffering spento, perché
  gli eventi SSE arrivino subito». Resta «**Inoltro di `/api/*`** da `web` alla pipeline.»
- `docs/skeleton/ROADMAP.md`, sezione m08, elenco iniziale: aggiungere un punto che chiede di
  spegnere il buffering nell'inoltro di `/api/*` in `web/nginx.conf`, perché gli eventi SSE
  arrivino alla pagina subito e non tutti insieme alla fine.

## 2. `ARCHITECTURE.md` riallineato a m01 (finding 2)

Fonte: `PLAN.md`, override 1 («`ARCHITECTURE.md` nella fase Learn»). L'elenco viene dalla revisione
e può non essere completo: il resto del file va confrontato con il codice, in particolare con
`compose.yaml`.

- Righe 5-6: «Oggi esiste solo `web` … non ancora scritti» è falso. Oggi il compose avvia `web`,
  `pipeline` e `compiler`; `pipeline` e `compiler` non fanno ancora lavoro vero.
- Tabella «Componenti», colonna «Oggi», righe 19-21:
  - `web`: pagina statica, che inoltra `/api/*` alla pipeline;
  - `pipeline`: risponde solo a `GET /api/status` con `{"status": "ok"}`;
  - `compiler`: `POST /compile` restituisce sempre il PDF fisso, `400` per una richiesta
    malformata;
  - `ollama` resta «non esiste».
- Riga 56: togliere «L'inoltro non c'è ancora in `web/nginx.conf`».
- Sezione «Python», righe 216-226: il workspace uv non c'è più. Ogni componente Python è un
  progetto autonomo, con nella sua cartella `pyproject.toml` (gruppo `dev` compreso), `uv.lock` e
  `.python-version`. La sua immagine installa con `uv sync --locked --no-dev`. Nella radice non c'è
  `pyproject.toml`. Togliere «Oggi la repo non contiene codice Python».
- Stessa sezione: aggiungere `ruff.toml` nella radice, l'unica configurazione di ruff, con `src`
  che elenca le cartelle delle componenti Python.
- Sezione «Test», righe 232-233: `testpaths`, la coverage e `fail_under = 90` stanno nel
  `pyproject.toml` di ogni componente, e la coverage si misura per componente.
- Tabella «CI», righe 243-244: `test.yml` esegue pytest con coverage per `pipeline` e `compiler`
  su Linux, Windows e macOS, senza più saltare i test; `lint.yml` esegue `ruff check`,
  `ruff format --check` e `ty check` per ogni componente.

</details>
