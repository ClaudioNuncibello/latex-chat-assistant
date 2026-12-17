# m03 Dal testo al PDF allegato: piano

## Summary

L'utente invia un testo dalla chat, la pipeline crea un job, manda al compilatore il `.tex` fisso e
la pagina mostra il PDF come allegato, con `apri`, `scarica PDF` e `scarica .tex`. Nella `pipeline`
nascono `compiler_client.py` e `jobs.py` e `api.py` riceve le richieste `/api/jobs`; in `web` nascono
`jobs.ts`, `Attachment.tsx` e `Attachment.css` e cambiano `chat.ts`, `useChat.ts`, `ChatLog.tsx` e
`App.tsx`. In `compose.yaml` la pipeline aspetta che il compilatore sia pronto.

## Conventions and overrides

### Conventions

- **Base del piano.** Citazioni verificate al commit `2747e1d` (branch `m03-text-to-attached-pdf`,
  albero pulito), il 2026-12-16; il codice è uguale a quello di `69d1c7b`. A quel commit passano i
  controlli di `pipeline` (1 test, coverage 100%) e di `web` (76 test, coverage dei rami 96,15%).
- **Cosa è stato provato.** Il codice dei passi 1-3 e 5-7 è stato provato in una copia temporanea, con
  ruff, Biome, build e test, e con un Chrome vero senza Docker: nomi e byte dei file scaricati,
  una sola richiesta a `/events` anche dopo un errore, riquadro largo 218 px su 364 a finestra di
  400 px. **Non provato**, perché Docker era spento: i container, nginx e il controllo di salute del
  passo 4 (il file è valido per `docker compose config`). Lo prova il passo 8.
- **Modalità *pass*.** La pipeline ignora il testo: il documento è sempre
  `pipeline/fixtures/document.tex`. La conversione arriva in m05. Non si aggiunge nulla per m05, m08 o
  m09 (stati intermedi, evento `failed`, `409`, annulla).
- **Lingua.** Codice, identificatori, nomi di file, nomi dei test e commenti in inglese. I testi della
  pagina sono in italiano, copiati esatti dai passi. Commenti solo per un perché non ovvio.
- **Branch e commit.** Un gruppo di task = un branch `mNN-gK-slug` (qui `m03-gK-slug`) dal branch
  della milestone = una PR; ogni task è un commit, `<tipo>(<componente>): ...` tutto minuscolo. Commit
  e push solo su istruzione esplicita dell'utente; la PR la apre l'utente.
- **Dipendenze.** Nessun pacchetto nuovo. In `web`, `package.json` e `package-lock.json` non cambiano.
- **Comandi.** Da `pipeline/`: `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`,
  `uv run ty check`. Da `web/`: `npm run check`, `npm run test`, `npm run typecheck`, `npm run build`
  (`npm run fix` applica la formattazione; `npm ci` se manca `node_modules`). Coverage minima 90%.
  L'avviso `StarletteDeprecationWarning` su `httpx` nei test Python è atteso.
- **Test.** Un file `test_<file>` in `<componente>/tests/unit/` per ogni file di codice. Nessun test
  usa la rete: compilatore e pipeline sono simulati.
  - *Python.* Il codice asincrono si prova con `asyncio.run(...)`, senza plugin di pytest. Nei test
    dell'API si usa sempre `with TestClient(app) as client:`: senza `with` ogni richiesta ha un suo
    event loop e il job viene interrotto alla fine del `POST` (verificato: `/events` risulta vuoto).
  - *Web.* Come in `web/tests/unit/test_useChat.ts:7-21`: `afterEach` con `cleanup`,
    `vi.useRealTimers()` e `vi.unstubAllGlobals()`; timer finti con `vi.useFakeTimers()` e
    `await act(() => vi.runAllTimersAsync())`; `matchMedia` sostituito con `vi.stubGlobal` (jsdom non
    lo ha); fine del loader simulata con l'evento `asciiloader:done` su `window`. jsdom non ha
    neppure `fetch` né `EventSource`: si usa l'aiuto del passo 5. Il CSS non si applica nei test.
- **Lavoro parallelo.** Il branch `origin/m05-fake-llm` aggiunge `pydantic` a
  `pipeline/pyproject.toml` e `uv.lock`. Qui `api.py` importa `pydantic` senza dichiararlo, come
  `compiler/latex_compiler/api.py:7`: la dichiarazione resta a m05.
