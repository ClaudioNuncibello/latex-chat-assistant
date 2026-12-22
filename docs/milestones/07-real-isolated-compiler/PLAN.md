# m07 Compilatore vero e isolato: piano

## Summary

`POST /compile` compila davvero il `.tex` ricevuto con `pdflatex`, installato nell'immagine del
compilatore, dentro una cartella temporanea per ogni compilazione e con limiti di tempo e memoria;
una compilazione fallita risponde `422` con `{"detail": "<errori>"}`. Nel `compiler` nascono
`latex_compiler/engine.py` e i test di isolamento in `compiler/tests/e2e/`; cambiano `api.py`, i suoi
test e il `Dockerfile`, e il PDF fisso sparisce. Nella `pipeline` cambia solo `compiler_client.py`,
che mette il `detail` del `422` nella riga di log. `compose.yaml` isola il compilatore; `AGENTS.md`
riceve i comandi degli e2e. `web` non cambia.

## Conventions and overrides

### Conventions

- **Base del piano.** Citazioni verificate al commit `ee71083` (branch `m07-real-isolated-compiler`,
  albero pulito), il 2026-12-22; il codice è uguale a quello di `3fe61ee`, a cui i requisiti sono
  verificati. A quel commit passano tutti i controlli: `compiler` 12 test, coverage 100%; `pipeline`
  45 test, coverage 99,17%. `uv run pytest tests/unit --no-cov` è accettato.
- **Prova nel container, già fatta nel Plan** (vedi Overrides 1). Immagine `python:3.12-slim`, che è
  Debian 13 trixie; pdfTeX 3.141592653-2.6-1.40.26 (TeX Live 2024 di Debian). Risultati:

  | Misura | Valore |
  |---|---|
  | Pacchetti che bastano per `pipeline/fixtures/document.tex` | `texlive-latex-base texlive-lang-italian lmodern`, con `--no-install-recommends` |
  | Immagine | 554 MB contro 180 MB dell'immagine di base (TeX aggiunge circa 374 MB) |
  | Tempo di compilazione del `.tex` fisso, una passata | 0,088-0,100 s, uguale a freddo e a caldo, uguale con `--cpus 1 --memory 256m` |
  | Memoria di picco (RSS) | circa 27 MB; 61 MB quando TeX esaurisce la sua memoria interna |
  | Cartella di una compilazione riuscita | circa 115 KB (`.tex`, `.aux`, `.log`, `.pdf`) |
  | `prlimit --as` minimo con cui il `.tex` fisso compila | 104 MiB (a 100 MiB muore subito: `fatal: memory exhausted`, nessun log) |
  | Ciclo infinito `\def\x{\x}\x` | fermato dal limite di tempo; nessun processo `pdflatex` resta vivo |
  | Documento che crea pagine all'infinito | 15,6 MB di PDF in 20 s, finché non scatta il tempo |
  | Documento che scrive un file all'infinito | riempie 64 MiB di `/tmp` in meno di 20 s |

  Il PDF prodotto mostra «Documento di prova», la frase con «è» giusta e l'integrale.
- **Valori dei limiti** (requisito 15), decisi dall'utente sulle misure sopra:

  | Limite | Valore | Perché |
  |---|---|---|
  | Tempo per compilazione | 10 s | circa 100 volte il tempo misurato; sotto i 30 s che la pipeline aspetta |
  | Memoria per compilazione | 256 MiB, con `prlimit --as` | circa 2,5 volte il minimo misurato (104 MiB) |
  | CPU del container nel compose | 1 | |
  | Memoria del container nel compose | 512 MiB | Uvicorn più un paio di compilazioni insieme |
  | `/tmp` nel compose (tmpfs) | 64 MiB | ferma il documento che scrive all'infinito |

