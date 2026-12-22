# m07 Compilatore vero e isolato: requisiti

## Context

Settima milestone di `docs/skeleton/ROADMAP.md`, in `compiler` e `pipeline`: il PDF nasce dal `.tex`
ricevuto, compilato davvero in un container isolato, e il PDF fisso di m01 sparisce. Dipende da m01
e m03, chiuse. La pagina non cambia: una compilazione fallita arriva alla pagina come in m03, con la
riga di errore generica.

Fuori scope: evento `failed` e cause del fallimento mostrate nella pagina (m08); «rigenera» (m09);
conversione del testo, che resta in modalità *pass* fino a m05; test di isolamento eseguiti nella
CI; qualunque modifica a `web`.

## Verified codebase facts

Letti al commit `0660ef4` (`main`), sul branch `m07-real-isolated-compiler` senza modifiche non
committate, il 2026-12-22; il codice può essere cambiato da allora. Il fix del bug 02 sta sul branch
`fix-compiler-malformed-request`, commit `ef7b8f5`, non ancora in `main`.

- `compiler/latex_compiler/api.py`: `CompileRequest` ha un solo campo, `tex: StrictStr`.
  `reject_malformed_request` risponde `400` con `{"detail": [...]}`; `compile_tex` restituisce
  sempre `FIXED_PDF`, i byte di `compiler/fixtures/document.pdf` letti all'import. Sul branch del
  bug 02, `detail` tiene per ogni errore solo `type`, `loc` e `msg`, come
  `pipeline/latex_pipeline/api.py:35-39`.
- `compiler/Dockerfile`: base `python:3.12-slim`, `uv sync --locked --no-dev`, copia
  `latex_compiler` e `fixtures`, crea l'utente di sistema `app` e gira come `USER app`; Uvicorn sulla
  porta 8000. Nessun TeX. `compiler/.dockerignore` esclude `tests`.
- `compiler/pyproject.toml`: dipendenze `fastapi` e `uvicorn`; gruppo `dev` con `httpx`, `pytest`,
  `pytest-cov`, `ruff`, `ty`; `testpaths = ["tests/unit"]`; `fail_under = 90`.
- `compose.yaml`: `compiler` sta solo nella rete `backend`, dichiarata `internal: true`; healthcheck
  = connessione TCP alla porta 8000; la pipeline parte quando `compiler` è sano. Per `compiler` non
  ci sono `read_only`, `tmpfs`, limiti di CPU o di memoria.
- `.github/workflows/test.yml`: `uv run pytest` del compilatore gira su `ubuntu-latest`,
  `windows-latest` e `macos-latest`, senza TeX Live. Il ruleset di `main` richiede Ubuntu e Windows.
- `pipeline/latex_pipeline/compiler_client.py`: `CompilerClient` aspetta al massimo
  `timeout_s = 30.0` secondi per l'intera chiamata (`asyncio.timeout`). Ogni stato diverso da `200`
  solleva `CompilerError(f"unexpected status {status}")`, senza leggere il corpo; anche un tipo
  diverso da `application/pdf` è un errore.
- `pipeline/latex_pipeline/jobs.py`, `Jobs._run`: con `CompilerError` scrive nel log
  `job <id> failed: <messaggio>` (livello `warning`), il job resta senza documento e il risultato
  dell'ultimo job riuscito resta.
- `pipeline/latex_pipeline/api.py`: ogni job manda al compilatore `FIXED_TEX`, il contenuto di
  `pipeline/fixtures/document.tex`; il flusso `/events` di un job non riuscito si chiude senza
  eventi.
- `pipeline/fixtures/document.tex`: preambolo con `article` 11pt a4paper, `inputenc` utf8, `fontenc`
  T1, `lmodern`, `babel` italiano, `amsmath`, `amssymb`, `amsthm`; corpo con `\section*`, una frase
  con lettere accentate e una formula in display.
- `web/src/chat.ts:37`, `JOB_FAILED`: `non sono riuscito a creare il documento: riprova.`, la riga
  mostrata quando il PDF non arriva.
- Il PDF fisso lo leggono solo `compiler/latex_compiler/api.py` e `compiler/tests/unit/test_api.py`.
  Gli unit test della pipeline usano byte finti (`PDF = b"%PDF-1.7 fake"` e simili); quelli di `web`
  non leggono PDF.
- `docs/milestones/05-fake-llm/REQUIREMENTS.md`, sul branch `origin/m05-fake-llm`, requisito 9: il
  PDF resta quello fisso del compilatore fino a m07.

## Requirements

### Compilazione

1. `POST /compile` con `{"tex": "<sorgente>"}` compila il sorgente ricevuto. Se la compilazione
   riesce risponde `200`, tipo `application/pdf`, con il PDF prodotto da quel sorgente. (Roadmap,
   Architecture)
