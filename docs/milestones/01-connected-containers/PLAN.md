# m01 Container collegati: piano

## Sintesi

Il piano crea le componenti `pipeline` e `compiler` come progetti Python autonomi, ognuno con il suo
`pyproject.toml`, il suo `uv.lock` e il suo container. Al posto del workspace uv nella radice resta
solo un `ruff.toml` condiviso. `web` inoltra `/api/*` alla pipeline, e un file `compose.yaml` nella
radice avvia i tre container su due reti. I file toccati sono: radice (`pyproject.toml`, `uv.lock`,
`.python-version` tolti, `ruff.toml` e `compose.yaml` nuovi), `pipeline/`, `compiler/`,
`web/nginx.conf`, `.github/workflows/test.yml`, `.github/workflows/lint.yml` e `AGENTS.md`.

## Convenzioni e override

### Convenzioni

- **Base del piano.** Citazioni verificate al commit `5963063` (branch `m01-connected-containers`),
  con un solo file non versionato, `docs/prova.pdf`, il 2026-12-07.
- **Branch.** Ogni task ha il suo branch `m01-tK-slug`, creato dal branch della milestone
  `m01-connected-containers` dopo che il task precedente vi è entrato. Commit, push e PR solo su
  istruzione esplicita dell'utente.
- **Lingua.** Codice, commenti, nomi di file e commit in inglese. La prosa di `AGENTS.md` resta in
  italiano. Commenti solo per un perché non ovvio, mai per raccontare la modifica.
- **Docker.** Per i passi con `docker` il demone deve essere avviato (Docker Desktop). Oggi non lo
  è: se non risponde, chiedere all'utente di avviarlo.
- **Componente Python autonoma.** `pipeline/` e `compiler/` hanno la stessa forma:

  ```
  <componente>/
    .python-version        # 3.12
    pyproject.toml
    uv.lock
    Dockerfile
    .dockerignore
    fixtures/
    latex_<componente>/    # latex_pipeline, latex_compiler
      __init__.py          # vuoto
      api.py
    tests/
      unit/
        test_api.py
  ```

  - **Niente build backend.** Il `pyproject.toml` non ha `[build-system]`, quindi uv installa solo
    le dipendenze e non la componente. I test importano il pacchetto grazie a
    `pythonpath = ["."]`. Uvicorn lo trova perché aggiunge la cartella corrente al percorso di
    import (`--app-dir`, predefinito «the current working directory»). Verificato con pytest, ty,
    ruff e uvicorn in una copia di prova.
  - **`pyproject.toml`.** Va scritto così: le dipendenze si aggiungono con `uv add`, mai a mano, e
    le versioni le sceglie uv.

    ```toml
    [project]
    name = "<componente>"
    version = "0.1.0"
    requires-python = ">=3.11"
    dependencies = []        # uv add fastapi uvicorn

    [dependency-groups]
    dev = []                 # uv add --dev pytest pytest-cov ruff ty httpx

    [tool.pytest.ini_options]
    testpaths = ["tests/unit"]
    pythonpath = ["."]
    addopts = "--import-mode=importlib --cov --cov-report=term-missing"

    [tool.coverage.run]
    source = ["."]
    omit = ["*/tests/*", ".venv/*"]

    [tool.coverage.report]
    fail_under = 90
    show_missing = true

    [tool.ty.environment]
    python-version = "3.11"
    ```

  - **Comandi.** Si lanciano dalla cartella della componente: `uv sync`, `uv run pytest`,
    `uv run ruff check .`, `uv run ruff format --check .`, `uv run ty check`.
- **Dipendenze.** Solo quelle già approvate: runtime `fastapi` e `uvicorn`; dev `pytest`,
  `pytest-cov`, `ruff`, `ty` e `httpx`, che serve al `TestClient` di FastAPI. Qualunque altra si
  chiede all'utente.
- **ruff.** La configurazione è una sola, in `ruff.toml` nella radice, e ruff la trova anche
  lanciato dalla cartella di una componente. `src` elenca le cartelle delle componenti; senza,
  ruff tratta `latex_pipeline` come un pacchetto esterno e segnala `I001` sugli import dei test.
- **Test.** Unit test con `fastapi.testclient.TestClient`, un file `tests/unit/test_<file>.py` per
  ogni file di codice. Coverage almeno al 90% per componente. Nessun test dipende dalla rete.
  - `TestClient` con `httpx` stampa «Using `httpx` with `starlette.testclient` is deprecated;
    install `httpx2` instead»: l'avviso è accettato (vedi Override).
  - File di configurazione (`Dockerfile`, `nginx.conf`, `compose.yaml`, workflow) e file fissi non
    hanno unit test: si verificano con i criteri manuali.