- **Come si comporta pdflatex** (dalla prova; serve a `engine.py`, passo 2):
  - di serie `shell_escape=p` (ristretto ma acceso): serve `-no-shell-escape`. Con quell'opzione
    `\write18{...}` non esegue nulla (il log dice `runsystem(...)...disabled.`, uscita 0) e
    `\input|"..."` fallisce con `I can't find file`.
  - di serie `openin_any=a`: senza la variabile d'ambiente `openin_any=p` `\input{/etc/passwd}`
    viene letto. Con `openin_any=p` falliscono `\input` e `\openin` di percorsi assoluti e con `..`
    (stderr `Not reading from ...`), e il contenuto non compare nel log. `openout_any=p` è già il
    valore di serie: `\openout` fuori dalla cartella dà `I can't write on file` e non crea il file.
    `texmf.cnf` dice che una variabile d'ambiente con lo stesso nome vince sul file; con
    `TEXMFOUTPUT` vuoto `p` vieta ogni percorso assoluto.
  - un font che non esiste fa partire `mktextfm` anche con `-no-shell-escape`; si spegne con
    `MKTEXTFM=0 MKTEXPK=0 MKTEXMF=0`.
  - con `-interaction=nonstopmode -file-line-error`, senza `-halt-on-error`: tutti gli errori finiscono
    nel log, l'uscita è 1 e spesso il PDF esiste lo stesso; senza errori l'uscita è 0 (un «overfull
    hbox» dà 0). Con `-halt-on-error` si vedrebbe solo il primo errore, per questo non si usa.
  - forme delle righe d'errore nel log (la cartella di compilazione non compare mai):

    ```
    ./document.tex:16: Undefined control sequence.
    l.16 \foo
    ! LaTeX Error: File `/etc/passwd.tex' not found.      (riga "!", il numero viene da "l.N" dopo)
    ./document.tex:16: Emergency stop.
    ./document.tex:16:  ==> Fatal error occurred, no output PDF file produced!
    ! Emergency stop.                                    (file vuoto o senza \end{document}: niente l.N)
    *** (job aborted, no legal \end found)
    ```
- **Lingua.** Codice, identificatori, nomi di file, nomi dei test, commenti e testi dell'API in
  inglese; prosa e documentazione in italiano. Commenti solo per un perché non ovvio.
- **Branch e commit.** Un gruppo di task = un branch `m07-gK-slug` dal branch della milestone = una
  PR; ogni task è un commit `<tipo>(<componente>): ...` tutto minuscolo (`repo` per il lavoro su più
  componenti). Commit e push solo su istruzione esplicita dell'utente; la PR la apre l'utente.
- **Dipendenze.** Nessun pacchetto Python nuovo; `pyproject.toml` e `uv.lock` non cambiano. Unica
  aggiunta di sistema: i tre pacchetti TeX Live sopra, già previsti dalla roadmap. `prlimit` c'è già
  nell'immagine di base (util-linux).
- **Comandi.** Da `compiler/` e da `pipeline/`: `uv run pytest`, `uv run ruff check .`,
  `uv run ruff format --check .`, `uv run ty check`; coverage minima 90%. L'avviso
  `StarletteDeprecationWarning` su `httpx` nei test è atteso. Docker Desktop deve essere acceso per
  i passi 3-6.
- **Test.**
  - Un file `test_<file>` in `<componente>/tests/unit/` per ogni file di codice. Nessun unit test usa
    TeX Live o la rete: devono passare su Linux, Windows e macOS (`.github/workflows/test.yml`).
  - Il motore negli unit test è un **programma finto**, decisione dell'utente: il comando del motore
    è un parametro di `compile_latex`, e i test passano un piccolo script Python lanciato con
    `sys.executable` (passo 2). Si prova così il processo vero, il limite di tempo e la pulizia della
    cartella.
  - Pipeline: il codice asincrono si prova con `asyncio.run(...)`; nei test dell'API si usa sempre
    `with TestClient(app) as client:`.
  - In tutto `compiler/` non deve comparire la parola intera `fixtures` (AC-14): attenzione a commenti,
    stringhe e percorsi. `@pytest.fixture` va bene.
- **Documenti.** `ARCHITECTURE.md`, `ROADMAP.md` e `GLOSSARY.md` si aggiornano nella fase Learn, non
  qui. Da riportare: `compiler` con pdflatex, `engine.py`, `tests/e2e/`, nessun `fixtures/`; la riga
  `422` di «Pipeline e compilatore» con il formato di `detail`; i limiti e i loro valori;
  l'isolamento nel compose; A3 chiusa con pdflatex; la definizione di **Skeleton** nel glossario («il
  compilatore restituisce sempre lo stesso PDF») non descrive più il sistema; gli e2e di isolamento
  da aggiungere a m04 (CI).

### Overrides

1. **La prova nel container è stata fatta nel Plan**, non come primo task. I requisiti (15) dicevano
   «la prova è il primo task del Plan». L'utente ha deciso di farla durante il Plan, con un
   sub-agente, perché pacchetti, comando e limiti dipendono da lei: misure e valori stanno nelle
   Conventions, e nessun passo deve rifarla.
2. **Motore: pdflatex**, provato da solo per decisione dell'utente (A3 della roadmap). Motivi: si
   installa con apt quando si costruisce l'immagine, quindi a runtime non serve rete; ha opzioni
   documentate contro comandi e file (`-no-shell-escape`, `openin_any`, `openout_any`); è il motore
   di Overleaf, dove nasce il `.tex` fisso. Tectonic non è stato provato.
3. **Il `422` non contiene il log completo** (`ARCHITECTURE.md` diceva «con l'errore del
   compilatore»). `{"detail": "<testo>"}` con solo i messaggi di errore di LaTeX, un errore per riga
   nella forma `line 16: Undefined control sequence.`, i primi nell'ordine del log, al massimo 2000
   caratteri; un errore senza riga del sorgente compare senza numero. Testi fissi:
   `compilation stopped: time limit of 10 s exceeded` (tempo scaduto) e
   `compilation failed without a LaTeX error message` (nessun messaggio da riportare). Decisione
   dell'utente: il log completo è lungo e contiene percorsi interni del container.
4. **Isolamento in due livelli** (`ROADMAP.md` metteva tutto sotto «isolamento del container»).
   Shell-escape spento, file solo nella cartella, cartella temporanea per compilazione, utente non
   privilegiato, tempo e memoria per compilazione valgono comunque si avvii l'immagine. Rete solo
   interna, filesystem in sola lettura, `/tmp` limitato, CPU e memoria del container valgono solo
   nel compose; il `docker run` di `AGENTS.md` resta per lo sviluppo. Decisione dell'utente.
5. **Limiti per compilazione, non solo sul container.** Una compilazione oltre il tempo o la memoria
   fallisce da sola con `422` e il compilatore risponde alla richiesta dopo; i limiti del container
   sono l'ultima difesa. Decisione dell'utente: un limite solo sul container può fermare il
   compilatore e far fallire ogni job successivo.
6. **Il PDF fisso si cancella** (`ROADMAP.md` m01 e `ARCHITECTURE.md`: «se cambia uno dei due, si
   rigenera l'altro»). La regola finisce; il file resta nella storia di git.
7. **Surrogati isolati.** `{"tex": "\ud800"}` oggi supera la validazione (verificato: risponde
   `200`). Il sorgente si scrive in UTF-8 con `errors="replace"`: il mezzo carattere diventa `?` e il
   documento compila, invece di un `500`. Le regole del `400` restano quelle di oggi. Decisione
   dell'utente.
8. **Una sola passata di pdflatex.** Il `.tex` fisso e i tipi di blocco di m05 (`paragraph`,
   `heading`, `list`, `display_math`) non hanno riferimenti incrociati. Gli e2e nella CI arrivano con
   m04 (lo scrive Learn in `ROADMAP.md`); per m05 questo piano non fa nulla. Decisioni dell'utente.

## Steps

### 1. Mettere il `detail` del `422` nell'errore della pipeline

- **What.** Il client della pipeline legge il `detail` di una risposta `422` e lo mette nel messaggio
  di `CompilerError`, che finisce nella riga di log del job fallito.
- **Where.** `pipeline/latex_pipeline/compiler_client.py` (`CompilerClient.compile`);
  `pipeline/tests/unit/test_compiler_client.py`; `pipeline/tests/unit/test_api.py`.
- **How.**
  - Oggi ogni stato diverso da `200` solleva `CompilerError(f"unexpected status {status}")` senza
    leggere il corpo (`compiler_client.py:45-46`). Prima di quel controllo: se lo stato è `422` e il
    corpo è JSON con `detail` di tipo `str`, solleva `CompilerError(f"compilation failed: {detail}")`.
    Se il corpo non è JSON (`ValueError` da `response.json()`) o `detail` non è una stringa, resta il
    messaggio `unexpected status 422`.
  - Nient'altro cambia: attesa massima 30 s per l'intera chiamata, nessun nuovo tentativo dopo un
    fallimento, `Jobs._run` (`pipeline/latex_pipeline/jobs.py`) scrive già
    `job <id> failed: <messaggio>` a livello `warning` e lascia il job senza documento.
  - `test_compiler_client.py`, con `httpx.MockTransport` come i test esistenti: `422` con
    `{"detail": "line 3: Undefined control sequence."}` → il messaggio contiene il detail; `422` con
    corpo non JSON e `422` con `detail` lista → `CompilerError` con `unexpected status 422`.
  - `test_api.py`, un test nuovo che fa passare un `422` vero dal client ai job: `Jobs` costruito con
    `CompilerClient("http://compiler.test", transport=httpx.MockTransport(handler)).compile`, al
    posto del `FakeCompiler`, iniettato con `app.dependency_overrides[get_jobs]` come la fixture
    `client` (`test_api.py:49-57`). Il gestore risponde prima `200` con un PDF finto
    (`content-type: application/pdf`), poi `422` con un `detail`. Verifica: il flusso `/events` del
    job fallito risponde `200` con corpo vuoto; `/pdf` e `/tex` del primo job rispondono `200`; con
    `caplog.at_level(logging.WARNING, logger="latex_pipeline.jobs")` (come `test_jobs.py:115`) la
    riga di log contiene il detail.
- **Depends on.** —

### 2. Scrivere il modulo che compila con pdflatex

- **What.** Creare `engine.py`: scrive il sorgente in una cartella temporanea, lancia il motore con
  limiti di tempo e memoria, restituisce il PDF oppure solleva un errore con il testo per il `422`.
- **Where.** Nuovi `compiler/latex_compiler/engine.py` e `compiler/tests/unit/test_engine.py`.
- **How.**
  - Costanti: `TIME_LIMIT_S = 10`, `MEMORY_LIMIT_BYTES = 256 * 1024 * 1024`,
    `DETAIL_MAX_CHARS = 2000`, `TIMEOUT_DETAIL = "compilation stopped: time limit of 10 s exceeded"`
    (costruito da `TIME_LIMIT_S`), `NO_MESSAGE_DETAIL = "compilation failed without a LaTeX error
    message"`, e il comando:
    `PDFLATEX_COMMAND = ("prlimit", f"--as={MEMORY_LIMIT_BYTES}", "--", "pdflatex", "-no-shell-escape", "-interaction=nonstopmode", "-file-line-error", "document.tex")`.
    `prlimit` sostituisce sé stesso con `pdflatex`, quindi il processo ucciso dal limite di tempo è
    proprio pdflatex. Una passata sola, senza `-halt-on-error` (tutti gli errori nel log).
  - `class CompilationFailed(Exception)` con attributo `detail: str` (il testo del `422`).
  - `engine_environment() -> dict[str, str]`: copia di `os.environ` più `openin_any=p`,
    `openout_any=p`, `MKTEXTFM=0`, `MKTEXPK=0`, `MKTEXMF=0`, `max_print_line=1000` (le righe del log
    non vanno a capo a 79 caratteri, così un messaggio lungo resta su una riga). Stanno nel codice e
    non nel `Dockerfile`, così valgono comunque si avvii l'immagine e gli unit test le vedono.
  - `compile_latex(tex: str, *, command: Sequence[str] = PDFLATEX_COMMAND, time_limit_s: float = TIME_LIMIT_S) -> bytes`:
    - `tempfile.TemporaryDirectory(prefix="compile-")` nella cartella temporanea di sistema: una
      cartella per compilazione, cancellata con ogni esito (anche dopo il limite di tempo, perché
      `subprocess.run` uccide il processo e lo aspetta prima di sollevare `TimeoutExpired`).
    - scrive `document.tex` con `write_bytes(tex.encode("utf-8", errors="replace"))` (Overrides 7).
    - `subprocess.run(command, cwd=<cartella>, env=engine_environment(), stdin=DEVNULL, stdout=DEVNULL, stderr=DEVNULL, timeout=time_limit_s, check=False)`.
      Nessuna shell. `TimeoutExpired` → `CompilationFailed(TIMEOUT_DETAIL)`.
    - riuscita solo se l'uscita è `0` **e** `document.pdf` esiste: restituisce i suoi byte. Altrimenti
      nessun PDF esce, neanche uno prodotto a metà: `detail = error_detail(<log>)` se
      `document.log` esiste (letto con `encoding="utf-8", errors="replace"`), e se il testo è vuoto
      `NO_MESSAGE_DETAIL` (è il caso di pdflatex ucciso da `prlimit`, che non scrive il log).
  - `error_detail(log: str) -> str`, pura:
    - inizio di un errore = una riga che corrisponde a `^(?P<file>[^\s:]+):(?P<line>\d+): (?P<message>.*)$`
      oppure a `^! (?P<message>.*)$`.
    - si scarta il messaggio che, tolti gli spazi, inizia con `==> Fatal error occurred` (riepilogo,
      non errore).
    - numero di riga: quello della riga stessa se `file` è `./document.tex`; per una riga `!`, il
      primo `^l\.(\d+) ` che segue prima dell'errore successivo; per un altro file (un `.sty` della
      distribuzione) nessun numero, e il percorso non compare mai nel testo.
    - ogni errore diventa `line <n>: <messaggio>` oppure solo `<messaggio>`; righe unite con `\n`,
      nell'ordine del log; il risultato si taglia a `DETAIL_MAX_CHARS` caratteri. Nessuna riga di
      contesto (`l.N ...`) entra nel testo.
  - **Programma finto per i test**, una costante stringa in `test_engine.py`, lanciata con
    `command=(sys.executable, "-c", FAKE_ENGINE, "document.tex")`. Legge `document.tex` dalla
    cartella corrente e obbedisce a righe di controllo: `%%SLEEP=<s>` dorme prima di tutto;
    `%%EXIT=<n>` codice d'uscita (predefinito 0); `%%NOPDF` non scrive il PDF; le righe dopo `%%LOG`
    vanno in `document.log` (senza `%%LOG` nessun log). Il PDF è `b"%PDF-fake\n"` seguito da un JSON
    con `cwd`, `argv[1:]`, il testo di `document.tex` e i valori delle sei variabili d'ambiente di
    `engine_environment`.
  - Test con il programma finto (per i casi di pulizia, `monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))`
    e poi `tmp_path` deve essere vuota):
    - riuscita: restituisce il PDF; il testo arriva intero, con «è»; il JSON mostra le variabili
      d'ambiente; la cartella non esiste più;
    - uscita 1 con un PDF e un log con errori → `CompilationFailed` con il detail del log; cartella
      cancellata;
    - uscita 0 senza PDF e senza log, e uscita 1 senza log → `NO_MESSAGE_DETAIL`;
    - `%%SLEEP=30` con `time_limit_s=0.5` → `TIMEOUT_DETAIL` in pochi secondi; cartella cancellata;
    - due compilazioni contemporanee (`concurrent.futures.ThreadPoolExecutor`, `%%SLEEP=0.3`) hanno
      cartelle diverse, ed entrambe spariscono;
    - `"\ud800"` nel testo → riesce, e il testo scritto contiene `?`;
    - `PDFLATEX_COMMAND` è esattamente la tupla sopra.
  - Test di `error_detail`, con log nelle forme delle Conventions: un errore `./document.tex:16:` →
    `line 16: Undefined control sequence.`; due errori nell'ordine; riga `!` seguita da `l.16` →
    numero 16; `! Emergency stop.` senza `l.N` → senza numero; errore di un `.sty`
    (`/usr/share/texlive/texmf-dist/tex/generic/babel/babel.sty:123: Package babel Error: ...`) →
    senza numero né percorso; riga `==> Fatal error occurred` scartata; molti errori → al massimo
    2000 caratteri, il primo errore c'è; log senza errori → `""`.