2. Si compila ogni documento che usa il preambolo di `pipeline/fixtures/document.tex`, lettere
   accentate e formule comprese. Il PDF di quel file mostra il titolo «Documento di prova», la frase
   «Questo documento è fisso: il sistema non converte ancora il testo scritto in chat.» con le
   lettere accentate giuste e l'integrale della formula. (Roadmap, Architecture)
3. La compilazione non usa la rete, né all'avvio del container né durante una compilazione: tutto
   quello che serve per il requisito 2 sta già nell'immagine. Il motore TeX si sceglie nel Plan,
   dopo la prova nel container (domanda A3 della roadmap). (Roadmap, Grilling)
4. Una compilazione è fallita quando LaTeX segnala almeno un errore, oppure quando non produce un
   PDF. Allora la risposta è `422` e non contiene nessun PDF, neanche quello prodotto a metà. Gli
   avvisi (per esempio «overfull hbox») non la rendono fallita. (Roadmap, Grilling)
5. Il corpo del `422` è JSON `{"detail": "<testo>"}`, con la chiave `detail` della risposta `400`.
   Il testo contiene solo i messaggi di errore di LaTeX, ognuno con il numero di riga del sorgente,
   al massimo 2000 caratteri; non contiene il log completo. Per una compilazione fermata dal limite
   di tempo, il testo è fisso e dice che il tempo è scaduto. (Grilling)
6. Una richiesta malformata riceve `400` e non avvia nessuna compilazione, con le regole di oggi di
   `CompileRequest` e `reject_malformed_request` (`compiler/latex_compiler/api.py`), compresi i tre
   casi di `docs/bugs/02-compiler-malformed-request/BUG.md`. (Architecture, bug 02)

### Isolamento in ogni avvio

Valgono per l'immagine del compilatore, comunque si avvii il container.

7. Nessun comando del sistema parte dal sorgente: `\write18`, `\immediate\write18` e la lettura da un
   comando (`\input|"<comando>"`) non eseguono nulla. (Roadmap)
8. Il sorgente legge e scrive file solo nella sua cartella di compilazione, oltre a leggere i file
   della distribuzione TeX. `\input` di un file fuori da quella cartella, con percorso assoluto (per
   esempio `/etc/passwd`) o con `..`, fa fallire la compilazione (`422`); il contenuto di quel file
   non compare né nel PDF né nel `detail`, anche se letto con `\openin`. `\openout` fuori dalla
   cartella non crea file. (Roadmap, Architecture «Sicurezza»)
9. Ogni compilazione ha la sua cartella temporanea, cancellata alla fine con ogni esito. Due
   compilazioni contemporanee non vedono i file l'una dell'altra. (Roadmap)
10. Il compilatore e il motore TeX girano con un utente non privilegiato. (Roadmap; oggi
    `USER app` in `compiler/Dockerfile`)
11. Una compilazione che supera il limite di tempo viene fermata e riceve `422` con il testo del
    requisito 5. Il limite è più corto dei 30 secondi che la pipeline aspetta
    (`CompilerClient.timeout_s`), così il compilatore risponde prima che la pipeline si arrenda.
    (Roadmap, Grilling)
12. Una compilazione che supera il limite di memoria fallisce da sola, con `422`. (Grilling)
13. Dopo una compilazione fallita per qualunque motivo (errore, tempo, memoria), il compilatore
    risponde normalmente alla richiesta successiva, senza riavvio. I limiti del container dei
    requisiti 14-15 restano l'ultima difesa. (Grilling)

### Isolamento nel compose

14. Il compilatore avviato da `compose.yaml` non raggiunge internet: sta solo nella rete interna
    `backend`, come oggi. Il suo filesystem è in sola lettura, tranne lo spazio delle cartelle di
    compilazione, che ha una dimensione massima. Il container ha limiti di CPU e di memoria.
    (Roadmap, Architecture)
15. I valori dei limiti (tempo del requisito 11, memoria del requisito 12, CPU e memoria del
    container, dimensione dello spazio temporaneo) si fissano nel Plan dopo una prova di
    compilazione vera nel container, e il `PLAN.md` li scrive insieme ai tempi misurati che li
    giustificano. La prova è il primo task del Plan. (Grilling)
16. Il comando `docker run` del compilatore in `AGENTS.md` resta per lo sviluppo: ha le difese dei
    requisiti 7-13, non è obbligato ad avere quelle del requisito 14. (Grilling)

### Pipeline