- **Documenti.** `ARCHITECTURE.md` e `ROADMAP.md` si aggiornano nella fase Learn, non qui. Da
  riportare: i file nuovi e cosa fanno oggi `web` e `pipeline`; i codici `400` e `404`; si conserva
  l'ultimo job *riuscito*; la pipeline aspetta il compilatore nel compose; `httpx` tra le dipendenze
  di esecuzione; in m08 l'inoltro senza buffering non richiede di cambiare `web/nginx.conf`, perché
  FastAPI manda già `X-Accel-Buffering: no` con il flusso SSE (header verificato, effetto su nginx da
  confermare).

### Overrides

1. **Gli errori si gestiscono, in modo generico.** La roadmap diceva «Niente gestione degli errori».
   Se il PDF non arriva, il flusso si chiude senza eventi e la pagina mostra una sola riga, senza
   distinguere le cause. Perché: la casella è disattivata durante l'attesa e resterebbe bloccata. Il
   nome `failed` resta riservato a m08.
2. **Si conserva l'ultimo job riuscito**, non l'ultimo job. Perché: se il secondo invio non riesce, il
   primo documento si scarica ancora. «Ultimo» vuol dire l'ultimo che ha finito con successo.
3. **La pipeline aspetta il compilatore all'avvio.** I requisiti proponevano di lasciare
   `compose.yaml` com'era e di mostrare la riga di errore a chi invia troppo presto. L'utente ha
   scelto l'attesa (passo 4). Conseguenza accettata: se il compilatore non parte, non parte neanche
   la pagina.
4. **Client HTTP: `httpx`**, non `httpx2`. Decisione dell'utente: è già approvata e l'avviso nei test
   è già stato accettato in m01.
5. **Attesa massima del compilatore: 30 secondi per l'intera chiamata.** Decisione dell'utente; m07 la
   rivede.
6. **Limite accettato.** Se la pipeline finisce un job ma la pagina non lo viene a sapere (connessione
   caduta, due schede aperte insieme, pipeline riavviata), le azioni dell'allegato precedente restano
   visibili ma rispondono `404`. Decisione dell'utente: basta reinviare. Non si aggiunge codice.
7. **Le azioni dell'allegato sono link**, non pulsanti, con l'aspetto dei pulsanti. Perché: nuova
   scheda, download e uso con Tab e Invio li fa il browser, senza JavaScript. Per questo il clic su un
   link va escluso dalla regola che mette il cursore nella casella (passo 7).
8. **Scorrimento su finestre strette: fuori da questo piano.** Su `main` c'è già un errore, nato in
   m02: sotto gli 800 px di larghezza lo storico non scorre ma si allunga, e la pagina scivola in alto
   (misurato a 400×700 dopo tre `/help`: storico alto 849 px, pagina scorsa di 556 px). L'utente ha
   deciso di correggerlo a parte, con un branch `fix-` da `main` e una sua PR, poi `main` si porta nel
   branch di m03. Correzione provata: `min-height: 0` su `.terminal` in `web/src/App.css:54-60`. Serve
   solo per AC-12: gli altri passi non aspettano. Non correggerlo nei task di m03.

## Steps

### 1. Scrivere il client verso il compilatore

- **What.** Creare il modulo che manda un `.tex` al compilatore e restituisce il PDF o un errore.
- **Where.** `pipeline/pyproject.toml`, `pipeline/uv.lock`; nuovi
  `pipeline/latex_pipeline/compiler_client.py` e `pipeline/tests/unit/test_compiler_client.py`.
- **How.**
  - Da `pipeline/`, `uv remove --dev httpx` e poi `uv add httpx`: la riga `httpx>=0.29.0` passa dal
    gruppo `dev` a `dependencies`. Nel lock cambiano solo le righe di `httpx` del progetto
    (verificato). L'immagine Docker, che installa con `--no-dev`, da qui contiene `httpx`.
  - `compiler_url() -> str`: variabile d'ambiente `COMPILER_URL`, predefinito `http://compiler:8000`.
  - `CompilerError(Exception)`: il compilatore non ha restituito un PDF.
  - `CompilerClient(base_url, *, timeout_s=30.0, transport=None)` con
    `async def compile(self, tex: str) -> bytes`. Manda `POST /compile` con `{"tex": tex}` e restituisce
    i byte della risposta, senza toccarli. `transport` serve ai test.
  - Il limite di 30 secondi usa `asyncio.timeout(...)` intorno a tutta la chiamata, con `timeout=None`
    in `httpx.AsyncClient`: i timeout di httpx valgono per ogni singola lettura o scrittura, non per il
    totale (un commento breve lo dice).
  - Diventano `CompilerError`: `httpx.HTTPError`, `TimeoutError`, uno stato diverso da `200`, un
    `content-type` diverso da `application/pdf`. Il messaggio riporta la causa, per il log.
  - Test, con `httpx.MockTransport`: URL e corpo della richiesta, con lettere accentate; byte del PDF
    restituiti uguali; `CompilerError` per connessione rifiutata (`httpx.ConnectError`), `400`, `200`
    con JSON, risposta più lenta di `timeout_s` (gestore asincrono che dorme, `timeout_s=0.05`);
    `compiler_url()` con e senza la variabile (`monkeypatch`).