- **Immagini Python.** Hanno queste caratteristiche:
  - base `python:3.12-slim`, con uv copiato da `ghcr.io/astral-sh/uv:0.12.0` (tag verificato);
  - contesto di build la cartella della componente, come per `web`;
  - installazione con `uv sync --locked --no-dev`;
  - utente non privilegiato, come l'immagine di `web`;
  - porta 8000;
  - niente test: li esclude il `.dockerignore`.
- **Nomi.** Questi nomi restano fissi in tutti i passi:
  - immagini `latex-chat-pipeline` e `latex-chat-compiler`;
  - progetto compose `latex-chat`;
  - servizi `web`, `pipeline` e `compiler`;
  - reti `frontend` e `backend`.
- **Controlli obbligatori su `main`.** Il ruleset «main» richiede i controlli con questi nomi
  esatti: `unit-tests (ubuntu-latest)`, `unit-tests (windows-latest)`, `unit-tests (macos-latest)`,
  `lint` e `web`. I nomi e la matrice dei job non cambiano: una componente aggiunge solo passi
  dentro i job esistenti.

### Override

1. **Niente workspace uv.** `ARCHITECTURE.md` (sezione «Python») e `AGENTS.md` (sezioni
   «Dipendenze», «Test» e «Una componente nuova») prevedono un workspace uv: un solo `uv.lock`
   nella radice, il gruppo `dev` nella radice, `members` e `testpaths` nel `pyproject.toml` della
   radice, immagini installate con `uv sync --package`.
   - **La scelta del piano:** ogni componente Python è un progetto autonomo come `web`. Il
     `pyproject.toml` nella radice, `uv.lock` e `.python-version` della radice spariscono.
     `AGENTS.md` si aggiorna nel passo 7; `ARCHITECTURE.md` nella fase Learn.
   - **Perché:** è una decisione dell'utente. Con il workspace l'immagine dovrebbe ricevere
     `uv.lock` dalla radice, mentre così il Dockerfile usa solo la sua cartella. Le componenti
     parlano solo via HTTP e non condividono codice Python.
2. **Inoltro con il buffering normale.** `ROADMAP.md` chiede l'inoltro di `/api/*` con il buffering
   spento.
   - **La scelta del piano:** in m01 l'inoltro resta con la configurazione predefinita di nginx.
   - **Perché:** in m01 nessuna risposta arriva a pezzi; il buffering si spegne in m08, con gli
     eventi SSE.
3. **`400` per la richiesta malformata.** `ARCHITECTURE.md` prevede per `POST /compile` solo `200`
   e `422`.
   - **La scelta del piano:** una richiesta malformata riceve `400`. FastAPI di suo risponderebbe
     `422`, quindi il compilatore lo cambia.
   - **Perché:** in m07 la pipeline deve distinguere una richiesta sbagliata da un LaTeX che non
     compila.
4. **Dalla pipeline si raggiunge il compilatore.** Il requisito vale anche se la pipeline in m01
   non chiama il compilatore, e si verifica a mano. Il client verso il compilatore e la variabile
   `COMPILER_URL` arrivano in m03.
5. **`web` parte dopo la pipeline.** Nel compose `web` parte solo quando la pipeline risponde,
   così appena la pagina risponde risponde anche `/api/status`.
6. **Avviso di `httpx` accettato.** Starlette dichiara deprecato `httpx` nel `TestClient`.
   - **La scelta del piano:** si usa comunque `httpx`, già approvato, solo nel gruppo `dev`.
   - **Perché:** decisione dell'utente. Il passaggio a `httpx2` richiede un'approvazione e si
     decide quando serve, per esempio con il client di m03.

## Passi

### 1. Confermare l'avviso a chi lavora alla logica della pipeline

- **What.** Fermarsi e chiedere all'utente di confermare che chi lavora alla logica della pipeline
  (m05) è stato avvisato.
- **Where.** Nessun file.
- **How.** Prima di creare `pipeline/`, chiedere all'utente questa conferma. L'avviso deve dire che
  `pipeline/` nasce adesso, con il suo `pyproject.toml` e il suo `uv.lock`, e che il workspace uv
  nella radice sparisce. Senza conferma non si procede.
- **Depends on.** —

### 2. Togliere il workspace uv dalla radice

- **What.** Togliere il workspace uv dalla radice e mettere al suo posto un `ruff.toml` condiviso.
- **Where.** Si tolgono `pyproject.toml`, `uv.lock` e `.python-version` della radice. Si crea
  `ruff.toml` nella radice.