17. Un `422` rende il job non riuscito, come ogni risposta diversa da `200` da m03: il flusso
    `/events` si chiude senza eventi, il risultato dell'ultimo job riuscito resta, la pagina mostra
    la riga `non sono riuscito a creare il documento: riprova.` (`JOB_FAILED`). Nessun evento
    `failed`, nessuna modifica a `web`. (Roadmap, Grilling; m03 requisiti 6, 8 e 19)
18. Per un `422`, la riga di log del job fallito (`Jobs._run`) contiene il testo di `detail`
    ricevuto. (Grilling)
19. La pipeline continua ad aspettare il compilatore al massimo 30 secondi per l'intera chiamata, e
    non rimanda mai il sorgente al compilatore dopo un fallimento. (Roadmap, Grilling)

### PDF fisso

20. `compiler/fixtures/document.pdf` non esiste più, e nessun codice o test lo legge.
    `pipeline/fixtures/document.tex` resta, e il PDF dei job è compilato da lui. (Grilling)

### Test e qualità

21. Gli unit test del compilatore simulano il motore TeX: non richiedono TeX Live e passano su
    Linux, Windows e macOS, come li esegue `.github/workflows/test.yml`. Coverage almeno al 90% in
    `compiler` e in `pipeline`. (AGENTS.md, Grilling)
22. I test di isolamento stanno in `compiler/tests/e2e/` e girano contro il compilatore avviato dal
    compose, con le restrizioni del requisito 14. Dimostrano almeno: `\write18` non esegue comandi;
    `\input` di un file dell'host fallisce; dal container del compilatore internet non si raggiunge;
    una compilazione che supera il limite di tempo riceve `422` e quella dopo riesce. Si lanciano a
    mano con un comando scritto in `AGENTS.md`, «Comandi»; l'esito va nella PR. Non stanno
    nell'immagine finale. (Roadmap, Grilling, AGENTS.md)
23. Ogni dipendenza nuova, Python o di sistema nell'immagine oltre al motore TeX, si chiede
    all'utente prima di aggiungerla. TeX Live nell'immagine è già previsto dalla roadmap. (AGENTS.md,
    Roadmap)
24. Passano i controlli di `AGENTS.md`, «Comandi», per `compiler` e `pipeline`; l'immagine del
    compilatore si costruisce e il compose parte. (AGENTS.md)

## Deviations

| Documento | Cosa dice | Requisito | Motivo |
|---|---|---|---|
| `ARCHITECTURE.md`, «Pipeline e compilatore» | `422` «con l'errore del compilatore» | requisito 5: `{"detail": "<testo>"}`, solo i messaggi di errore con il numero di riga, massimo 2000 caratteri; testo fisso per il tempo scaduto | decisione dell'utente: il log completo è lungo e contiene i percorsi interni del container |
| `ROADMAP.md`, m07 | «Isolamento del container» per tutte le difese | requisiti 14 e 16: rete, sola lettura e limiti del container sono obbligatori solo nell'avvio del compose | decisione dell'utente: queste difese dipendono da come si avvia il container; il compose è l'avvio del sistema |
| `ROADMAP.md`, m07 | timeout e limiti, senza effetto sul servizio | requisiti 12 e 13: una compilazione oltre i limiti fallisce da sola e il compilatore continua a rispondere | decisione dell'utente: un limite solo sul container può fermare il compilatore e far fallire ogni job successivo |
| `ROADMAP.md`, m01 «I due file fissi»; `ARCHITECTURE.md`, `compiler` (`fixtures/document.pdf`) e tabella delle componenti («restituisce sempre il PDF fisso») | PDF fisso compilato su Overleaf; «Se cambia uno dei due, si rigenera l'altro» | requisito 20: il PDF fisso si cancella e la regola finisce | decisione dell'utente: nessun test lo usa; resta nella storia di git |
| `ARCHITECTURE.md`, `compiler` | «TeX Live non c'è ancora»; nello schema «(TeX Live, senza rete)» | requisito 3: il motore si sceglie nel Plan | domanda A3 della roadmap, chiusa da una prova nel container |

## Open questions

- **Non bloccante.** Il fix del bug 02 (`fix-compiler-malformed-request`, `ef7b8f5`) non è ancora
  in `main`, e m07 riscrive `compiler/latex_compiler/api.py`. Risposta provvisoria: il fix entra in
  `main` e `main` si porta nel branch della milestone prima del task che tocca quel file. Non blocca
  perché il requisito 6 vale in entrambi i casi.
- **Non bloccante.** Una passata del motore o più passate, per riferimenti come `\ref`? Risposta
  provvisoria: lo decide il Plan; i requisiti chiedono solo il requisito 2. Non blocca perché il
  `.tex` fisso e i tipi di blocco di m05 (`paragraph`, `heading`, `list`, `display_math`) non hanno
  riferimenti incrociati.