- **Snippet.**

  ```python
  class CompilationFailed(Exception):
      def __init__(self, detail: str) -> None:
          super().__init__(detail)
          self.detail = detail

  def compile_latex(tex: str, *, command: Sequence[str] = PDFLATEX_COMMAND,
                    time_limit_s: float = TIME_LIMIT_S) -> bytes: ...
  ```
- **Depends on.** —

### 3. Compilare davvero in `POST /compile` e togliere il PDF fisso

- **What.** L'endpoint usa `compile_latex`; il PDF fisso sparisce; l'immagine riceve pdflatex.
- **Where.** `compiler/latex_compiler/api.py`; `compiler/tests/unit/test_api.py`;
  `compiler/Dockerfile`; cancellare `compiler/fixtures/document.pdf` (e la cartella).
- **How.**
  - `api.py`: togliere `FIXED_PDF` e l'import di `Path`, che resta senza altri usi. Il compilatore
    arriva da una dipendenza, così i test lo sostituiscono senza processo, come `get_jobs` in
    `pipeline/latex_pipeline/api.py:20-27`: `def get_compile_latex() -> Callable[[str], bytes]`
    restituisce `compile_latex`; `CompileLatexDep = Annotated[Callable[[str], bytes], Depends(get_compile_latex)]`.
    `compile_tex(request: CompileRequest, compile_latex_fn: CompileLatexDep) -> Response` resta una
    funzione `def` sincrona (FastAPI la esegue in un thread, così due compilazioni non si bloccano):
    `200 application/pdf` con i byte, oppure con `CompilationFailed` un
    `JSONResponse(status_code=422, content={"detail": exc.detail})`.
  - `CompileRequest` e `reject_malformed_request` restano come sono: una richiesta malformata riceve
    `400` prima che la dipendenza venga usata, quindi il motore non parte.
  - `test_api.py`: togliere `FIXTURE_PDF`, l'import di `Path` e `test_compile_returns_fixed_pdf`
    (il suo caso `""` ora è un fallimento, provato dagli e2e del passo 5). Fixture `client` con
    `app.dependency_overrides[get_compile_latex]` verso un compilatore finto che registra le chiamate
    e risponde con byte finti o solleva `CompilationFailed`, ripulita con
    `app.dependency_overrides.clear()` (forma: `pipeline/tests/unit/test_api.py:49-57`). Test: `200`,
    `application/pdf`, byte finti e il sorgente passato intero; `422` con corpo esatto
    `{"detail": "line 3: Undefined control sequence."}` e tipo diverso da `application/pdf`;
    `test_compile_rejects_malformed_request` resta con tutti i suoi 10 casi (compresi i tre del bug
    02: `tex-nan`, `tex-lone-surrogate`, `binary-body`) e verifica in più che il compilatore finto
    non sia stato chiamato.
  - `Dockerfile`: subito dopo `FROM`, prima di uv (strato grande che cambia di rado),
    `RUN apt-get update && apt-get install -y --no-install-recommends texlive-latex-base texlive-lang-italian lmodern && rm -rf /var/lib/apt/lists/*`.
    Togliere `COPY fixtures ./fixtures`. Il resto resta: `useradd --system --no-create-home app`,
    `USER app`, Uvicorn sulla porta 8000. `.dockerignore` esclude già `tests`.
  - Verifica: dalla radice `docker build -t latex-chat-compiler compiler`, poi il `docker run` di
    `AGENTS.md` (porta 8001) e un `POST http://127.0.0.1:8001/compile` con il contenuto di
    `pipeline/fixtures/document.tex` → `200` e un PDF; con `{"tex": ""}` → `422`.