- **How.** Il nuovo `ruff.toml` riporta le impostazioni di ruff che oggi stanno in
  `pyproject.toml`, righe 41-47, più `src`:

  ```toml
  src = ["pipeline", "compiler"]
  line-length = 100
  target-version = "py311"

  [lint]
  # E/W: pycodestyle, F: pyflakes, I: isort, B: bugbear, UP: pyupgrade, SIM: simplify
  select = ["E", "W", "F", "I", "B", "UP", "SIM"]
  ```

  Le altre impostazioni del vecchio `pyproject.toml` (pytest, coverage, ty, gruppo `dev`) passano
  nel `pyproject.toml` di ogni componente. Questo passo va prima del 3: se la radice ha ancora il
  suo `pyproject.toml` con il workspace, `uv add` dentro `pipeline/` tratta `pipeline` come parte
  del workspace.
- **Depends on.** 1

### 3. Creare il progetto `pipeline`

- **What.** Creare il progetto `pipeline`, con le sue dipendenze e il suo lock.
- **Where.** `pipeline/pyproject.toml`, `pipeline/uv.lock`, `pipeline/.python-version`.
- **How.**
  1. Scrivere `pyproject.toml` con `name = "pipeline"`, nella forma data in «Convenzioni».
  2. Scrivere `.python-version` con `3.12`.
  3. Da `pipeline/`, lanciare `uv add fastapi uvicorn` e poi
     `uv add --dev pytest pytest-cov ruff ty httpx`. Questi comandi scrivono le dipendenze e
     generano `uv.lock`.
- **Depends on.** 2

### 4. Scrivere l'API della pipeline, il `.tex` fisso e il test

- **What.** Scrivere l'API della pipeline, il suo `.tex` fisso e il suo test.
- **Where.**
  - `pipeline/latex_pipeline/__init__.py` (vuoto)
  - `pipeline/latex_pipeline/api.py`
  - `pipeline/fixtures/document.tex`
  - `pipeline/tests/unit/test_api.py`
- **How.**
  - **`api.py`.** Crea `app = FastAPI()` con una sola richiesta, `GET /api/status`, che risponde
    `200` con `{"status": "ok"}`. Il percorso comprende `/api`, perché nginx inoltra l'indirizzo
    così com'è. Niente blocco `if __name__ == "__main__"`: il server lo avvia uvicorn nel container.
  - **`document.tex`.** Contiene esattamente questo testo: UTF-8, fine riga LF, un a capo finale,
    22 righe e 415 byte. SHA-256:
    `75dc16e22ed41fefa252c788207cd2d62c1eeb7c7f4ab3e7ac77d80d5ba58ad3`.

    ```latex
    \documentclass[11pt,a4paper]{article}

    \usepackage[utf8]{inputenc}
    \usepackage[T1]{fontenc}
    \usepackage{lmodern}
    \usepackage[italian]{babel}

    \usepackage{amsmath}
    \usepackage{amssymb}
    \usepackage{amsthm}

    \begin{document}

    \section*{Documento di prova}

    Questo documento è fisso: il sistema non converte ancora il testo scritto in chat.

    \[
      \int_0^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
    \]

    \end{document}
    ```

    In m01 la pipeline non legge il file; lo userà m03.
  - **`test_api.py`.** Con `TestClient(app)` verifica che `GET /api/status` risponda `200` e
    `{"status": "ok"}`.
  - **Controlli.** Da `pipeline/`: `uv run pytest`, `uv run ruff check .`,
    `uv run ruff format --check .` e `uv run ty check` passano.
- **Depends on.** 3

### 5. Scrivere l'immagine della pipeline

- **What.** Scrivere il Dockerfile della pipeline e il suo `.dockerignore`.
- **Where.** `pipeline/Dockerfile`, `pipeline/.dockerignore`.
- **How.**
  - **Contesto di build.** È `pipeline/`. Si costruisce con
    `docker build -t latex-chat-pipeline pipeline`.
  - **Ordine dei comandi.**
    1. Si copiano prima `pyproject.toml` e `uv.lock`, poi si lancia `uv sync --locked --no-dev`,
       così il livello delle dipendenze resta in cache finché non cambiano (la stessa idea di
       `web/Dockerfile:6-8`).
    2. Dopo si copiano `latex_pipeline/` e `fixtures/`.
    3. Si crea un utente di sistema senza privilegi, che esegue il server.
    4. Si aggiunge `/app/.venv/bin` al `PATH`.
    5. Si scrivono `EXPOSE 8000` e
       `CMD ["uvicorn", "latex_pipeline.api:app", "--host", "0.0.0.0", "--port", "8000"]`, con
       `WORKDIR /app`.
  - **`.dockerignore`.** Esclude `.venv`, `tests`, `__pycache__`, `.pytest_cache`, `.ruff_cache`,
    `.coverage`, `.env` e `.env.*`.
  - **Prova.** Prima `docker run --rm -p 127.0.0.1:8000:8000 latex-chat-pipeline`, poi
    `curl -i http://127.0.0.1:8000/api/status` deve rispondere `200` `{"status":"ok"}`. Poi
    `docker run --rm latex-chat-pipeline ls -R /app` non deve mostrare `tests`.

  ```dockerfile
  FROM python:3.12-slim
  COPY --from=ghcr.io/astral-sh/uv:0.12.0 /uv /bin/
  ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
  WORKDIR /app
  COPY pyproject.toml uv.lock ./
  RUN uv sync --locked --no-dev
  ```

