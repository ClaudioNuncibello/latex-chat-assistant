# Architettura

Tre componenti nostre, ognuna in un container Docker: `web` serve la pagina chat, `pipeline`
converte il testo in `.tex` con un modello linguistico (LLM), `compiler` compila il `.tex` in PDF in
un ambiente isolato. Oggi il compose avvia `web`, `pipeline` e `compiler`: il compilatore compila
davvero il `.tex` che riceve, la pipeline non converte ancora il testo.

## Componenti

```
 browser ──HTTP──► web ──HTTP──► pipeline ──HTTP──► compiler
                  (pagina)         │   │            (TeX Live, senza rete)
                                   │   └──HTTPS──► API OpenAI
                                   └──HTTP──► ollama (modello locale)
```

| Componente | Cosa fa | Cosa non fa | Oggi |
|---|---|---|---|
| `web` | serve la pagina chat; inoltra le richieste del browser alla pipeline e le risposte al browser | non converte, non valida, non compila; non parla né con l'LLM né con il compilatore | chat che chiama la pipeline e mostra il PDF come allegato; inoltra `/api/*` alla pipeline |
| `pipeline` | divide il testo in blocchi, chiede all'LLM la conversione un blocco alla volta, controlla il risultato, monta il `.tex`, lo manda al compilatore, tiene lo stato del job | non serve la pagina; non compila | risponde a `GET /api/status`, con `{"status": "ok"}`, a `POST /api/jobs` e a `GET /api/jobs/{id}/events`, `/pdf` e `/tex`; ignora il testo e manda al compilatore un `.tex` fisso |
| `compiler` | compila il `.tex` in un ambiente isolato e restituisce il PDF o l'errore | non conosce né la pagina né l'LLM; non ha rete | `POST /compile` compila con `pdflatex` il `.tex` ricevuto e restituisce il PDF; `422` con gli errori di LaTeX se la compilazione fallisce; `400` per una richiesta malformata |
| `ollama` | server del modello locale, immagine ufficiale `ollama/ollama`, modelli in un volume | nessun codice nostro | non esiste |

Il client verso l'LLM non è una componente: è un modulo della pipeline. `ollama` è un container di
terzi.

Un file compose in radice, `compose.yaml`, avvia l'insieme. Reti Docker:

- `web` raggiunge solo la pipeline, sulla rete `frontend`;
- la pipeline raggiunge `compiler`, `ollama` e, solo per il backend API, internet in uscita;
- `compiler` sta nella rete `backend`, interna e senza accesso a internet, condivisa con la
  pipeline.

Nel compose `web` parte solo quando la pipeline risponde a `GET /api/status`, controllato
dall'healthcheck della pipeline. A sua volta la pipeline parte solo quando il compilatore accetta
connessioni sulla porta 8000: se il compilatore non parte, non parte neanche la pagina.

Solo `web` pubblica una porta, e solo su `127.0.0.1`: il sistema è per uso locale, un utente alla
volta, senza login.

## Flusso di una richiesta

1. L'utente scrive il testo, sceglie il backend e invia.
2. La pagina manda il testo alla pipeline, attraverso `web`. La pipeline risponde subito con
   l'identificativo del job: la richiesta è asincrona.
3. La pipeline divide il testo in blocchi (paragrafi, titoli, elenchi).
4. Per ogni blocco chiede la conversione all'LLM, controlla la risposta e tiene il frammento LaTeX.
5. La pipeline monta i frammenti nel preambolo fisso e ottiene il `.tex`.
6. La pipeline manda il `.tex` al compilatore, che restituisce il PDF.
7. La pagina riceve lo stato del job durante tutto il percorso; alla fine mostra il PDF e permette
   di scaricare PDF e `.tex`.

## Come parlano le componenti

### Pagina e pipeline

HTTP. Lo stato del job arriva alla pagina con **SSE** (Server-Sent Events: il server manda
aggiornamenti sulla stessa connessione HTTP), senza WebSocket né polling. Un job alla volta.

nginx, dentro `web`, inoltra `/api/*` alla pipeline: il browser parla con un solo indirizzo e la
pipeline resta sulla rete Docker. nginx cerca il nome `pipeline` a ogni richiesta, con il DNS di
Docker, così `web` si avvia anche da sola; senza la pipeline, `/api/*` risponde `502`.

La pipeline ascolta sulla porta 8000, raggiungibile solo dalla rete Docker.