- **Snippet.**

  ```python
  async with (
      asyncio.timeout(self._timeout_s),
      httpx.AsyncClient(base_url=self._base_url, timeout=None, transport=self._transport) as client,
  ):
      response = await client.post("/compile", json={"tex": tex})
  ```

- **Depends on.** —

### 2. Scrivere il gestore dei job

- **What.** Creare il modulo che avvia i job in sottofondo e conserva l'ultimo risultato riuscito.
- **Where.** Nuovi `pipeline/latex_pipeline/jobs.py` e `pipeline/tests/unit/test_jobs.py`.
- **How.**
  - `Document`, dataclass immutabile con `tex: str` e `pdf: bytes`.
  - `Job`, con `id` (`uuid4().hex`), `document: Document | None` (vuoto finché il job non riesce) e
    `async def wait(self) -> bool`: aspetta la fine e dice se il job è riuscito. La fine è un
    `asyncio.Event`, così più collegamenti, anche tardivi, ricevono lo stesso esito.
  - `Jobs(compile_tex: Callable[[str], Awaitable[bytes]])`:
    - `start(tex: str) -> Job` registra il job, lo avvia con `asyncio.create_task` e ritorna subito.
      Va chiamato da codice asincrono. I task in corso si tengono in un insieme e ne escono alla fine,
      perché l'event loop non ne conserva un riferimento forte (commento breve);
    - `get(job_id: str) -> Job | None`.
  - Quando un job riesce: prende il suo `Document`, il job riuscito prima di lui esce dal registro e lui
    diventa l'ultimo. Così un job in corso o non riuscito non tocca il risultato precedente, e quello
    sostituito risulta inesistente.
  - Quando arriva `CompilerError` (da `compiler_client.py`, passo 1): `logger.warning` con id e causa;
    `document` resta vuoto. Il job non riuscito resta nel registro, senza contenuto, perché il suo
    flusso deve potersi chiudere senza eventi anche per chi si collega dopo.
  - La fine si segna in un `finally`: anche un errore imprevisto o un'interruzione chiude il flusso,
    e la pagina non resta in attesa.
  - Test, con una funzione finta al posto del compilatore e `asyncio.run`: `start` ritorna prima che il
    compilatore risponda (funzione ferma su un `asyncio.Event`); due job hanno id diversi; job riuscito
    con `tex` e `pdf` giusti; due `wait()`, uno durante e uno dopo, danno `True`; `CompilerError` dà
    `wait()` `False` e il job successivo riesce; un secondo job riuscito fa sparire il primo; un job in
    corso e uno non riuscito lasciano il primo; un errore imprevisto sblocca `wait()` con `False`;
    `get` di un id inesistente dà `None`.
- **Depends on.** 1

### 3. Aggiungere le richieste dei job all'API