- **Depends on.** 4

### 6. Far girare la CI Python dentro le componenti

- **What.** Far girare i workflow Python una volta per componente, dentro la sua cartella, con gli
  stessi nomi di job.
- **Where.** `.github/workflows/test.yml`, `.github/workflows/lint.yml`.
- **How.**
  - **Cosa resta uguale.** Trigger, permessi, `actions/checkout@v7` e
    `astral-sh/setup-uv@v10.3.3` con `enable-cache: true`. In `test.yml` restano il job
    `unit-tests`, il nome `unit-tests (${{ matrix.os }})` e la matrice dei tre sistemi operativi.
    In `lint.yml` resta il job `lint`.
  - **Cosa si toglie.**
    - L'installazione con `uv sync --all-packages --locked` e i suoi commenti, righe 27-30 di
      `test.yml` e 23-26 di `lint.yml`.
    - In `test.yml`, il passo che salta i test se la repo non ha file `.py` (righe 32-44): ogni
      componente ora ha i suoi test.
  - **Cosa si aggiunge.** Per ogni componente, passi con `working-directory: <componente>`:
    - in `test.yml`: `uv sync --locked`, poi `uv run pytest`;
    - in `lint.yml`: `uv sync --locked`, `uv run ruff check .`,
      `uv run ruff format --check --diff .` e `uv run ty check`.

    In questo task solo `pipeline`; `compiler` si aggiunge nel passo 10.
  - **Commenti da tenere.** Solo questi due, perché il perché non si vede dal codice:
    - `--locked` fallisce se `uv.lock` non corrisponde a `pyproject.toml`;
    - pytest esce con codice 5 se non trova test, quindi un `testpaths` sbagliato rende rosso il
      controllo.
  - **Nomi dei passi.** Contengono la componente, per esempio `Run pipeline unit tests`.

  ```yaml
      - name: Install pipeline dependencies
        working-directory: pipeline
        run: uv sync --locked
      - name: Run pipeline unit tests
        working-directory: pipeline
        run: uv run pytest
  ```

- **Depends on.** 4

### 7. Aggiornare `AGENTS.md` per le componenti Python autonome

- **What.** Aggiornare comandi e regole di `AGENTS.md`, togliendo tutti i riferimenti al workspace.
- **Where.** `AGENTS.md`: sezione «Comandi» (righe 7-17); sezione «Test» (righe 114-120); sezione
  «Dipendenze» (righe 128-131); sezione «Una componente nuova» (righe 152-159).
- **How.** Il testo resta in italiano.
  - **«Comandi».** Il blocco «Python, dalla radice» diventa «Python, dalla cartella della
    componente (`pipeline/`, `compiler/`)». Contiene `uv sync` (installa le dipendenze, strumenti
    di sviluppo compresi), `uv run pytest`, `uv run ruff check .`, `uv run ruff format .` e
    `uv run ty check`. Si toglie la nota «fallisce finché non c'è il primo test Python».
  - **Container della pipeline.** Nel blocco dei container, accanto a `web`, si aggiungono:

    ```
    docker build -t latex-chat-pipeline pipeline
    docker run --rm -p 127.0.0.1:8000:8000 latex-chat-pipeline   # http://127.0.0.1:8000/api/status
    ```

  - **«Test».** `fail_under` sta «nel `pyproject.toml` della componente». Si toglie il punto su
    `testpaths` nel `pyproject.toml` della radice (righe 119-120).
  - **«Dipendenze».** Il punto Python diventa: solo uv, senza `requirements.txt`. Ogni componente
    ha nella sua cartella il suo `pyproject.toml`, con il gruppo `dev`, e il suo `uv.lock`, che si
    modifica solo con uv. La sua immagine installa con `uv sync --locked --no-dev`. La
    configurazione di ruff è una sola, in `ruff.toml` nella radice: una componente nuova si
    aggiunge al suo `src`.
  - **«Una componente nuova».** La frase «Python: `members` e `testpaths` nel `pyproject.toml`
    della radice» diventa: «Python: i suoi passi in `test.yml` e `lint.yml`, dentro i job esistenti
    e senza cambiarne i nomi, che il ruleset di `main` richiede; la sua cartella in `src` di
    `ruff.toml`».
  - **Controllo finale.**
    `grep -rnwE 'workspace|all-packages|members|testpaths' AGENTS.md README.md .github/` e
    `grep -rn 'uv sync --package' AGENTS.md README.md .github/` non trovano niente.
- **Depends on.** 6