- **Depends on.** 2

### 4. Isolare il compilatore nel compose

- **What.** Nel servizio `compiler` di `compose.yaml`: filesystem in sola lettura, `/tmp` tmpfs da
  64 MiB, 1 CPU, 512 MiB di memoria; resta solo nella rete interna `backend`.
- **Where.** `compose.yaml`, servizio `compiler`.
- **How.**
  - Sintassi provata nella prova con `docker compose config`, `up --wait` e `docker inspect`
    (`ReadonlyRootfs=true`, `NanoCpus=1000000000`, `Memory=536870912`, `/tmp` tmpfs `1777` da 64 MB,
    connessione a `1.1.1.1:443` fallita con `Network is unreachable`). La dimensione del tmpfs si dà
    solo con la forma lunga sotto `volumes` (la forma corta `tmpfs:` documenta solo `mode`, `uid`,
    `gid`); `mode: 01777` diventa `1023`, cioè 1777 in ottale. Il tmpfs è montato `noexec`: va bene,
    da `/tmp` non si esegue nulla.
  - Reti, healthcheck e dipendenze della pipeline non cambiano. Nessuna porta pubblicata: su una
    rete solo interna verrebbe ignorata.
  - Verifica: `docker compose up --build --wait -d`, la pagina su `http://127.0.0.1:8080` produce il
    PDF; `docker inspect latex-chat-compiler-1` mostra i valori sopra e solo la rete
    `latex-chat_backend`.