- **What.** Esporre `POST /api/jobs` e `GET /api/jobs/{id}/events`, `/pdf`, `/tex`.
- **Where.** `pipeline/latex_pipeline/api.py`, `pipeline/tests/unit/test_api.py`.
- **How.**
  - `FIXED_TEX`: il contenuto di `pipeline/fixtures/document.tex`, letto all'avvio in UTF-8, con il
    percorso costruito come in `compiler/latex_compiler/api.py:9`.
  - Un'istanza `Jobs(CompilerClient(compiler_url()).compile)` nel modulo (passi 1 e 2), data agli
    endpoint con una dipendenza FastAPI `get_jobs`. I test la sostituiscono con
    `app.dependency_overrides[get_jobs]`.
  - Corpo della richiesta: `JobRequest` con `text: StrictStr` e `backend: Literal["local", "api"]`,
    entrambi obbligatori. `POST` risponde `202` con `{"id": job.id}` dopo `jobs.start(FIXED_TEX)`; testo
    e backend non si usano. Un testo vuoto è valido.
  - Richiesta malformata: `400` al posto del `422` di FastAPI, con un gestore di
    `RequestValidationError` uguale a quello di `compiler/latex_compiler/api.py:20-22`. Il commento di
    quel file parla del LaTeX che non compila: qui non vale, non copiarlo.
  - Due dipendenze danno il `404` (`HTTPException`): una cerca il job per id; l'altra, sopra la prima,
    chiede che `document` ci sia. `/events` usa la prima; `/pdf` e `/tex` la seconda. Il `404` di
    `/events` deve stare nella dipendenza, perché dentro il generatore la risposta è già iniziata.
  - `/events` usa il supporto SSE già in FastAPI (`fastapi.sse`), senza librerie nuove: un generatore
    asincrono con `response_class=EventSourceResponse`. Sul filo esce
    `event: succeeded\ndata: {}\n\n` (verificato). FastAPI manda anche un commento `: ping` ogni 15
    secondi: non è un evento e il browser lo ignora.
  - `/pdf`: `application/pdf`, header `Content-Disposition: inline`, i byte del compilatore. `/tex`:
    `text/plain`, a cui Starlette aggiunge `charset=utf-8`. Il nome dei file scaricati lo decide la
    pagina (passo 6).
  - Tutti gli endpoint nuovi sono `async def`: `start` vuole l'event loop. `GET /api/status` non cambia.
  - Test, con un compilatore finto che può riuscire, fallire o restare fermo: `202` e id diversi per
    `local`, `api` e testo vuoto; al compilatore arriva `FIXED_TEX`; `/events` dà i byte esatti qui
    sopra, due volte; `/pdf` e `/tex` con stato, header e contenuto, lettere accentate comprese; durante
    un job e dopo uno non riuscito `/pdf` e `/tex` danno `404` e quelli del job riuscito prima `200`;
    `/events` di un job non riuscito è vuoto, anche alla seconda richiesta; dopo un secondo job
    riuscito le tre richieste del primo danno `404`, come per un id inesistente; `400` per corpo
    vuoto, non JSON, senza `text`, `text` numero o `null`, senza `backend`, `backend` `altro`, e in
    quei casi il compilatore non è chiamato. Per i casi malformati, la forma è
    `compiler/tests/unit/test_api.py:22-41`. Per sbloccare il compilatore finto dal test si usa
    `client.portal.call(...)`, dopo `assert client.portal is not None` (lo chiede `ty`).
- **Snippet.**

  ```python
  @app.get("/api/jobs/{job_id}/events", response_class=EventSourceResponse)
  async def job_events(job: JobDep) -> AsyncIterator[ServerSentEvent]:
      if await job.wait():
          yield ServerSentEvent(event="succeeded", data={})
  ```

- **Depends on.** 1, 2

### 4. Far aspettare il compilatore alla pipeline

- **What.** Nel compose, avviare la pipeline solo quando il compilatore è pronto.
- **Where.** `compose.yaml`.
- **How.**
  - Al servizio `compiler` un `healthcheck` con `interval: 2s`, `timeout: 3s`, `retries: 15`, come
    quello della pipeline (`compose.yaml:19-27`). Il comando controlla solo che la porta 8000 accetti
    connessioni: il compilatore non ha una richiesta di stato, e un `POST /compile` ogni 2 secondi da
    m07 compilerebbe davvero. Uvicorn apre la porta solo dopo aver caricato l'applicazione.
  - Al servizio `pipeline` `depends_on` su `compiler` con `condition: service_healthy`, come già fa
    `web` con `pipeline` (`compose.yaml:10-12`).
  - Vale solo all'avvio: fermare `compiler` dopo non ferma la pipeline. `COMPILER_URL` non si imposta,
    basta il valore predefinito.
  - Controllo: `docker compose config` e poi, con Docker acceso, `docker compose up --build`:
    `docker compose ps` mostra `compiler` e `pipeline` come `healthy`.
- **Snippet.**

  ```yaml
      healthcheck:
        test:
          - CMD
          - python
          - -c
          - "import socket; socket.create_connection(('127.0.0.1', 8000), timeout=2)"
  ```

- **Depends on.** —

### 5. Scrivere le chiamate alla pipeline nella pagina

- **What.** Creare il modulo che crea un job, ne aspetta la fine e dà gli indirizzi dei file.
- **Where.** Nuovi `web/src/jobs.ts`, `web/tests/unit/test_jobs.ts` e l'aiuto per i test
  `web/tests/unit/fakePipeline.ts` (non inizia con `test_`, quindi Vitest non lo esegue come test).
