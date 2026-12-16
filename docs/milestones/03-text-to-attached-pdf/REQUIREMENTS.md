# m03 Dal testo al PDF allegato: requisiti

## Context

Terza milestone dello **Skeleton** (`docs/skeleton/ROADMAP.md`, m03), in `pipeline` e `web`:
l'utente invia un testo e riceve in chat un PDF allegato, che può aprire e scaricare insieme al
`.tex`. La pipeline è in **modalità *pass***: ignora il testo e il documento è sempre quello fisso di
m01. Dipende da m01 e m02, chiuse. La usano m04 (end-to-end), m05 (conversione), m07, m08 e m10.

Fuori scope: conversione del testo e test mode (m05); scelta del modello (m06); compilazione vera
(m07); stati intermedi, evento `failed`, cause del fallimento, limiti sul testo, modello occupato e
`409` (m08); annulla e rigenera, `DELETE /api/jobs/{id}` (m09); finestra di anteprima e vista del
sorgente (m10); end-to-end automatici (m04); allegati che sopravvivono al ricaricamento della pagina.

## Verified codebase facts

Letti al commit `69d1c7b`, il 2026-12-16; il codice può essere cambiato da allora. I fatti su m05
vengono dal branch `origin/m05-fake-llm` al commit `fce4499`, non ancora in `main`.

- `pipeline/latex_pipeline/api.py` ha solo `GET /api/status`, che risponde `{"status": "ok"}`. Non
  esistono `jobs.py` né `compiler_client.py`, e `COMPILER_URL` compare solo nei documenti.
- `pipeline/fixtures/document.tex` è il `.tex` fisso, in UTF-8 con lettere accentate. L'immagine
  della pipeline lo contiene già (`pipeline/Dockerfile`), ma nessun codice lo legge.
- `compiler/latex_compiler/api.py`: `POST /compile` con `{"tex": "..."}` risponde `200` con i byte di
  `compiler/fixtures/document.pdf`, qualunque sia il testo. Per una richiesta malformata risponde
  `400` al posto del `422` predefinito di FastAPI (`reject_malformed_request`, righe 20-22).
- `httpx` è tra le dipendenze `dev` di `pipeline/pyproject.toml`, non tra quelle di esecuzione, e non
  entra nell'immagine. `ROADMAP.md`, m01: «FastAPI, Uvicorn e httpx sono dipendenze già approvate».
- `compose.yaml`: `web` aspetta che la pipeline sia pronta; la pipeline non aspetta il compilatore.
- `web/nginx.conf` inoltra `/api/` alla pipeline, senza impostazioni su buffering e tempi massimi.
- `web/src/` non fa chiamate di rete. `web/src/chat.ts`: `GREETING`, `HELP`, `DEMO_REPLY` e la
  funzione `reply()`, che riconosce i comandi e dà a ogni altro testo la frase finta `DEMO_REPLY`.
- `web/src/useChat.ts`: `send()` aggiunge la riga dell'utente, tiene `busy` a `true` fino alla fine
  della risposta e scrive le righe con `typeLine()`, che rispetta «Riduci movimento». Una riga è
  `ChatLine`, con `id`, `kind` (`user`, `bot`, `sys`) e `text`: non prevede un allegato.
- `web/src/App.tsx`, `focusTextBox` (riga 10 circa): un clic nell'area della chat mette il cursore
  nella casella, tranne se è su un elemento `button` o se lascia del testo selezionato.
- `web/src/ChatLog.css`: ogni riga occupa al massimo il 60% della larghezza. Colori e bordi dei
  pulsanti sono in `web/src/PromptBar.css` (`.prompt-actions button`) e `web/src/App.css`.
- `docs/skeleton/chat-mockup.html` non disegna un allegato.
- `web/tests/unit/test_App.tsx`, test `makes no network request`: controlla che la chat non faccia
  richieste di rete, regola che in m03 vale solo per saluto e comandi.
- m05 (`docs/milestones/05-fake-llm/REQUIREMENTS.md` sul suo branch) accetta un testo vuoto e ne fa
  un documento vuoto; sostituirà il `.tex` fisso del job e lascerà il PDF fisso.

## Requirements

### Richieste della pipeline

1. `POST /api/jobs` con corpo `{"text": "<testo>", "backend": "local"}` crea un job e risponde subito
   `202` con `{"id": "<identificativo>"}`, senza aspettare il PDF. Ogni job ha un identificativo
   diverso. `backend` vale `local` o `api`: sono accettati entrambi e non cambiano nulla. (Roadmap,
   Architecture)