| Richiesta | Scopo |
|---|---|
| `GET /api/status` | modello libero o occupato, backend disponibili, test mode acceso o no |
| `POST /api/jobs` | nuovo job, con corpo `{"text": "...", "backend": "local"}` (`backend` vale `local` o `api`); risponde `202` `{"id": "..."}` |
| `GET /api/jobs/{id}/events` | flusso SSE con lo stato e il progresso per blocco |
| `DELETE /api/jobs/{id}` | annulla il job |
| `GET /api/jobs/{id}/pdf` | il PDF, `application/pdf`, mostrabile nel browser (`inline`) |
| `GET /api/jobs/{id}/tex` | il sorgente `.tex`, come testo |

La pipeline conserva in memoria solo il risultato dell'ultimo job riuscito: un job in corso o non
riuscito non lo cancella. Una richiesta malformata riceve `400`; un job inesistente, sostituito o,
per `/pdf` e `/tex`, senza documento riceve `404`.

Oggi il flusso degli eventi manda solo `succeeded`, oppure si chiude senza eventi se il job non
ottiene il PDF. Limite accettato: se la pagina non viene a sapere che un job è riuscito (connessione
caduta, due schede aperte, pipeline riavviata), le azioni dell'allegato precedente restano visibili
ma rispondono `404`.

### Pipeline e compilatore

Il compilatore è un servizio HTTP sempre acceso (ADR 0001): la pipeline invia il `.tex` e riceve il
PDF oppure l'errore.

| Richiesta | Corpo | Risposta |
|---|---|---|
| `POST /compile` | `{"tex": "..."}` | `200` `application/pdf`; `400` per una richiesta malformata; `422` `{"detail": "<testo>"}` se la compilazione fallisce |

Porta 8000, raggiungibile solo dalla rete Docker. La pipeline legge l'indirizzo dalla variabile
d'ambiente `COMPILER_URL`, predefinito `http://compiler:8000`. Aspetta la risposta al massimo 30
secondi per l'intera chiamata, poi il job non è riuscito; il compilatore ferma una compilazione
prima, dopo 10 secondi.

Il `detail` del `422` contiene solo i messaggi di errore di LaTeX, uno per riga, con il numero di
riga del sorgente quando c'è (`line 16: Undefined control sequence.`): i primi, fino a 2000
caratteri, mai il log completo. Due testi sono fissi: `compilation stopped: time limit of 10 s
exceeded` per il tempo scaduto e `compilation failed without a LaTeX error message` quando non c'è
nessun messaggio da riportare. La pipeline scrive il `detail` nel log del job non riuscito, con gli
errori uniti da ` | `, così un documento non può creare righe di log false.

### Pipeline e LLM

- Il client sta dentro la pipeline, dietro un'unica interfaccia, `LlmClient`.
- L'LLM produce solo il corpo del documento, un blocco alla volta, in JSON con schema; il preambolo
  è fisso e l'LLM non lo vede (ADR 0002).
- Backend locale: il container `ollama`. Backend API: l'SDK ufficiale `openai`, dipendenza già
  approvata, da aggiungere con il codice che la usa.

## `web`

| Parte | Scelta |
|---|---|
| Pagina | React e TypeScript, costruita con Vite |
| Server | nginx, immagine `nginxinc/nginx-unprivileged` (utente non privilegiato, porta 8080) |
| Pacchetti | npm, progetto autonomo in `web/` |
| Unit test | Vitest con jsdom |
| Lint e formattazione | Biome |

- La logica dell'interfaccia sta nel browser: in `web` non c'è codice lato server scritto da noi.
- `web/Dockerfile` ha due fasi: Node 24 installa i pacchetti e costruisce la pagina, poi l'immagine
  finale riceve solo nginx e i file statici. Il contesto di build è `web/`; `web/.dockerignore`
  esclude pacchetti, file generati, test e file `.env`.
- Cartelle: `web/src/` per il codice React, `web/tests/unit/` per i suoi test, `web/public/` per i
  file che Vite copia nella build senza elaborarli.

### Animazioni

Il codice delle animazioni sta in `web/public/animations/`, separato dal codice React: HTML e
JavaScript semplice. È solo decorativo, tranne un evento del loader da cui dipende la chat.

- `theme.js`: colori e caratteri, usati dal loader e dalla mascotte.
- `loader.js`: animazione di caricamento, caricata da `web/index.html`. Copre la pagina all'apertura
  e poi si rimuove, lanciando su `window` l'evento `asciiloader:done`. La chat lo aspetta per
  scrivere il saluto e attivare la casella di testo: senza l'evento la casella resta disattivata.
- `mascot.html` e `mascot.js`: il robottino animato, una pagina a sé che `App.tsx` mostra in un
  `iframe`. Non riceve nulla dalla chat.

### Stato oggi

La pagina segue il mockup `docs/skeleton/chat-mockup.html`, con alcune differenze decise in m02
(`docs/milestones/02-chat-in-page/REQUIREMENTS.md`, «Deviations»). Le chiamate alla pipeline stanno
in `web/src/jobs.ts`, l'allegato in `web/src/Attachment.tsx`:

- area della mascotte e area chat con barra del titolo, storico e barra di invio; sotto gli 800 px
  di larghezza le due aree stanno una sopra l'altra;
- all'apertura compare l'animazione di caricamento, poi il saluto;
- un messaggio crea un job nella pipeline. Se riesce, compaiono la riga `ecco il tuo documento:` e
  l'allegato `documento.pdf`, con `apri`, `scarica PDF` e `scarica .tex` solo sull'ultimo; altrimenti
  compare una riga di errore, uguale per ogni causa;
- `/help` mostra l'aiuto e `/clear` svuota lo storico, solo se scritti esattamente così; ogni altro
  testo che inizia con `/` è un comando sconosciuto. I comandi e il saluto non usano la rete;
- saluto e risposte si scrivono lettera per lettera, o compaiono subito interi con «Riduci
  movimento» acceso nel sistema;
- nello storico le righe dell'utente stanno a destra, quelle del bot e di sistema a sinistra;
  ognuna occupa al massimo il 60% della larghezza;
- la casella di testo cresce fino a 10 righe: il tasto Invio va a capo e si invia solo con «invia».
  È disattivata dall'apertura alla fine del saluto e mentre la chat risponde;
- freccia su con il cursore sulla prima riga della casella, e freccia giù con il cursore
  sull'ultima, richiamano i messaggi inviati; altrove spostano il cursore;
- un clic sull'area della chat mette il cursore nella casella, tranne sui pulsanti e sui link o
  quando lascia del testo selezionato;
- «stato», «modello: locale» e «anteprima» sono ancora senza effetto.

## `pipeline`

Python, con FastAPI eseguita da Uvicorn; httpx per chiamare il compilatore e per i test dell'API.

```
pipeline/
  pyproject.toml
  uv.lock
  .python-version
  Dockerfile
  .dockerignore
  fixtures/
    document.tex          # il .tex fisso
  latex_pipeline/
    api.py                # le richieste HTTP
    jobs.py               # crea il job e ne conserva il risultato
    compiler_client.py    # chiama il compilatore
  tests/
    unit/
```

La logica di conversione esiste già in una repo di prova privata e si porta qui un pezzo alla volta,
in file separati dentro `latex_pipeline/`, ognuno con i suoi test:

- **divisione in blocchi**: ogni blocco ha un identificativo stabile, l'hash del contenuto;
- **client LLM**, dietro `LlmClient`;
- **controlli** sulla risposta dell'LLM, tra cui l'elenco dei comandi LaTeX vietati;
- **assemblaggio** del `.tex`.

Sopra questa logica si costruiscono l'API HTTP, il gestore dei job (modello occupato, annulla, SSE)
e il client verso il compilatore. Il progresso per blocco alimenta il flusso SSE e dà i punti in cui
un job si può annullare.