- **How.**
  - `jobUrl(jobId: string, resource: "events" | "pdf" | "tex"): string` →
    `/api/jobs/<jobId>/<resource>`.
  - `runJob(text: string): Promise<string | null>`: l'id del job riuscito, oppure `null` se il PDF non
    arriva, per qualunque motivo. Non lancia mai eccezioni.
    - `fetch("/api/jobs")`, `POST`, `Content-Type: application/json`, corpo
      `{"text": text, "backend": "local"}`. Uno stato diverso da `202`, la rete assente o un corpo non
      leggibile danno `null`, senza aprire il flusso.
    - Poi un `EventSource` su `jobUrl(id, "events")`. `succeeded` → id; `error` → `null`. In entrambi i
      casi prima si chiama `close()`, perché altrimenti il browser si ricollega da solo (commento
      breve). `error` copre tutto: `404`, `502`, interruzione e chiusura senza `succeeded`.
  - Nessun limite di tempo nella pagina: lo mette la pipeline, 30 secondi (passo 1).
  - `fakePipeline.ts`: una classe `FakeEventSource` (estende `EventTarget`, ricorda `url`, se è stata
    chiusa e le istanze aperte); `stubPipeline()`, che con `vi.stubGlobal` sostituisce `fetch` (risponde
    `202` con `job-1`, `job-2`, ...) ed `EventSource` e restituisce la `fetch` finta;
    `emit("succeeded" | "error")`, che manda l'evento all'ultimo flusso aperto.
  - Test: metodo, indirizzo, header e corpo della richiesta; `succeeded` → id e flusso chiuso; `error` →
    `null` e flusso chiuso, un solo `EventSource` aperto; `502`, `fetch` che fallisce e `202` con corpo
    non JSON → `null` senza `EventSource`; i tre indirizzi di `jobUrl`.
- **Depends on.** — (per funzionare davvero serve il passo 3)

### 6. Mostrare l'allegato nello storico

- **What.** Aggiungere l'allegato ai tipi di riga e disegnarlo, con le azioni solo sull'ultimo.
- **Where.** Nuovi `web/src/Attachment.tsx`, `web/src/Attachment.css`,
  `web/tests/unit/test_Attachment.tsx`; `web/src/chat.ts:1-7`, `web/src/ChatLog.tsx`,
  `web/tests/unit/test_ChatLog.tsx`, `web/tests/unit/test_useChat.ts:23-25`.
- **How.**
  - `chat.ts`: `ChatLine` diventa l'unione di `TextLine` (la forma di oggi: `id`, `kind: LineKind`,
    `text`) e `AttachmentLine` (`id`, `kind: "attachment"`, `jobId: string`). Il nome `ChatLine` resta,
    così le firme di `useChat` e `ChatLog` non cambiano; `LineKind` non cambia.
  - `Attachment({ jobId, active })`: un riquadro con il nome `documento.pdf` e, solo se `active`, tre
    link in quest'ordine, con gli indirizzi di `jobUrl` (`web/src/jobs.ts`, passo 5):
    - `apri`: il PDF, `target="_blank"` e `rel="noopener"` (senza `rel` Biome dà errore);
    - `scarica PDF`: il PDF, `download="documento.pdf"`;
    - `scarica .tex`: il sorgente, `download="documento.tex"`.
    Classe `attachment`; senza azioni `attachment replaced`. Provato in Chrome: `download` vale anche
    con `Content-Disposition: inline`, e i file hanno i nomi giusti.
  - `Attachment.css`, importato dal componente:
    - `.attachment`: bordo `1px solid var(--button-border)`, `padding: 6px 8px`, margine come
      `.chat-line` (`0 0 0.35em`), `width: fit-content`, `max-width: 60%`, `box-sizing: border-box`
      (senza, bordo e padding superano il 60%);
    - `.attachment.replaced`: `color: var(--text-muted)`;
    - contenitore delle azioni: `display: flex`, `flex-wrap: wrap`, `gap: 8px`, `margin-top: 6px`;
    - i link hanno l'aspetto di `.prompt-actions button` (`web/src/PromptBar.css:51-68`): stesso
      padding, bordo, `--button-text`, `12px`, stessi `:hover` e `:focus-visible`; in più
      `text-decoration: none`.
  - `ChatLog.tsx`: disegna `Attachment` per le righe `attachment` e la `div` di oggi per le altre.
    `active` vale solo per l'ultimo allegato di `lines` (`lines.findLast(...)`): si ricava dalle righe,
    senza altro stato, quindi un invio non riuscito non toglie le azioni al precedente. Lo scorrimento in
    fondo c'è già e vale a ogni render (`ChatLog.tsx:8-13`).
  - `test_useChat.ts`: la funzione `shown` legge `line.text`, che un allegato non ha; per un allegato
    restituisce `["attachment", line.jobId]`.
  - Test: testo, ordine, `href`, `target`, `rel` e `download` dei link; senza `active` resta solo il nome,
    con la classe `replaced`; in `ChatLog`, con due allegati solo il secondo ha i link; con righe di
    testo dopo l'ultimo allegato le azioni restano; aggiungere un allegato porta `scrollTop` in fondo
    (forma: `test_ChatLog.tsx:41-49`).
- **Depends on.** 5

### 7. Collegare l'invio al job