2. Il contenuto di `text` è ignorato; anche un testo vuoto crea un job. (Roadmap; coerente con m05)
3. Una richiesta malformata risponde `400` e non crea un job: corpo vuoto o non JSON, `text` mancante
   o non testuale, `backend` mancante o diverso da `local` e `api`. È la stessa regola di
   `compiler/latex_compiler/api.py:18-22`. (Architecture per i campi; analogia con il compilatore per
   il codice)
4. Per ogni job la pipeline manda al compilatore il contenuto di `pipeline/fixtures/document.tex` e
   conserva il PDF ricevuto insieme a quel `.tex`. Il job è **riuscito** quando ha il PDF. L'indirizzo
   del compilatore viene dalla variabile d'ambiente `COMPILER_URL`, predefinito
   `http://compiler:8000`. (Roadmap, Architecture)
5. `GET /api/jobs/{id}/events` è un flusso SSE (`text/event-stream`). Quando il job riesce manda un
   solo evento, di nome `succeeded` e con dati `{}`, poi si chiude. Chi si collega a un job già
   riuscito, il cui risultato è ancora conservato, riceve subito lo stesso evento e la chiusura.
   (Roadmap)
6. Se il job non ottiene il PDF (compilatore irraggiungibile, oppure una risposta diversa da `200`
   con un PDF), il flusso si chiude senza eventi, anche per chi si collega dopo. Il nome `failed`
   resta riservato a m08. La pipeline continua a funzionare e accetta altri job. (Grilling)
7. Per il job riuscito il cui risultato è conservato (Roadmap, Architecture):
   - `GET /api/jobs/{id}/pdf` risponde `200`, tipo `application/pdf`, mostrabile nel browser
     (`inline`), con gli stessi byte ricevuti dal compilatore;
   - `GET /api/jobs/{id}/tex` risponde `200`, come testo UTF-8, con lo stesso contenuto mandato al
     compilatore.
8. La pipeline conserva in memoria solo il risultato dell'ultimo job riuscito. Il risultato
   precedente resta disponibile finché un nuovo job non riesce: un job in corso o non riuscito non lo
   cancella. (Grilling)
9. `/pdf` e `/tex` rispondono `404` per un job in corso, non riuscito, sostituito da uno più recente
   o inesistente. `/events` risponde `404` per un job inesistente o sostituito. (Roadmap per il job
   precedente; gli altri casi per analogia)

### Invio dalla pagina

10. Un testo inviato che non inizia con `/` compare subito nello storico come riga dell'utente e crea
    un job con quel testo e `backend` `local`. La frase finta di m02 (`per ora è solo una demo: la
    conversione in LaTeX non è ancora collegata.`) non compare più. (Roadmap)
11. Dall'invio fino alla comparsa dell'allegato, o della riga di errore del requisito 19, la casella
    di testo è disattivata e non parte un secondo invio. Poi si riattiva e riceve il cursore, come in
    m02. (Grilling; `web/src/useChat.ts`, `send`)
12. La pagina sa che il job è riuscito dall'evento `succeeded`, senza ricaricarsi, e poi non si
    ricollega più al flusso di quel job: né dopo `succeeded`, né dopo un errore. (Roadmap)
13. `/help`, `/clear` e i comandi sconosciuti si comportano come in m02 e non fanno richieste di rete;
    lo stesso vale per il saluto. `/clear` toglie dallo storico anche gli allegati. (Grilling)

### Allegato

14. Quando il job riesce, lo storico mostra, sul lato sinistro (Roadmap, Grilling):
    - una riga del bot, `ecco il tuo documento:`, scritta lettera per lettera (subito intera con
      «Riduci movimento»), come le altre righe del bot;
    - poi l'allegato, che compare subito intero: un riquadro con il nome `documento.pdf` e sotto tre
      azioni, `apri`, `scarica PDF`, `scarica .tex`, in quest'ordine.

    ```
    λ ecco il tuo documento:
    ┌─────────────────────────────────────┐
    │ documento.pdf                       │
    │ [apri] [scarica PDF] [scarica .tex] │
    └─────────────────────────────────────┘
    ```

15. Il riquadro usa i colori e i bordi dei pulsanti già presenti nella pagina
    (`web/src/PromptBar.css`, `.prompt-actions button`). Occupa al massimo il 60% della larghezza
    dello storico, come ogni riga; se non c'è spazio, le azioni vanno a capo dentro il riquadro. Lo
    storico scorre fino a mostrarlo. (Grilling)