- **Non bloccante.** Se gli errori superano 2000 caratteri, quali si tengono? Risposta provvisoria: i
  primi, nell'ordine in cui LaTeX li segnala, con il testo tagliato al limite. Non blocca perché la
  pagina non mostra ancora il testo (m08).
- **Non bloccante.** I test di isolamento nella CI. Risposta provvisoria: Learn li aggiunge a m04 in
  `ROADMAP.md`, perché m04 avvia il compose nella CI. Non blocca perché in m07 si lanciano a mano.
- **Non bloccante.** Se m07 entra in `main` prima dell'ultimo task di m05, il requisito 9 di m05 («il
  PDF resta quello fisso») non vale più. Risposta provvisoria: chi lavora a m05 porta `main` nel suo
  branch, come chiede `ROADMAP.md`, e il PDF compilato segue il `.tex` montato. Non blocca m07.

## Acceptance criteria

Con il sistema avviato da `docker compose up --build`:

- [ ] Inviato `ciao` dalla pagina, l'allegato compare; `apri` mostra un PDF con «Documento di
      prova», la frase con le lettere accentate giuste e l'integrale. Cambiata una parola di
      `pipeline/fixtures/document.tex` e ricostruita l'immagine della pipeline, il PDF mostra la
      parola nuova.
- [ ] Il `PLAN.md` riporta i tempi misurati della prova nel container e i valori di tutti i limiti
      del requisito 15; il limite di tempo è più corto di 30 secondi.
- [ ] `docker inspect` del container `compiler` mostra filesystem in sola lettura, limiti di CPU e
      di memoria, e solo la rete `backend`.
- [ ] I test di `compiler/tests/e2e/` passano contro il compose, con il comando di `AGENTS.md`, e
      dimostrano: `\write18{touch <file>}` e `\input|"touch <file>"` non creano il file;
      `\input{/etc/passwd}` riceve `422` e il contenuto del file non compare nella risposta; da
      dentro il container `compiler` una connessione verso internet fallisce; una compilazione
      oltre il limite di tempo riceve `422` con il testo fisso del tempo scaduto, e la richiesta
      dopo riceve `200`.
- [ ] Senza rete verso internet in nessun momento (rete `backend` interna), il `.tex` fisso compila:
      il compilatore non scarica nulla.
- [ ] Un `.tex` con un comando sconosciuto riceve `422`, `{"detail": "..."}` con il messaggio di
      LaTeX e il numero di riga, al massimo 2000 caratteri, e nessun PDF; un `.tex` con un
      «overfull hbox» e nessun errore riceve `200`; `"tex": ""` riceve `422`.
- [ ] Un `.tex` che esaurisce la memoria riceve `422`, e la richiesta successiva riceve `200` senza
      riavviare il container.
- [ ] Dopo ogni compilazione, riuscita o fallita, nello spazio temporaneo del compilatore non resta
      nessuna cartella di compilazione; `\openout` verso un percorso fuori dalla cartella non crea
      file.

Con i test e il codice:

- [ ] Negli unit test della pipeline, con il compilatore simulato che risponde `422` e un `detail`:
      il flusso `/events` del job si chiude senza eventi, `/pdf` e `/tex` dell'ultimo job riuscito
      rispondono ancora `200`, e la riga di log del job fallito contiene il `detail`.
- [ ] `POST /compile` risponde `400` ai casi di `compiler/tests/unit/test_api.py`,
      `test_compile_rejects_malformed_request`, e ai tre casi di
      `docs/bugs/02-compiler-malformed-request/BUG.md`, senza avviare il motore.
- [ ] Gli unit test del compilatore simulano il motore e passano senza TeX Live su
      `unit-tests (ubuntu-latest)`, `unit-tests (windows-latest)` e `unit-tests (macos-latest)`.
- [ ] Il PDF fisso non c'è più: `git ls-files compiler/fixtures` non trova nulla, e
      `git grep -n -w -e FIXED_PDF -e FIXTURE_PDF -e fixtures -- compiler` non trova nulla, senza
      eccezioni. Al commit `0660ef4` trova `compiler/fixtures/document.pdf` e 5 righe:
      `compiler/Dockerfile:12`, `compiler/latex_compiler/api.py:9` e `:27`,
      `compiler/tests/unit/test_api.py:9` e `:20`.
- [ ] `pipeline/fixtures/document.tex` esiste ancora e `/tex` lo restituisce invariato.
- [ ] `git diff main -- web` è vuoto.
- [ ] `ls -R /app` nell'immagine del compilatore non mostra `tests`.
- [ ] In `compiler/` e in `pipeline/` passano `uv run pytest`, `uv run ruff check .`,
      `uv run ruff format --check .` e `uv run ty check`, con coverage almeno al 90%.