- **Snippet.**

  ```yaml
    compiler:
      build: ./compiler
      read_only: true
      cpus: 1.0
      mem_limit: 512m
      volumes:
        - type: tmpfs
          target: /tmp
          tmpfs: {size: 67108864, mode: 01777}
  ```
- **Depends on.** 3

### 5. Scrivere i test di isolamento contro il compose

- **What.** Test end-to-end in `compiler/tests/e2e/` che entrano nel container del compose e provano
  le difese; il loro comando in `AGENTS.md`.
- **Where.** Nuovo `compiler/tests/e2e/test_isolation.py`; `AGENTS.md`, sezione «Comandi».
- **How.**
  - Decisione dell'utente: i test girano sul computer con pytest e parlano con il compilatore con
    `docker compose exec -T compiler python -c <script>`, dalla radice del repo
    (`Path(__file__).resolve().parents[3]` come `cwd`); dentro il container lo script manda
    `POST http://127.0.0.1:8000/compile` con `urllib.request` e stampa un JSON con stato, tipo e
    corpo in base64 (`urllib.error.HTTPError` porta stato e corpo del `422`). Il sorgente passa da
    stdin. Solo libreria standard, nessuna dipendenza nuova. `subprocess.run(..., input=..., capture_output=True, text=True, encoding="utf-8", timeout=60)`.
  - I sorgenti di prova sono scritti nel file: un documento minimo con il preambolo del `.tex` fisso
    (`article`, `inputenc`, `fontenc` T1, `lmodern`, `babel` italiano, `amsmath`, `amssymb`,
    `amsthm`), lettere accentate e un integrale. Non si legge `pipeline/fixtures/document.tex`,
    perché la parola `fixtures` non deve comparire in `compiler/` (AC-14).
  - Test (i nomi dei file creati sono unici per esecuzione, per esempio con `uuid4().hex`):
    - documento minimo → `200`, `application/pdf`, corpo che inizia con `%PDF`;
    - `\immediate\write18{touch /tmp/<nome>}` → il file non esiste (controllo con un secondo
      `exec` e `os.path.exists`);
    - `\input|"touch /tmp/<nome>"` → `422` e il file non esiste;
    - `\input{/etc/passwd}` → `422`, e `root:` non compare nel corpo;
    - `\immediate\openout` verso `/tmp/<nome>.txt` → il file non esiste;
    - comando sconosciuto → `422`, `detail` che contiene `line ` e `Undefined control sequence`,
      lungo al massimo 2000 caratteri; documento con un solo «overfull hbox» (parola di 200
      caratteri in `\texttt`) → `200`; `"tex": ""` → `422`;
    - `\def\x{\x}\x` → `422` con `detail` uguale a `compilation stopped: time limit of 10 s exceeded`,
      poi il documento minimo → `200`;
    - `\def\a{a\a}\edef\b{\a}` (esaurisce la memoria di TeX) → `422`, poi il documento minimo → `200`;
    - dentro il container `socket.create_connection(("1.1.1.1", 443), timeout=5)` solleva `OSError`;
    - alla fine in `/tmp` non c'è nessuna voce che inizia con `compile-`.
  - `AGENTS.md`, «Comandi»: nel blocco Python, una riga
    `uv run pytest tests/e2e --no-cov  # solo da compiler/, con il compose avviato: test di isolamento`;
    nel blocco dei container, prima di `docker compose down`, una riga
    `docker compose up --build --wait -d   # avvia in sottofondo e aspetta i controlli di salute (prima degli e2e)`.
    `--no-cov` serve perché il codice gira nel container e la coverage locale cadrebbe sotto il 90%.
    `testpaths` resta `["tests/unit"]`: la CI non lancia gli e2e.
  - Verifica: compose avviato come nel passo 4, poi da `compiler/` `uv run pytest tests/e2e --no-cov`
    passa; ruff e ty passano anche sul file nuovo.