16. Le azioni (Roadmap, Grilling):
    - `apri` mostra il PDF in una nuova scheda; la chat resta aperta com'è;
    - `scarica PDF` scarica il PDF con il nome `documento.pdf`;
    - `scarica .tex` scarica il sorgente con il nome `documento.tex`.

    Si usano con il mouse e con la tastiera. Un clic su un'azione non sposta il cursore nella casella
    di testo, come per gli altri pulsanti.
17. Le azioni stanno solo sull'ultimo allegato. Quando compare un nuovo allegato, quello precedente
    perde le tre azioni e conserva solo il nome `documento.pdf`, in colore attenuato. Se il nuovo
    invio non riesce, l'allegato precedente conserva le azioni, che continuano a funzionare.
    (Roadmap, Grilling)
18. «anteprima», «stato» e «modello: locale» restano senza effetto. (Roadmap)

### Quando il PDF non arriva

19. Se il PDF non arriva, per qualunque motivo, lo storico mostra una sola riga di sistema, `non sono
    riuscito a creare il documento: riprova.`, scritta come le altre righe di sistema, e nessun
    allegato. Non si distinguono le cause. Vale almeno quando (Grilling):
    - la creazione del job non riesce: rete assente o risposta diversa da `202`, per esempio il `502`
      di `web` senza la pipeline;
    - il flusso degli eventi risponde con un errore, si interrompe o si chiude senza `succeeded`.

### Testi

20. Il saluto, `/help` e la riga del comando sconosciuto conservano i testi di oggi in
    `web/src/chat.ts` (`GREETING`, `HELP`, `reply()`), che diventano definitivi. (Grilling)

### Qualità

21. Ogni comportamento dei requisiti 1-19 che non dipende dal browser vero ha il suo unit test, con
    pipeline e compilatore simulati: nessun test usa la rete. Coverage almeno al 90% in `pipeline` e
    in `web`. (Roadmap, AGENTS.md)
22. Nessuna libreria nuova per l'allegato. (Roadmap)
23. Passano i controlli di `AGENTS.md`, «Comandi», per `pipeline` e per `web`. (AGENTS.md)

## Deviations

| Documento | Cosa dice | Requisito | Motivo |
|---|---|---|---|
| `ROADMAP.md`, m03 | «Niente gestione degli errori» | requisiti 6 e 19: il flusso si chiude senza eventi e la pagina mostra una riga generica | decisione dell'utente: durante l'attesa la casella è disattivata, e senza gestione resterebbe bloccata fino al ricaricamento della pagina. Le cause restano in m08 |
| `ROADMAP.md`, m03 | «Si conserva solo l'ultimo risultato: per un job precedente `/pdf` e `/tex` rispondono `404`» | requisito 8: il risultato precedente resta finché un nuovo job non riesce | decisione dell'utente: se il secondo invio non riesce, il primo documento si può ancora scaricare |
| `ARCHITECTURE.md`, «Pagina e pipeline» | «La pipeline conserva in memoria solo il risultato dell'ultimo job» | requisito 8: dell'ultimo job riuscito | come sopra |
| `ARCHITECTURE.md`, «Pagina e pipeline» | nessun codice per le richieste malformate e per i job inesistenti | requisiti 3 e 9: `400` e `404` | stessa regola del compilatore; per il `404`, stessa risposta che la roadmap dà per il job precedente |
| `ROADMAP.md`, m03 | un messaggio del bot con nome del file e tre azioni | requisito 14: prima del riquadro c'è la riga `ecco il tuo documento:` | decisione dell'utente |
| `ROADMAP.md`, m03, «Domande» | i testi di `web/src/chat.ts` sono provvisori | requisito 20: diventano definitivi | decisione dell'utente, sapendo che il saluto promette già la conversione in LaTeX, che arriva dopo m03 |
| `docs/milestones/02-chat-in-page/REQUIREMENTS.md`, requisiti 10 e 12 | risposta finta; nessuna chiamata di rete | requisiti 10 e 13: l'invio crea un job; senza rete restano saluto e comandi | è lo scopo della milestone |

## Open questions

- **Non bloccante.** Quanto aspetta la pipeline un compilatore che accetta la richiesta ma non
  risponde? Risposta provvisoria: 30 secondi, poi il job non è riuscito (requisito 6). Non blocca
  perché il compilatore di oggi risponde subito con un file fisso, e cambiare il valore non cambia
  il piano; m07 lo rivede con la compilazione vera.
- **Non bloccante.** Se si invia un testo prima che il compilatore sia pronto, subito dopo l'avvio
  del compose? Risposta provvisoria: compare la riga di errore del requisito 19 e si riprova. Non
  blocca perché la pagina impiega già qualche secondo per loader e saluto.