### 8. Creare il progetto `compiler`, con il PDF fisso, l'API e i test

- **What.** Creare il progetto `compiler` con il PDF fisso, l'API `POST /compile` e i suoi test.
- **Where.**
  - `compiler/pyproject.toml`, `compiler/uv.lock`, `compiler/.python-version`
  - `compiler/latex_compiler/__init__.py` (vuoto)
  - `compiler/latex_compiler/api.py`
  - `compiler/fixtures/document.pdf`
  - `compiler/tests/unit/test_api.py`
- **How.**
  - **Progetto.** Come per la pipeline: `pyproject.toml` nella forma di «Convenzioni» con
    `name = "compiler"`, `.python-version` con `3.12`. Da `compiler/`, `uv add fastapi uvicorn` e
    `uv add --dev pytest pytest-cov ruff ty httpx`.
  - **PDF fisso.** Spostare `docs/prova.pdf`, il PDF compilato su Overleaf dal `.tex` fisso, in
    `compiler/fixtures/document.pdf`, senza lasciare copie in `docs/`. È un file non versionato:
    basta spostarlo, senza comandi git. SHA-256 atteso:
    `9a0dfae5edc541e14063226d5805571f9c95ad2d8f4be1de04d0be2bfff8452c`.
  - **`api.py`.**
    - All'import legge una volta i byte di `fixtures/document.pdf`, trovato a partire da
      `Path(__file__).resolve().parents[1]`.
    - `POST /compile` riceve un modello Pydantic con `tex: StrictStr` e risponde `200`, con
      `media_type="application/pdf"` e quei byte, qualunque sia `tex`, anche `""`.
    - Un gestore di `RequestValidationError` risponde `400` con
      `{"detail": jsonable_encoder(exc.errors())}`, perché FastAPI di suo risponderebbe `422`.

    Forma verificata con ty, ruff e pytest in una copia di prova:

    ```python
    class CompileRequest(BaseModel):
        tex: StrictStr

    @app.exception_handler(RequestValidationError)
    async def reject_malformed_request(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": jsonable_encoder(exc.errors())})
    ```

  - **`test_api.py`.** Con `TestClient(app)`:
    - `{"tex": "qualunque testo"}` e `{"tex": ""}` rispondono `200`, con `content-type`
      `application/pdf` e gli stessi byte di `fixtures/document.pdf`;
    - un test parametrizzato verifica `400`, con `content-type` diverso da `application/pdf`, per:
      corpo vuoto; `content=b"{nope"` con `Content-Type: application/json`; `{}`; `{"tex": 1}`;
      `{"tex": None}`; `["x"]`; `"x"`.

    Tutti questi casi sono stati provati con FastAPI 0.165. Anche un JSON valido inviato senza
    `Content-Type: application/json` riceve `400`: chi chiama deve mandare quell'intestazione.
  - **Controlli.** Da `compiler/`: `uv run pytest`, `uv run ruff check .`,
    `uv run ruff format --check .` e `uv run ty check` passano.
- **Depends on.** 2

### 9. Scrivere l'immagine del compilatore

- **What.** Scrivere il Dockerfile del compilatore e il suo `.dockerignore`.
- **Where.** `compiler/Dockerfile`, `compiler/.dockerignore`.
- **How.**
  - **Forma.** È uguale a quella della pipeline (`pipeline/Dockerfile` e `pipeline/.dockerignore`):
    - base `python:3.12-slim`, uv da `ghcr.io/astral-sh/uv:0.12.0`,
      `ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy`, `WORKDIR /app`;
    - prima `pyproject.toml` e `uv.lock`, poi `uv sync --locked --no-dev`, poi `latex_compiler/` e
      `fixtures/`;
    - utente senza privilegi, `/app/.venv/bin` nel `PATH`, `EXPOSE 8000`;
    - `CMD ["uvicorn", "latex_compiler.api:app", "--host", "0.0.0.0", "--port", "8000"]`.

    Il `.dockerignore` è lo stesso della pipeline. L'immagine non contiene TeX Live.
  - **Prova.** `docker build -t latex-chat-compiler compiler`, poi
    `docker run --rm -p 127.0.0.1:8001:8000 latex-chat-compiler`. Con
    `curl -s -H 'Content-Type: application/json' -d '{"tex": "x"}' http://127.0.0.1:8001/compile -o /tmp/out.pdf`,
    `/tmp/out.pdf` ha gli stessi byte di `compiler/fixtures/document.pdf`. Infine
    `docker run --rm latex-chat-compiler ls -R /app` non deve mostrare `tests`.
- **Depends on.** 8

### 10. Aggiungere il compilatore alla CI e ad `AGENTS.md`

- **What.** Aggiungere `compiler` ai workflow Python e i suoi comandi ad `AGENTS.md`.
- **Where.** `.github/workflows/test.yml`, `.github/workflows/lint.yml`, `AGENTS.md`, sezione
  «Comandi».
