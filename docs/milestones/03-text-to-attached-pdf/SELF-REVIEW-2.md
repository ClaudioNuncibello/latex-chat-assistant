# Self-review — m03-text-to-attached-pdf → main

**Outcome** 2 finding, entrambi già rimandati in `SELF-REVIEW.md`: nel codice niente blocca il merge e non c'è nulla da correggere. `ARCHITECTURE.md` e `ROADMAP.md` vanno aggiornati prima del merge in `main`

**Reviewed** `d651d47` (`m03-text-to-attached-pdf` contro `main`, diff dal merge base `69d1c7b`: 26 file, +2003 −49)

**By** Claude Code, claude-sonnet-5-5 — self-review v1.1, 2026-12-17

**Verifiche** eseguite dal revisore su una copia di `d651d47`. `pipeline`: `pytest` (45 test, coverage 99,17%), `ruff check`, `ruff format --check`, `ty check`. `compiler`: gli stessi controlli (9 test, coverage 100%). `web`: `npm ci`, Biome, Vitest (103 test; 100% delle righe, 96,87% dei rami), controllo dei tipi, build. Pipeline e compiler veri avviati in locale, con il compiler spento e acceso. Passano tutti. Non provati: Docker Compose, nginx e browser. AC-12 (finestra larga 400 px) è ancora da provare: la correzione sta su `fix-narrow-scroll`, non ancora in `main`.

<details>
<summary>Dettagli della revisione (1 giro)</summary>

**Intent** L'utente invia un testo dalla chat, la pipeline crea un job, manda al compiler un `.tex` fisso qualunque sia il testo, e la pagina mostra il PDF come allegato, con apri, scarica PDF e scarica `.tex`. Se il PDF non arriva, la chat mostra una sola riga di errore generica.

**Project rules** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `e372f1815665b0b3a04d8971644772cab6c598fb`

**Metadata** `ba5fec726ea56e0869cfe7b4e3ce46aec517a61d`

Il diff dato al revisore esclude `docs/milestones/03-text-to-attached-pdf/` (23 file).

## Round 3 — `d651d47`, completo: lo stato del giro 2 era una working tree e il diff non coincide più (in più `DECISIONS.md`)

1. `docs/skeleton/ARCHITECTURE.md`, `docs/skeleton/ROADMAP.md:18` — descrivono ancora una chat che non chiama la pipeline, una pipeline con il solo `/api/status` e m03 «da fare» → **deferred**, come il finding 2 di `SELF-REVIEW.md`: si aggiornano nella fase Learn (To execute 1)
2. `compiler/latex_compiler/api.py:22` — `POST /compile` risponde `500` invece di `400` per alcune richieste malformate; il difetto è già su `main` → **deferred**, come la parte compiler del finding 3 di `SELF-REVIEW.md` (To execute 2)

## To execute

Queste due voci sostituiscono quelle di `SELF-REVIEW.md`.

1. Finding 1 → fase Learn, prima del merge in `main`. I numeri di riga valgono al commit `d651d47`.
   - `docs/skeleton/ARCHITECTURE.md`:
     - riga 19: `web` chiama la pipeline e mostra il PDF come allegato;
     - riga 20: la pipeline risponde anche a `POST /api/jobs` e a `GET /api/jobs/{id}/events`, `/pdf` e `/tex`, ignora il testo e manda al compiler il `.tex` fisso;
     - riga 34: nel compose la pipeline parte solo quando il compiler è pronto;
     - «Stato oggi» (righe 127-134): senza chiamate di rete restano solo saluto e comandi; un altro messaggio crea un job, e compare la riga `ecco il tuo documento:` con l'allegato (`apri`, `scarica PDF`, `scarica .tex`, solo sull'ultimo) oppure una riga di errore generica;
     - riga 145: il clic non porta il cursore nella casella né sui pulsanti né sui link;
     - riga 243: in `pipeline` `httpx` è una dipendenza di esecuzione, non solo `dev`;
     - da aggiungere: i file nuovi (`compiler_client.py`, `jobs.py`, `jobs.ts`, `Attachment.tsx`); `400` per una richiesta malformata e `404` per un job inesistente o senza documento; si conserva l'ultimo job **riuscito**.
   - `docs/skeleton/ROADMAP.md`:
     - riga 18: m03 non è più «da fare»;
     - m03 (righe 127-128): si conserva l'ultimo risultato riuscito; se il PDF non arriva la pagina mostra una riga generica (le cause restano in m08);
     - domande di m06 e m07 (righe 258 e 284): senza l'evento `failed` la pagina non resta più in attesa, mostra la riga generica quando il flusso si chiude senza `succeeded`;
     - m08: FastAPI manda già `X-Accel-Buffering: no` con il flusso SSE, quindi forse `web/nginx.conf` non va cambiato (l'effetto su nginx è da confermare).
2. Finding 2 → bug fuori dal ciclo, branch `fix-slug` da `main` con `docs/bugs/NN-slug/BUG.md`.
   - Sintomo: `POST /compile` risponde `500` invece di `400` con `{"tex": NaN}`, con `{"tex": ["\ud800"]}` o con byte non UTF-8 inviati come `application/octet-stream`.
   - Causa: `compiler/latex_compiler/api.py:20-22` rimanda al mittente il valore ricevuto, che non si può scrivere in JSON.
   - Correzione: restituire di ogni errore solo `type`, `loc` e `msg`, come `reject_malformed_request` in `pipeline/latex_pipeline/api.py`; aggiungere i tre casi in `compiler/tests/unit/test_api.py`.
   - La pipeline non può provocarlo, perché manda sempre una stringa.

</details>