- **Non bloccante.** Il client verso il compilatore resta su `httpx` o passa a `httpx2`? Starlette
  dichiara deprecato `httpx` nel `TestClient`. Risposta provvisoria: resta `httpx`, già approvata;
  `httpx2` richiede l'approvazione dell'utente. Non blocca perché il comportamento non cambia: lo
  conferma il Plan.

## Acceptance criteria

Con il sistema avviato da `docker compose up --build`:

- [ ] `POST /api/jobs` con `{"text": "ciao", "backend": "local"}` risponde `202` con un `id`; lo
      stesso con `"backend": "api"` e con `"text": ""`. Due richieste danno due `id` diversi.
- [ ] `GET /api/jobs/{id}/events` manda un solo evento `succeeded` con dati `{}` e si chiude; una
      seconda richiesta, a job concluso, dà lo stesso risultato.
- [ ] `/pdf` risponde `200`, `application/pdf`, `inline`, con gli stessi byte di
      `compiler/fixtures/document.pdf`; `/tex` risponde `200` con lo stesso contenuto di
      `pipeline/fixtures/document.tex`, lettere accentate comprese.
- [ ] Dopo un secondo job riuscito, `/pdf`, `/tex` ed `/events` del primo rispondono `404`; lo stesso
      per un `id` inesistente.
- [ ] Dal browser, inviato `ciao`: compaiono `❯ ciao`, poi `λ ecco il tuo documento:`, poi il riquadro
      con `documento.pdf` e le azioni `apri`, `scarica PDF`, `scarica .tex`. La pagina non si
      ricarica, la casella si riattiva e ha il cursore.
- [ ] `apri` mostra il PDF in una nuova scheda; `scarica PDF` scarica `documento.pdf`, che si apre;
      `scarica .tex` scarica `documento.tex`, uguale a quello della pipeline. Le tre azioni si
      raggiungono e si attivano anche da tastiera.
- [ ] Nella scheda Network, dopo `succeeded` e dopo un errore, non partono altre richieste verso
      `/events` di quel job.
- [ ] Dopo un secondo invio riuscito, il primo riquadro mostra solo `documento.pdf` in colore
      attenuato e il secondo ha le tre azioni.
- [ ] Fermato il container `compiler` dopo un primo invio riuscito, un nuovo invio mostra `non sono
      riuscito a creare il documento: riprova.` una sola volta, senza un nuovo riquadro; la casella
      si riattiva e le azioni del primo riquadro funzionano ancora. Riavviato `compiler`, un nuovo
      invio riesce senza ricaricare la pagina.
- [ ] Fermato il container `pipeline`, un invio mostra la stessa riga di errore e la casella si
      riattiva.

Con la finestra del browser e i test:

- [ ] Con «Riduci movimento» acceso, la riga `ecco il tuo documento:` e la riga di errore compaiono
      subito intere; altrimenti lettera per lettera. Il riquadro compare sempre intero.
- [ ] Con la finestra larga 400 px il riquadro sta nel 60% dello storico e le tre azioni restano
      visibili e usabili.
- [ ] `/help`, `/clear`, `/ciao` e il saluto mostrano gli stessi testi di prima e non fanno richieste
      di rete; `/clear` toglie anche gli allegati.
- [ ] «stato», «modello: locale» e «anteprima» non cambiano lo storico né la casella.
- [ ] `POST /api/jobs` risponde `400` con corpo vuoto, corpo non JSON, senza `text`, con `text` non
      testuale, senza `backend`, con `backend` `altro`.
- [ ] Durante un job e dopo un job non riuscito, `/pdf` e `/tex` di quel job rispondono `404`, e
      quelli dell'ultimo job riuscito rispondono ancora `200`. Il flusso `/events` di un job non
      riuscito si chiude senza eventi.
- [ ] La frase finta di m02 non c'è più: `git grep -n -w -e "DEMO_REPLY" -e "solo una demo" -- web`
      non trova nulla, senza eccezioni. Al commit `69d1c7b` trova 15 righe, in `web/src/chat.ts`,
      `test_App.tsx`, `test_ChatLog.tsx`, `test_chat.ts` e `test_useChat.ts`.
- [ ] `web/package.json` non ha pacchetti nuovi.
- [ ] In `pipeline/` passano `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` e
      `uv run ty check`; in `web/` passano `npm run check`, `npm run test`, `npm run typecheck` e
      `npm run build`. Coverage almeno al 90% in entrambe.