- **How.**
  - **Workflow.** Dopo i passi di `pipeline`, aggiungere gli stessi passi con
    `working-directory: compiler`: in `test.yml` `uv sync --locked` e `uv run pytest`; in
    `lint.yml` `uv sync --locked`, `uv run ruff check .`, `uv run ruff format --check --diff .` e
    `uv run ty check`. I nomi dei job non cambiano.
  - **`AGENTS.md`.** Nel blocco dei container si aggiungono:

    ```
    docker build -t latex-chat-compiler compiler
    docker run --rm -p 127.0.0.1:8001:8000 latex-chat-compiler   # POST http://127.0.0.1:8001/compile
    ```

- **Depends on.** 6, 9

### 11. Far inoltrare `/api/` da nginx alla pipeline

- **What.** Inoltrare da nginx alla pipeline le richieste che iniziano con `/api/`, senza impedire a
  `web` di partire da sola.
- **Where.** `web/nginx.conf`.
- **How.**
  - **Cosa resta.** `listen 8080`, `root`, `index` e `location /` restano come sono.
  - **Il nuovo blocco `location /api/`.** Il nome della pipeline sta in una variabile. Con una
    variabile nginx non cerca il nome all'avvio ma con il `resolver`, quando arriva la richiesta.
    Senza variabile, nginx si ferma all'avvio se non trova `pipeline`, come dice la nota di m01 in
    `ROADMAP.md`.
  - **Il resolver.** È il DNS interno di Docker, `127.0.0.11`, che la documentazione di Docker
    indica per le reti create dall'utente.
  - **`proxy_pass` senza percorso.** Passa l'indirizzo della richiesta così com'è, quindi
    `/api/status` arriva alla pipeline come `/api/status`.
  - **Niente `proxy_buffering off`.** Lo aggiunge m08 (Override 2).
  - **`web` da sola.** Con `docker run`, sulla rete predefinita, `127.0.0.11` non esiste: `/api/*`
    risponde `502` entro i 5 secondi di `resolver_timeout`, invece dei 30 predefiniti, e la pagina
    resta servita.

  ```nginx
  resolver 127.0.0.11 valid=10s ipv6=off;
  resolver_timeout 5s;

  location /api/ {
      set $pipeline_upstream http://pipeline:8000;
      proxy_pass $pipeline_upstream;
  }
  ```

  - **Prova.** Dopo `docker build -t latex-chat-web web` e il `docker run` di `AGENTS.md`,
    `http://127.0.0.1:8080/` mostra la pagina e `curl -i http://127.0.0.1:8080/api/status` risponde
    `502` entro circa 5 secondi.
  - **Se nginx non parte da solo.** In quel caso la variabile non basta: è una deviazione da
    registrare in `DECISIONS.md` e da discutere con l'utente.
- **Depends on.** —

### 12. Scrivere il compose e i suoi comandi

- **What.** Avviare i tre container con un comando, su due reti, con `web` che parte solo dopo la
  pipeline.
- **Where.** `compose.yaml` nella radice; `AGENTS.md`, sezione «Comandi».
- **How.**
  - **Progetto e servizi.** `name: latex-chat`. Ogni servizio si costruisce dalla sua cartella:
    `build: ./web`, `build: ./pipeline`, `build: ./compiler`. `ollama` non c'è.
  - **Reti.**
    - `frontend`: rete normale, con `web` e `pipeline`;
    - `backend`: `internal: true`, con `pipeline` e `compiler`.

    Così `web` non vede `compiler`, `compiler` non ha internet e la pipeline può uscire su internet
    (servirà a m06).
  - **Porte.** Solo `web` pubblica una porta: `"127.0.0.1:8080:8080"`. Pipeline e compilatore non
    hanno `ports`.
  - **Ordine di avvio.** La pipeline ha un `healthcheck` che interroga `/api/status` con Python, che
    è già nell'immagine. `web` ha `depends_on: pipeline: condition: service_healthy`: secondo la
    documentazione di Compose, aspetta che la pipeline sia «healthy» prima di partire.

    ```yaml
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/status', timeout=2)"]
      interval: 2s
      timeout: 3s
      retries: 15
    ```

  - **`AGENTS.md`.** Nel blocco dei container si aggiungono:

    ```
    docker compose up --build    # web, pipeline e compiler; pagina su http://127.0.0.1:8080
    docker compose down
    ```

- **Depends on.** 5, 9, 11

## Criteri di accettazione

- [x] AC-1 → passo 4: `pipeline/fixtures/document.tex` coincide carattere per carattere con il
      testo del passo 4. `shasum -a 256 pipeline/fixtures/document.tex` dà
      `75dc16e22ed41fefa252c788207cd2d62c1eeb7c7f4ab3e7ac77d80d5ba58ad3`.