- **What.** Sostituire la frase finta con il job, l'allegato o la riga di errore.
- **Where.** `web/src/chat.ts`, `web/src/useChat.ts`, `web/src/App.tsx:12`,
  `web/tests/unit/test_chat.ts`, `test_useChat.ts`, `test_App.tsx`, `test_ChatLog.tsx`.
- **How.**
  - `chat.ts`: si toglie `DEMO_REPLY`; nascono `DOCUMENT_READY` = `ecco il tuo documento:` e
    `JOB_FAILED` = `non sono riuscito a creare il documento: riprova.`. In `Reply` il caso
    `{ kind: "bot"; text }` diventa `{ kind: "job" }`, che `reply()` dà a ogni testo che non inizia con
    `/`. `GREETING`, `HELP` e la riga del comando sconosciuto non cambiano: sono definitivi.
  - `useChat.ts`, `send` (righe 60-76): la riga dell'utente compare subito e `busy` diventa `true`, come
    oggi. Nel caso `job`, `await runJob(text)` (`web/src/jobs.ts`, passo 5):
    - `null` → `typeLine("sys", JOB_FAILED)`;
    - un id → `typeLine("bot", DOCUMENT_READY)`, poi si aggiunge la riga `attachment` con quel `jobId`
      (tipo `AttachmentLine`, passo 6), intera.
    Poi `setBusy(false)`: la casella si riattiva e `PromptBar` le ridà il cursore
    (`web/src/PromptBar.tsx:26-30`). `/clear` svuota già tutte le righe, allegati compresi.
  - `App.tsx`, `focusTextBox`: `closest("button")` diventa `closest("a, button")`, così un clic su
    un'azione dell'allegato non sposta il cursore nella casella.
  - Test:
    - `test_chat.ts`: il test `any other text gets the demo reply` controlla `{ kind: "job" }`; si
      aggiungono i due testi esatti;
    - `test_useChat.ts`, con `stubPipeline` ed `emit` (passo 5): i due test che usano `DEMO_REPLY` (righe
      89-123) diventano: in attesa c'è solo la riga dell'utente e `busy` è `true`; dopo `succeeded` la
      riga del bot si scrive lettera per lettera e l'allegato compare solo a riga finita; con «Riduci
      movimento» è subito intera. Nuovi: `error` e `502` danno una sola riga `sys` e nessun allegato,
      lettera per lettera e intera con «Riduci movimento»; dopo un errore un nuovo invio riesce;
      `/clear` toglie un allegato;
    - `test_App.tsx`: `answers a message sent with the send button` segue il percorso vero fino
      all'allegato, con casella disattivata, secondo «invia» senza effetto, poi casella attiva con il
      cursore. Nuovi: un secondo invio riuscito lascia i link solo sul secondo allegato; un secondo
      invio non riuscito li lascia sul primo; un clic su `apri` lascia il cursore sul link; «stato»,
      «modello: locale» e «anteprima» non cambiano storico né casella. `makes no network request`
      vale solo per saluto, `/help`, `/ciao`, `/clear` e frecce, e controlla `fetch` ed `EventSource`.
      Gli altri test che inviano `ciao` o `uno\ndue` usano `stubPipeline` ed `emit`;
    - `test_ChatLog.tsx`: le righe 11 e 29 citano la frase finta: si sostituisce con
      `ecco il tuo documento:`.
- **Depends on.** 5, 6

### 8. Provare il sistema intero

- **What.** Controllare a mano, nel browser e con il compose, ciò che i test non coprono.
- **Where.** Nessun file; l'esito va nella descrizione della PR.
- **How.** Con Docker Desktop avviato, dalla radice, `docker compose up --build`; pagina su
  `http://127.0.0.1:8080`.
  - API, con `curl` su `http://127.0.0.1:8080/api/jobs`: AC-1, AC-2, AC-3, AC-4. `curl -N` mostra il
    flusso. I file si confrontano con `compiler/fixtures/document.pdf` e
    `pipeline/fixtures/document.tex`.
  - Pagina: AC-5, AC-6, AC-8, AC-11, AC-14. Le azioni si provano con il mouse e con Tab e Invio. La
    scheda Network resta aperta: una sola richiesta a `/events` per job (AC-7).
  - Guasti: `docker compose stop compiler`, invio, `docker compose start compiler`, invio (AC-9);
    `docker compose stop pipeline`, invio (AC-10). La riga di errore può arrivare dopo qualche secondo,
    il tempo che la connessione fallisca.
  - Finestra larga 400 px (AC-12), solo dopo che la correzione dell'Override 8 è su `main` e `main` è
    nel branch di m03. Se non c'è ancora, AC-12 resta da fare e si dice nella PR.
- **Depends on.** 3, 4, 7

## Acceptance criteria

Con il sistema avviato da `docker compose up --build`:

- [ ] AC-1 `POST /api/jobs` con `{"text": "ciao", "backend": "local"}` risponde `202` con un `id`; lo
      stesso con `"backend": "api"` e con `"text": ""`. Due richieste danno due `id` diversi.
      → passi 2, 3
- [ ] AC-2 `GET /api/jobs/{id}/events` manda un solo evento `succeeded` con dati `{}` e si chiude; una
      seconda richiesta, a job concluso, dà lo stesso risultato. → passi 2, 3
- [ ] AC-3 `/pdf` risponde `200`, `application/pdf`, `inline`, con gli stessi byte di
      `compiler/fixtures/document.pdf`; `/tex` risponde `200` con lo stesso contenuto di
      `pipeline/fixtures/document.tex`, lettere accentate comprese. → passi 1, 3
- [ ] AC-4 Dopo un secondo job riuscito, `/pdf`, `/tex` ed `/events` del primo rispondono `404`; lo
      stesso per un `id` inesistente. → passi 2, 3
- [ ] AC-5 Dal browser, inviato `ciao`: compaiono `❯ ciao`, poi `λ ecco il tuo documento:`, poi il
      riquadro con `documento.pdf` e le azioni `apri`, `scarica PDF`, `scarica .tex`. La pagina non si
      ricarica, la casella si riattiva e ha il cursore. → passi 5, 6, 7
      (manual — leave unticked, report as pending)
- [ ] AC-6 `apri` mostra il PDF in una nuova scheda; `scarica PDF` scarica `documento.pdf`, che si
      apre; `scarica .tex` scarica `documento.tex`, uguale a quello della pipeline. Le tre azioni si
      raggiungono e si attivano anche da tastiera, e un clic su un'azione non sposta il cursore nella
      casella. → passi 3, 6, 7 (manual — leave unticked, report as pending)
- [ ] AC-7 Nella scheda Network, dopo `succeeded` e dopo un errore, non partono altre richieste verso
      `/events` di quel job. → passo 5 (manual — leave unticked, report as pending)
- [ ] AC-8 Dopo un secondo invio riuscito, il primo riquadro mostra solo `documento.pdf` in colore
      attenuato e il secondo ha le tre azioni. → passi 6, 7
      (manual — leave unticked, report as pending)
- [ ] AC-9 Fermato il container `compiler` dopo un primo invio riuscito, un nuovo invio mostra
      `non sono riuscito a creare il documento: riprova.` una sola volta, senza un nuovo riquadro; la
      casella si riattiva e le azioni del primo riquadro funzionano ancora. Riavviato `compiler`, un
      nuovo invio riesce senza ricaricare la pagina. → passi 1, 2, 5, 7
      (manual — leave unticked, report as pending)
- [ ] AC-10 Fermato il container `pipeline`, un invio mostra la stessa riga di errore e la casella si
      riattiva. → passi 5, 7 (manual — leave unticked, report as pending)

Con la finestra del browser e i test:

- [ ] AC-11 Con «Riduci movimento» acceso, la riga `ecco il tuo documento:` e la riga di errore
      compaiono subito intere; altrimenti lettera per lettera. Il riquadro compare sempre intero.
      → passo 7
- [ ] AC-12 Con la finestra larga 400 px il riquadro sta nel 60% dello storico e le tre azioni restano
      visibili e usabili. → passo 6, Override 8 (manual — leave unticked, report as pending)
- [ ] AC-13 `/help`, `/clear`, `/ciao` e il saluto mostrano gli stessi testi di prima e non fanno
      richieste di rete; `/clear` toglie anche gli allegati. → passo 7
- [ ] AC-14 «stato», «modello: locale» e «anteprima» non cambiano lo storico né la casella. → passo 7
- [x] AC-15 `POST /api/jobs` risponde `400` con corpo vuoto, corpo non JSON, senza `text`, con `text`
      non testuale, senza `backend`, con `backend` `altro`. → passo 3
- [x] AC-16 Durante un job e dopo un job non riuscito, `/pdf` e `/tex` di quel job rispondono `404`, e
      quelli dell'ultimo job riuscito rispondono ancora `200`. Il flusso `/events` di un job non
      riuscito si chiude senza eventi. → passi 2, 3
- [ ] AC-17 La frase finta di m02 non c'è più:
      `git grep -n -i -e "demo" -- web ':!web/package-lock.json'` non trova nulla, senza eccezioni. Al
      commit `69d1c7b` trova 17 righe: le 15 dei requisiti, con `DEMO_REPLY` e `solo una demo`, e i
      nomi di due test con `demo reply`. → passo 7
- [ ] AC-18 `web/package.json` non ha pacchetti nuovi:
      `git diff main -- web/package.json web/package-lock.json` è vuoto. → passi 5, 6, 7