**Contratto con l'LLM.** Per ogni blocco entrano il testo italiano e il tipo di blocco. Esce un JSON
con `block_id`, `block_type`, `latex` (solo il corpo), `confidence`, `ambiguities`, `notes`. Lo
schema si controlla in Python. Tipi di blocco in uscita: `paragraph`, `heading`, `list`,
`display_math` (l'LLM può trasformare un paragrafo in una formula isolata).

**Prompt.** File versionati, mai sparsi nel codice; gli esempi few-shot stanno in un file separato.

**Template fisso.** Il preambolo ha un segnaposto per il corpo: classe `article`, `babel` in
italiano, `amsmath`, `amssymb`, `amsthm`. Non si genera né si modifica mentre il sistema gira.

**LLM finto.** Sostituisce il modello: per ogni blocco restituisce un frammento LaTeX fisso, uno per
tipo di blocco, dentro un JSON valido con il `block_id` della richiesta, quindi passa per tutti i
controlli veri. Si accende solo con una variabile d'ambiente interna e non ha una voce nel
selettore: nella pagina compare come backend «locale». Serve agli unit test della pipeline, agli
end-to-end nella CI e allo sviluppo di `web` e `compiler` prima che la pipeline sia completa.

## `compiler`

Python, con FastAPI eseguita da Uvicorn. Compila con `pdflatex`, in una sola passata, perché il
documento non ha riferimenti incrociati. L'immagine installa tre pacchetti Debian di TeX Live,
`texlive-latex-base`, `texlive-lang-italian` e `lmodern`, che bastano al preambolo fisso: un
pacchetto LaTeX nuovo nel preambolo può richiederne altri.

```
compiler/
  pyproject.toml
  uv.lock
  .python-version
  Dockerfile
  .dockerignore
  latex_compiler/
    api.py                # le richieste HTTP
    engine.py             # lancia pdflatex, con i limiti e le difese
  tests/
    unit/                 # con un motore finto, senza TeX Live
    e2e/                  # attacchi al compilatore avviato dal compose
```

**In ogni avvio dell'immagine:**

- ogni compilazione ha la sua cartella temporanea, cancellata alla fine con ogni esito;
- un documento non esegue comandi (`-no-shell-escape`) e apre solo i file ammessi (ADR 0003);
- una compilazione oltre i 10 secondi o i 256 MiB di memoria fallisce da sola, e il compilatore
  risponde alla richiesta dopo;
- del log di LaTeX si legge solo il primo MiB;
- Uvicorn e `pdflatex` girano con un utente non privilegiato.

**Solo nel compose:** filesystem in sola lettura tranne `/tmp`, che è limitato a 64 MiB; 1 CPU e
512 MiB di memoria per il container; solo la rete interna `backend`. Il `docker run` di `AGENTS.md`
non ha queste difese e serve allo sviluppo.

## Sicurezza

Il LaTeX prodotto dall'LLM non è attendibile, e neanche il testo dell'utente.

| Chi o cosa | Rischio | Difesa |
|---|---|---|
| Testo dell'utente | comandi LaTeX o istruzioni per il modello | il modello vede solo il blocco; la sua risposta passa dai controlli |
| Risposta dell'LLM | `\write18`, `\input` di file, `\openout`, ridefinizioni | elenco di comandi vietati, rifiutati prima dell'assemblaggio; preambolo fisso |
| Il `.tex` | lettura o scrittura di file dell'host, esecuzione di comandi, rete | compilazione solo nel container `compiler`, senza rete; `pdflatex` senza shell-escape e limitato da Landlock, con cui il kernel gli fa aprire solo la sua cartella, i file di TeX e `/usr/lib` (ADR 0003; serve Linux 6.2 o successivo) |
| Server LLM | esposizione sulla rete | `ollama` raggiungibile solo dalla pipeline |

## Struttura del repo

Ogni componente ha la sua cartella, con dentro codice, configurazione, `Dockerfile` e test. In
radice:

- `docs/`: la documentazione;
- `scripts/`: strumenti del repo, oggi non esiste;
- `tests/`: test che non appartengono a una componente. `tests/unit/scripts/` (oggi non esiste) per
  i test degli script, `tests/e2e/system/` per i percorsi che attraversano più componenti.

### Python

Ogni componente Python è un progetto uv autonomo, come `web` lo è per npm:

- nella sua cartella ha `pyproject.toml`, con le sue dipendenze e il gruppo `dev` (pytest,
  pytest-cov, ruff, ty), `uv.lock` e `.python-version`. `httpx` serve ai test dell'API: in
  `compiler` sta nel gruppo `dev`, in `pipeline` tra le dipendenze di esecuzione;
- la sua immagine Docker installa con `uv sync --locked --no-dev`, usando solo la sua cartella;
- nella radice non c'è un `pyproject.toml`. C'è `ruff.toml`, l'unica configurazione di ruff, con
  `src` che elenca le cartelle delle componenti Python.

Senza un progetto nella radice, uno script Python avrà bisogno di un suo progetto uv; come farlo si
decide quando arriva il primo script.

### Test

- Ogni componente tiene i suoi test in `<componente>/tests/unit/`, un file `test_<file>` per ogni
  file testato, ed eventualmente in `<componente>/tests/e2e/`.
- Nel `pyproject.toml` di ogni componente Python, `testpaths` dice a pytest quali cartelle
  eseguire, e `fail_under = 90` fissa la coverage minima.
- La coverage Python si misura per componente, su tutti i suoi file `.py` tranne quelli nelle
  cartelle `tests`.
- Per `web`, Vitest soddisfa il criterio del corso sugli unit test.
- Le immagini Docker finali non contengono i test.

### CI

Quattro GitHub Action in `.github/workflows/` girano su ogni PR e su ogni push su `main`:

| File | Cosa esegue |
|---|---|
| `test.yml` | pytest con coverage per ogni componente Python, su Linux, Windows e macOS |
| `lint.yml` | `ruff check`, `ruff format --check`, `ty check` per ogni componente Python |
| `web.yml` | Biome, Vitest con coverage, controllo dei tipi |
| `e2e.yml` | Biome, controllo dei tipi, avvio con `docker compose` e test end-to-end su Chromium |

Per ora non pubblicano ancora le immagini Docker su `ghcr.io` (m11).

Il ruleset di `main` richiede `unit-tests (ubuntu-latest)`, `unit-tests (windows-latest)`, `lint` e
`web`. `unit-tests (macos-latest)` gira su ogni PR ma non blocca il merge: a volte resta in coda
fino a 15 minuti, e il corso accetta i test su un solo sistema operativo.