- [x] AC-2 → passo 8: `compiler/fixtures/document.pdf` si apre e mostra il titolo «Documento di
      prova», la frase «Questo documento è fisso: il sistema non converte ancora il testo scritto
      in chat.» e la formula ∫₀^∞ e^(−x²) dx = √π / 2. Il suo SHA-256 è
      `9a0dfae5edc541e14063226d5805571f9c95ad2d8f4be1de04d0be2bfff8452c`, e `docs/prova.pdf` non
      esiste più.
- [x] AC-3 → passi 5, 9: le immagini `latex-chat-pipeline` e `latex-chat-compiler` si costruiscono,
      i container si avviano, e `ls -R /app` nelle due immagini non mostra `tests`.
- [x] AC-4 → passi 4, 5: `GET /api/status` sulla pipeline risponde `200` `{"status": "ok"}`, sia
      nello unit test sia sul container avviato da solo.
- [x] AC-5 → passi 8, 9: `POST /compile` con `{"tex": "qualunque testo"}` risponde `200`, tipo
      `application/pdf`, con gli stessi byte di `compiler/fixtures/document.pdf`.
- [x] AC-6 → passo 8: `POST /compile` con corpo vuoto, corpo non JSON, senza `tex` o con `tex` non
      testuale risponde `400`, senza PDF.
- [ ] AC-7 → passo 12: `docker compose up --build`, scritto in `AGENTS.md` sezione «Comandi», avvia
      i tre container; `ollama` non c'è. (manuale: non spuntare, riportare come in attesa)
- [ ] AC-8 → passo 12: con il compose avviato, `docker compose ps` mostra come unica porta
      pubblicata `127.0.0.1:8080->8080/tcp`, di `web`. (manuale: non spuntare, riportare come in
      attesa)
- [ ] AC-9 → passi 11, 12: dal browser, `http://127.0.0.1:8080/api/status` risponde `200`
      `{"status": "ok"}`, e `http://127.0.0.1:8080/` mostra la pagina. (manuale: non spuntare,
      riportare come in attesa)
- [ ] AC-10 → passo 12:
      `docker compose exec compiler python -c "import urllib.request; urllib.request.urlopen('https://example.com', timeout=5)"`
      fallisce. (manuale: non spuntare, riportare come in attesa)
- [ ] AC-11 → passo 12: `docker compose exec web wget -q -T 5 -O- http://compiler:8000/` fallisce,
      perché il nome non si risolve. (manuale: non spuntare, riportare come in attesa)
- [ ] AC-12 → passo 12: dal container `pipeline`, `POST http://compiler:8000/compile` con
      `{"tex": "x"}` restituisce il PDF:
      `docker compose exec pipeline python -c "import json, urllib.request as u; r = u.urlopen(u.Request('http://compiler:8000/compile', data=json.dumps({'tex': 'x'}).encode(), headers={'Content-Type': 'application/json'})); print(r.status, r.headers['Content-Type'], r.read(5))"`
      stampa `200 application/pdf b'%PDF-'`. (manuale: non spuntare, riportare come in attesa)
- [ ] AC-13 → passo 12: subito dopo `docker compose up --build`, la prima volta che
      `http://127.0.0.1:8080/` mostra la pagina, anche `http://127.0.0.1:8080/api/status` risponde
      `200`. (manuale: non spuntare, riportare come in attesa)
- [ ] AC-14 → passo 11: `web` avviata da sola con il `docker run` di `AGENTS.md` mostra la pagina
      su `http://127.0.0.1:8080`, e `/api/status` risponde `502` entro circa 5 secondi. (manuale:
      non spuntare, riportare come in attesa)
- [x] AC-15 → passi 4, 8: in `pipeline/` e in `compiler/`, `uv run pytest`, `uv run ruff check .`,
      `uv run ruff format --check .` e `uv run ty check` passano, con coverage almeno al 90%.
- [ ] AC-16 → passi 6, 10: in una PR, un unit test di `pipeline` o di `compiler` reso volutamente
      fallito rende rosso `unit-tests (ubuntu-latest)`, e i controlli richiesti dal ruleset di
      `main` compaiono con i loro nomi attuali. Ogni azione git per questa prova (commit di prova,
      push, revert) solo su istruzione esplicita dell'utente. (manuale: non spuntare, riportare
      come in attesa)
- [x] AC-17 → passo 1: l'utente ha confermato che chi lavora alla logica della pipeline è stato
      avvisato prima della creazione di `pipeline/`. (manuale: non spuntare, riportare come in
      attesa)
