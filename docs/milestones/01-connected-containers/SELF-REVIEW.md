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

1. `web/nginx.conf:15` — `location /api/` lascia acceso il buffering che `ROADMAP.md` (m01) chiede spento: con gli eventi SSE di m08 arriverebbero in ritardo → **rimandato**: deviazione approvata nei requisiti di m01; nella fase Learn la riga «buffering spento» si sposta dalla sezione m01 alla sezione m08 di `ROADMAP.md`
2. `docs/skeleton/ARCHITECTURE.md:5,20-21,56,216-232` — descrive ancora `pipeline` e `compiler` come inesistenti, l'inoltro come assente e il workspace uv con `uv sync --package`, che la milestone toglie → **rimandato**: si aggiorna nella fase Learn, prima del merge, come già previsto dal piano
3. soggetto `feat(pipeline): add standalone pipeline with docker image; (#17)` — `;` di troppo rispetto al formato di `AGENTS.md`, e il commit entra in `main` con il merge → **respinto**: il commit è già sul branch della milestone pubblicato su GitHub. Correggerlo vuol dire riscrivere lo storico e fare un force push, un costo più alto del refuso, che non cambia il significato

</details>
