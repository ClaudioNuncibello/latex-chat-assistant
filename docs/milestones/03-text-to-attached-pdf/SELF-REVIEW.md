# Self-review — m03-text-to-attached-pdf → main

**Outcome** 3 finding: 1 corretto, 1 rimandato, 1 scartato. L'ultimo giro non ha richiesto correzioni

**Reviewed** working tree su `4155131`, unpinned (`m03-text-to-attached-pdf` contro `main`, diff dal merge base `69d1c7b`: 25 file, +2000 −49)

**By** Claude Code, claude-sonnet-5-5 — self-review v1.1, 2026-12-17

**Verifiche** in `pipeline/`, sullo stato finale, passano `pytest` (45 test, coverage 99,17%), `ruff check`, `ruff format --check` e `ty check`. In `web/`, a `4155131` (la correzione non lo tocca), passano Biome, il controllo dei tipi e Vitest (103 test; coverage 100% delle righe, 96,9% dei rami). In questa revisione non sono stati eseguiti `npm run build`, Docker Compose né prove nel browser. AC-12 (finestra larga 400 px) è ancora da provare: aspetta una correzione separata su `main`.

<details>
<summary>Dettagli della revisione (2 giri)</summary>

**Intent** L'utente invia un testo dalla chat, la pipeline crea un job, manda al compiler un `.tex` fisso qualunque sia il testo, e la pagina mostra il PDF come allegato, con apri, scarica PDF e scarica `.tex`. Se il PDF non arriva, la chat mostra una sola riga di errore generica.

**Project rules** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `bcf3beb10b1bdd6ac09c9c817d20e444cde3be28`

**Metadata** `9a2c1520c30aa0a5f1188778153e2fdad89ef2d7`

Il diff dato ai revisori esclude `docs/milestones/03-text-to-attached-pdf/`. Nel giro 2 l'ultima ricerca del revisore, fatta a controlli conclusi, ha stampato anche righe di `PLAN.md` e `REQUIREMENTS.md` di quella cartella.

## Round 1 — `4155131`, 3 finding

1. `web/vite.config.ts:4` — con `npm run dev` non c'è l'inoltro di `/api`, e ogni messaggio finisce nella riga di errore → **dismissed**: il modo previsto per provare la chat è `docker compose`; `npm run dev` è segnato «non verificato» in `AGENTS.md`, e nessun requisito di m03 lo richiede
2. `docs/skeleton/ARCHITECTURE.md`, `docs/skeleton/ROADMAP.md` — descrivono ancora una chat che non chiama la pipeline e una pipeline con il solo `/api/status`: chi inizia la milestone successiva parte da informazioni false → **deferred**: si aggiornano nella fase Learn, prima del merge in `main` (To execute 1)
3. `pipeline/latex_pipeline/api.py:36-38` — `POST /api/jobs` risponde `500` invece di `400` con `NaN` o con byte non UTF-8, perché l'errore ripete il valore ricevuto → **fixed** nella pipeline, con due casi di test; il gestore non è più uguale a quello del compiler, come chiedeva il passo 3 di `PLAN.md`. Il compiler ha lo stesso difetto, già su `main` (To execute 2)

## Round 2 — working tree su `4155131`, solo la correzione del finding 3, clean

Il revisore ha segnalato di nuovo il difetto del compiler, già rimandato (To execute 2).

## To execute

1. Finding 2 → fase Learn, prima del merge in `main`. I numeri di riga valgono al commit `4155131`.
   - `docs/skeleton/ARCHITECTURE.md`:
     - riga 19: `web` chiama la pipeline e mostra il PDF come allegato;
     - riga 20: la pipeline risponde anche a `POST /api/jobs` e a `GET /api/jobs/{id}/events`, `/pdf` e `/tex`, ignora il testo e manda al compiler il `.tex` fisso;
     - «Stato oggi» (righe 127-134): senza chiamate di rete restano solo saluto e comandi; un altro messaggio crea un job, e compare la riga `ecco il tuo documento:` con l'allegato (`apri`, `scarica PDF`, `scarica .tex`, solo sull'ultimo) oppure una riga di errore generica;
     - riga 145: il clic non porta il cursore nella casella né sui pulsanti né sui link;
     - riga 243: in `pipeline` `httpx` è una dipendenza di esecuzione, non solo `dev`;
     - da aggiungere: i file nuovi (`compiler_client.py`, `jobs.py`, `jobs.ts`, `Attachment.tsx`); `400` per una richiesta malformata e `404` per un job inesistente o senza documento; si conserva l'ultimo job **riuscito**; nel compose la pipeline aspetta il compiler.
   - `docs/skeleton/ROADMAP.md`:
     - m03 (righe 127-128): si conserva l'ultimo risultato riuscito; se il PDF non arriva la pagina mostra una riga generica (le cause restano in m08);
     - domande di m06 e m07 (righe 258 e 284): senza l'evento `failed` la pagina non resta più in attesa, mostra la riga generica quando il flusso si chiude senza `succeeded`;
     - m08: FastAPI manda già `X-Accel-Buffering: no` con il flusso SSE, quindi forse `web/nginx.conf` non va cambiato (l'effetto su nginx è da confermare).
2. Finding 3, parte del compiler → bug fuori dal ciclo, branch `fix-slug` da `main` con `docs/bugs/NN-slug/BUG.md`.
   - Sintomo: `POST /compile` risponde `500` invece di `400` con `{"tex": NaN}` o con byte non UTF-8 inviati come `application/octet-stream`.
   - Causa: `compiler/latex_compiler/api.py:20-22` rimanda al mittente il valore ricevuto, che non si può scrivere in JSON.
   - Correzione: restituire di ogni errore solo `type`, `loc` e `msg`, come `reject_malformed_request` in `pipeline/latex_pipeline/api.py`; aggiungere i due casi in `compiler/tests/unit/test_api.py`.
   - La pipeline non può provocarlo, perché manda sempre una stringa.

</details>