- [x] AC-18 → passi 2, 7: nessun riferimento al workspace uv resta nelle istruzioni e nella CI.
      - **Ricerca:** `grep -rnwE 'workspace|all-packages|members|testpaths' AGENTS.md README.md .github/`
        e `grep -rn 'uv sync --package' AGENTS.md README.md .github/` non trovano niente, e nella
        radice non esistono `pyproject.toml`, `uv.lock` né `.python-version`.
      - **Ammessi:** i riferimenti in `docs/skeleton/ARCHITECTURE.md`, che si aggiorna in Learn, e
        in `docs/milestones/`.
      - **Risultati di oggi (commit `5963063`):**
        - `AGENTS.md`: righe 12, 119, 130, 131 e 153;
        - `.github/workflows/test.yml`: righe 28, 30, 32 e 33;
        - `.github/workflows/lint.yml`: righe 24 e 26.

## Registro delle decisioni

Quando una decisione presa durante il lavoro devia da questo piano o lo estende, aggiungere subito
una riga, con la decisione e il suo perché, a `DECISIONS.md` accanto a questo piano.

## Tasks

### Group 1 — pipeline autonoma, nel container e in CI

- *Branch* `m01-t1-pipeline`
- *Depends on* nothing
- *Try it* `docker build -t latex-chat-pipeline pipeline`, poi
  `docker run --rm -p 127.0.0.1:8000:8000 latex-chat-pipeline` e
  `curl -i http://127.0.0.1:8000/api/status`

- [x] **1.1 Sostituire il workspace uv con il progetto `pipeline`** — passi 1–4, 6
  - *Done when* l'utente ha confermato l'avviso del passo 1 prima di creare `pipeline/`; nella
    radice non ci sono `pyproject.toml`, `uv.lock` né `.python-version`; da `pipeline/` passano
    `uv run pytest` (coverage almeno 90%), `uv run ruff check .`, `uv run ruff format --check .` e
    `uv run ty check`; lo SHA-256 di `pipeline/fixtures/document.tex` è quello del passo 4
  - *Satisfies* AC-1, AC-4, AC-15, AC-16, AC-17
  - *Commit* `feat(pipeline): replace uv workspace with standalone pipeline project`
- [x] **1.2 Scrivere l'immagine della pipeline** — passo 5
  - *Done when* la prova del passo 5 riesce: `curl` risponde `200` `{"status":"ok"}` e
    `ls -R /app` nell'immagine non mostra `tests`
  - *Satisfies* AC-3, AC-4
  - *Commit* `feat(pipeline): add docker image`
- [x] **1.3 Aggiornare `AGENTS.md` per le componenti Python autonome** — passo 7
  - *Done when* i due `grep` del passo 7 non trovano niente
  - *Satisfies* AC-18
  - *Commit* `docs(repo): document standalone python components`

### Group 2 — il compilatore

- *Branch* `m01-t2-compiler`
- *Depends on* Group 1

- [x] **2.1 Creare il progetto `compiler` con il PDF fisso e `POST /compile`** — passo 8
  - *Done when* da `compiler/` passano `uv run pytest` (coverage almeno 90%),
    `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check`;
    `docs/prova.pdf` non esiste più e lo SHA-256 di `compiler/fixtures/document.pdf` è quello del
    passo 8
  - *Satisfies* AC-2, AC-5, AC-6, AC-15
  - *Commit* `feat(compiler): return fixed pdf from compile endpoint`
- [x] **2.2 Scrivere l'immagine del compilatore** — passo 9
  - *Done when* la prova del passo 9 riesce: il PDF scaricato ha gli stessi byte di
    `compiler/fixtures/document.pdf` e `ls -R /app` nell'immagine non mostra `tests`
  - *Satisfies* AC-3, AC-5
  - *Commit* `feat(compiler): add docker image`
- [x] **2.3 Aggiungere il compilatore alla CI e ad `AGENTS.md`** — passo 10
  - *Done when* `test.yml` e `lint.yml` hanno i passi di `compiler` dentro i job esistenti, con i
    nomi dei job invariati, e `AGENTS.md` ha i comandi `docker` del compilatore
  - *Satisfies* AC-16
  - *Commit* `chore(compiler): add compiler to ci and agent commands`

### Group 3 — inoltro da nginx e compose

- *Branch* `m01-t3-compose`
- *Depends on* Group 1, Group 2

- [x] **3.1 Far inoltrare `/api/` da nginx alla pipeline** — passo 11
  - *Done when* la prova del passo 11 riesce: `web` avviata da sola mostra la pagina e
    `/api/status` risponde `502` entro circa 5 secondi
  - *Satisfies* AC-14
  - *Commit* `feat(web): proxy api requests to pipeline`
- [ ] **3.2 Scrivere il compose e i suoi comandi** — passo 12
  - *Done when* con `docker compose up --build` le verifiche manuali di AC-7…AC-13 riescono
  - *Satisfies* AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13
  - *Commit* `feat(repo): add compose file for the three containers`