- [ ] AC-19 In `pipeline/` passano `uv run pytest`, `uv run ruff check .`,
      `uv run ruff format --check .` e `uv run ty check`; in `web/` passano `npm run check`,
      `npm run test`, `npm run typecheck` e `npm run build`. Coverage almeno al 90% in entrambe.
      → passi 1, 2, 3, 5, 6, 7
- [ ] AC-20 Con `docker compose up --build` la pipeline parte solo quando `compiler` è `healthy`, e
      `docker compose ps` mostra entrambi come `healthy` (Override 3). → passo 4
      (manual — leave unticked, report as pending)

## Decisions log

Quando una decisione presa durante il lavoro si discosta da questo piano o lo estende, aggiungere una
riga, con la decisione e il suo perché, a `DECISIONS.md` accanto a questo piano, nel momento in cui la
decisione è presa.

## Tasks

Ogni gruppo è un branch `m03-gK-slug` e una PR nel branch della milestone; ogni task è un commit su
quel branch.

### Group 1 — La pipeline crea i job e restituisce PDF e `.tex`

- *Depends on* nothing
- *Try it* dalla radice, `docker compose up --build`; poi, con `curl` su
  `http://127.0.0.1:8080/api/jobs`, un `POST` con `{"text": "ciao", "backend": "local"}` e, con l'`id`
  ricevuto, `/events` (`curl -N`), `/pdf` e `/tex`. La pagina mostra ancora la frase finta: cambia nel
  gruppo 2.

- [x] **1.1 Scrivere il client verso il compilatore** — passo 1
  - *Done when* `test_compiler_client.py` copre i casi del passo 1; `httpx` è in `dependencies` e nel
    lock cambiano solo le sue righe; da `pipeline/`, `uv run pytest`, `uv run ruff check .`,
    `uv run ruff format --check .` e `uv run ty check` passano.
  - *Satisfies* AC-3, AC-9, AC-19
  - *Commit* `feat(pipeline): add compiler client`

- [x] **1.2 Scrivere il gestore dei job** — passo 2
  - *Done when* `test_jobs.py` copre i casi del passo 2; da `pipeline/`, `uv run pytest`,
    `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check` passano.
  - *Satisfies* AC-1, AC-2, AC-4, AC-9, AC-16, AC-19
  - *Commit* `feat(pipeline): add job manager`

- [x] **1.3 Aggiungere le richieste dei job all'API** — passo 3
  - *Done when* `test_api.py` copre i casi del passo 3; da `pipeline/`, `uv run pytest`,
    `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check` passano.
  - *Satisfies* AC-1, AC-2, AC-3, AC-4, AC-6, AC-15, AC-16, AC-19
  - *Commit* `feat(pipeline): add job endpoints`

- [x] **1.4 Far aspettare il compilatore alla pipeline** — passo 4
  - *Done when* `docker compose config` è valido; con `docker compose up --build`, `docker compose ps`
    mostra `compiler` e `pipeline` come `healthy` e le richieste del *Try it* rispondono come in AC-1,
    AC-2 e AC-3.
  - *Satisfies* AC-20
  - *Commit* `feat(repo): wait for compiler before starting pipeline`

### Group 2 — L'allegato nella chat

- *Depends on* Group 1

- [x] **2.1 Scrivere le chiamate della pagina alla pipeline** — passo 5
  - *Done when* `test_jobs.ts` copre i casi del passo 5; da `web/`, `npm run check`, `npm run test`,
    `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-5, AC-7, AC-9, AC-10, AC-18, AC-19
  - *Commit* `feat(web): add pipeline job client`

- [ ] **2.2 Mostrare l'allegato nello storico** — passo 6
  - *Done when* `test_Attachment.tsx` e i nuovi test di `test_ChatLog.tsx` coprono i casi del passo 6;
    da `web/`, `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-5, AC-6, AC-8, AC-12, AC-18, AC-19
  - *Commit* `feat(web): add pdf attachment to chat log`

- [ ] **2.3 Collegare l'invio al job e provare il sistema intero** — passi 7–8
  - *Done when* i test del passo 7 passano insieme agli altri; da `web/`, `npm run check`,
    `npm run test`, `npm run typecheck` e `npm run build` passano; la ricerca di AC-17 non trova nulla;
    le prove del passo 8 sono fatte, quelle nel browser dall'utente, e il loro esito è nella
    descrizione della PR. Se la correzione dell'Override 8 non è ancora nel branch di m03, AC-12 resta
    da fare e la PR lo dice.
  - *Satisfies* AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13,
    AC-14, AC-17, AC-18, AC-19
  - *Commit* `feat(web): send messages to pipeline and show the pdf`