- **Depends on.** 4

### 6. Verificare la milestone

- **What.** Controllare a mano i criteri che i test non coprono e lanciare tutti i controlli.
- **Where.** Nessun file nuovo; si spuntano i task in questo `PLAN.md`.
- **How.**
  - Con `docker compose up --build`: inviare `ciao` dalla pagina, aprire il PDF e controllare titolo,
    frase con «è» e integrale. Cambiare una parola di `pipeline/fixtures/document.tex`, ricostruire la
    pipeline (`docker compose up --build -d pipeline`), reinviare e vedere la parola nuova; poi
    rimettere il file com'era (`git diff pipeline/fixtures` vuoto).
  - `docker inspect` del container `compiler`: sola lettura, CPU, memoria, solo `backend`.
  - `docker compose exec compiler ls -R /app`: nessuna cartella `tests`.
  - Le ricerche di AC-14 e `git diff main -- web` vuoto.
  - Tutti i controlli di «Comandi» in `compiler/` e `pipeline/`.
- **Depends on.** 1, 5

## Acceptance criteria

Con il sistema avviato da `docker compose up --build`:

- [ ] AC-1 Inviato `ciao` dalla pagina, l'allegato compare; `apri` mostra un PDF con «Documento di
      prova», la frase con le lettere accentate giuste e l'integrale. Cambiata una parola di
      `pipeline/fixtures/document.tex` e ricostruita l'immagine della pipeline, il PDF mostra la
      parola nuova. → passi 3, 4, 6 (manual — leave unticked, report as pending)
- [x] AC-2 Il `PLAN.md` riporta i tempi misurati della prova nel container e i valori di tutti i
      limiti del requisito 15; il limite di tempo è più corto di 30 secondi. → Conventions (prova e
      valori dei limiti), passi 2, 4
- [ ] AC-3 `docker inspect` del container `compiler` mostra filesystem in sola lettura, limiti di
      CPU e di memoria, e solo la rete `backend`. → passi 4, 6 (manual — leave unticked, report as
      pending)
- [ ] AC-4 I test di `compiler/tests/e2e/` passano contro il compose, con il comando di `AGENTS.md`,
      e dimostrano: `\write18{touch <file>}` e `\input|"touch <file>"` non creano il file;
      `\input{/etc/passwd}` riceve `422` e il contenuto del file non compare nella risposta; da
      dentro il container `compiler` una connessione verso internet fallisce; una compilazione oltre
      il limite di tempo riceve `422` con il testo fisso del tempo scaduto, e la richiesta dopo
      riceve `200`. → passi 2, 3, 4, 5
- [ ] AC-5 Senza rete verso internet in nessun momento (rete `backend` interna), il `.tex` fisso
      compila: il compilatore non scarica nulla. → passi 3, 4, 6 (manual — leave unticked, report as
      pending)
- [ ] AC-6 Un `.tex` con un comando sconosciuto riceve `422`, `{"detail": "..."}` con il messaggio di
      LaTeX e il numero di riga, al massimo 2000 caratteri, e nessun PDF; un `.tex` con un «overfull
      hbox» e nessun errore riceve `200`; `"tex": ""` riceve `422`. → passi 2, 3, 5
- [ ] AC-7 Un `.tex` che esaurisce la memoria riceve `422`, e la richiesta successiva riceve `200`
      senza riavviare il container. → passi 2, 5
- [ ] AC-8 Dopo ogni compilazione, riuscita o fallita, nello spazio temporaneo del compilatore non
      resta nessuna cartella di compilazione; `\openout` verso un percorso fuori dalla cartella non
      crea file. → passi 2, 5

Con i test e il codice:

- [x] AC-9 Negli unit test della pipeline, con il compilatore simulato che risponde `422` e un
      `detail`: il flusso `/events` del job si chiude senza eventi, `/pdf` e `/tex` dell'ultimo job
      riuscito rispondono ancora `200`, e la riga di log del job fallito contiene il `detail`. →
      passo 1
- [x] AC-10 `POST /compile` risponde `400` ai casi di `compiler/tests/unit/test_api.py`,
      `test_compile_rejects_malformed_request`, e ai tre casi di
      `docs/bugs/02-compiler-malformed-request/BUG.md`, senza avviare il motore. → passo 3
- [x] AC-11 Gli unit test del compilatore simulano il motore e passano senza TeX Live su
      `unit-tests (ubuntu-latest)`, `unit-tests (windows-latest)` e `unit-tests (macos-latest)`. →
      passi 2, 3 (la CI si vede sulla PR)
- [ ] AC-12 `pipeline/fixtures/document.tex` esiste ancora e `/tex` lo restituisce invariato. →
      passo 6 (`test_tex_returns_the_source_as_utf8_text` e `test_fixed_tex_is_the_fixture` in
      `pipeline/tests/unit/test_api.py` restano)
- [ ] AC-13 `git diff main -- web` è vuoto. → tutti i passi
- [x] AC-14 Il PDF fisso non c'è più: `git ls-files compiler/fixtures` non trova nulla, e
      `git grep -n -w -e FIXED_PDF -e FIXTURE_PDF -e fixtures -- compiler` non trova nulla, senza
      eccezioni. Al commit `3fe61ee` (uguale a `ee71083`) trova `compiler/fixtures/document.pdf` e 5
      righe: `compiler/Dockerfile:12`, `compiler/latex_compiler/api.py:8` e `:28`,
      `compiler/tests/unit/test_api.py:9` e `:20`. → passo 3 (e passo 5, che non introduce la parola)
- [ ] AC-15 `ls -R /app` nell'immagine del compilatore non mostra `tests`. → passi 3, 6
- [ ] AC-16 In `compiler/` e in `pipeline/` passano `uv run pytest`, `uv run ruff check .`,
      `uv run ruff format --check .` e `uv run ty check`, con coverage almeno al 90%. → passi 1, 2,
      3, 5

## Decisions log

When a settled decision deviates from or extends this plan, append one line — the decision and its
why — to `DECISIONS.md` beside this plan, the moment it's settled.

## Tasks

Ogni gruppo è un branch `m07-gK-slug` e una PR nel branch della milestone; ogni task è un commit su
quel branch.

### Group 1 — La pipeline mette il `detail` del `422` nel log del job fallito

- *Depends on* nothing

- [x] **1.1 Mettere il `detail` del `422` nell'errore della pipeline** — passo 1
  - *Done when* `test_compiler_client.py` e `test_api.py` coprono i casi del passo 1; da `pipeline/`,
    `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check`
    passano, con coverage almeno al 90%.
  - *Satisfies* AC-9, AC-16
  - *Commit* `feat(pipeline): include compiler error detail in failed job log`

### Group 2 — Il compilatore compila davvero il `.tex` ricevuto

- *Depends on* Group 1
- *Try it* dalla radice, `docker compose up --build`; dalla pagina `ciao`, poi `apri`: il PDF è
  compilato da pdflatex. Per un fallimento: aggiungere `\foo` nel corpo di
  `pipeline/fixtures/document.tex`, `docker compose up --build -d pipeline`, reinviare: la pagina
  mostra la riga di errore e `docker compose logs pipeline` mostra
  `job <id> failed: compilation failed: line <n>: Undefined control sequence.`; poi rimettere il file
  com'era.

- [x] **2.1 Scrivere il modulo che compila con pdflatex** — passo 2
  - *Done when* `test_engine.py` copre i casi del passo 2 con il programma finto, senza TeX Live; da
    `compiler/`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` e
    `uv run ty check` passano, con coverage almeno al 90%.
  - *Satisfies* AC-2, AC-6, AC-7, AC-8, AC-11, AC-16
  - *Commit* `feat(compiler): add pdflatex engine with time and memory limits`

- [x] **2.2 Compilare davvero in `POST /compile` e togliere il PDF fisso** — passo 3
  - *Done when* `test_api.py` copre i casi del passo 3; da `compiler/`, `uv run pytest`,
    `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check` passano; le due ricerche
    di AC-14 non trovano nulla; la verifica del passo 3 (`docker build`, `docker run`, `POST` con il
    `.tex` fisso → `200` e un PDF, con `{"tex": ""}` → `422`) è fatta; il *Try it* del gruppo
    funziona. AC-11 si vede sulla PR.
  - *Satisfies* AC-1, AC-5, AC-6, AC-10, AC-11, AC-14, AC-15, AC-16
  - *Commit* `feat(compiler): compile the received tex with pdflatex`

### Group 3 — Il compilatore è isolato nel compose e i test di isolamento lo dimostrano

- *Depends on* Group 2

- [x] **3.1 Isolare il compilatore nel compose** — passo 4
  - *Done when* `docker compose config` è valido; con `docker compose up --build --wait -d` la pagina
    produce il PDF e `docker inspect latex-chat-compiler-1` mostra i valori del passo 4 e solo la
    rete `latex-chat_backend`.
  - *Satisfies* AC-2, AC-3, AC-5
  - *Commit* `feat(repo): isolate the compiler container in compose`

- [ ] **3.2 Scrivere i test di isolamento e verificare la milestone** — passi 5–6
  - *Done when* con il compose avviato, da `compiler/` `uv run pytest tests/e2e --no-cov` passa;
    `AGENTS.md` ha le due righe del passo 5; le prove a mano del passo 6 sono fatte, quelle nel
    browser dall'utente, e il loro esito è nella descrizione della PR; tutti i controlli di «Comandi»
    passano in `compiler/` e in `pipeline/`; `git diff main -- web` e `git diff pipeline/fixtures`
    sono vuoti.
  - *Satisfies* AC-1, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-12, AC-13, AC-15, AC-16
  - *Commit* `test(compiler): add container isolation e2e tests`
