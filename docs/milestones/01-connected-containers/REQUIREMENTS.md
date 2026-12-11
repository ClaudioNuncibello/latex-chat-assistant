# m01 Container collegati: requisiti

## Contesto

Prima milestone dello **Skeleton** (`docs/skeleton/ROADMAP.md`, m01): `web`, `pipeline` e
`compiler` partono insieme con un comando, e dal browser si raggiunge la pipeline attraverso `web`.
Pipeline e compilatore non fanno ancora lavoro vero: la pipeline risponde solo allo stato, il
compilatore restituisce sempre lo stesso PDF. Dopo m01 possono partire m02, m03, m05, m07 e m11.

Fuori scope: `ollama`; `POST /api/jobs` e le altre richieste dei job (m03); eventi SSE e inoltro
senza attese delle risposte in streaming (m08); compilazione vera e TeX Live (m07); build Docker ed
end-to-end nella CI (m04); pubblicazione delle immagini (m11); modifiche alla pagina, che non chiama
ancora `/api/*`.

## Fatti verificati nel codice

Letti al commit `31ea22e`, il 2026-12-07; il codice può essere cambiato da allora.

- Non esistono `pipeline/`, `compiler/` né un file compose. La repo non contiene file `.py`
  versionati.
- `web/nginx.conf`: ascolta sulla porta 8080 e serve i file statici, senza inoltro di `/api/*`.
- `web/Dockerfile`: due fasi, con l'immagine finale `nginxinc/nginx-unprivileged:stable-alpine` ed
  `EXPOSE 8080`. Il contesto di build è `web/`.
- `web/src/` non fa chiamate di rete: nessun `fetch` e nessun `/api`.
- `pyproject.toml` della radice: `members = []`, `testpaths = ["tests/unit"]`, coverage su tutti i
  `.py` tranne le cartelle `tests`, `fail_under = 90`.
- `.github/workflows/test.yml` esegue pytest su Linux, Windows e macOS, e salta i test finché la
  repo non ha file `.py`. `lint.yml` esegue `ruff check`, `ruff format --check` e `ty check`, dopo
  `uv sync --all-packages --locked`. Nessun workflow costruisce le immagini Docker.
- `AGENTS.md`, sezione «Una componente nuova»: elenco di ciò che ogni componente nuova deve avere, e
  `docker run` di `web` da sola su `127.0.0.1:8080`.
- `.gitignore` esclude `*.log` e `*.aux`, ma non `*.tex` né `*.pdf`.

## Requisiti

### Coordinamento

1. Prima di creare `pipeline/`, chi lavora alla logica della pipeline (m05) ne viene avvisato,
   perché non crei gli stessi file. (Roadmap)

### I due file fissi

2. La pipeline contiene un `.tex` fisso, in `pipeline/fixtures/document.tex`, con esattamente
   questo testo (Roadmap, Architecture):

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

3. Il compilatore contiene un PDF fisso, in `compiler/fixtures/document.pdf`. Una persona lo
   compila su Overleaf da quel `.tex`, perché sul Mac di sviluppo non c'è LaTeX e nell'immagine del
   compilatore non c'è TeX Live. Se cambia uno dei due file, si rigenera l'altro. (Roadmap,
   Architecture)

### Pipeline

4. `GET /api/status` risponde `200` con il JSON `{"status": "ok"}`. È l'unica richiesta della
   pipeline in m01. (Roadmap)
5. La pipeline ascolta sulla porta 8000, raggiungibile solo dalla rete Docker. (Architecture)

### Compilatore

6. `POST /compile` con corpo `{"tex": "<qualunque testo>"}` risponde `200`, con tipo
   `application/pdf` e il PDF fisso del requisito 3 come contenuto, qualunque sia il testo.
   (Roadmap, Architecture)
7. Una richiesta malformata risponde `400`, senza PDF: per esempio corpo vuoto, corpo che non è
   JSON, campo `tex` mancante o campo `tex` che non è testo. Il codice `422` resta riservato alla
   compilazione fallita, che arriva in m07. (Grilling)
8. Il compilatore ascolta sulla porta 8000, raggiungibile solo dalla rete Docker. (Architecture)

### Compose e reti

9. Un file compose nella radice avvia `web`, `pipeline` e `compiler` con un comando, documentato in
   `AGENTS.md`, sezione «Comandi». `ollama` non c'è. (Roadmap, Architecture)
10. Solo `web` pubblica una porta, e solo su `127.0.0.1:8080`. (Roadmap, Architecture)
11. `compiler` sta in una rete interna senza accesso a internet. (Roadmap, Architecture)
12. `web` raggiunge solo la pipeline, non il compilatore. ARCHITECTURE.md: «`web` raggiunge solo la
    pipeline». (Architecture)
13. Dentro il compose, dalla pipeline si raggiunge il compilatore all'indirizzo
    `http://compiler:8000`. Si verifica a mano, senza aggiungere richieste HTTP alla pipeline.
    (Grilling)

### Inoltro da `web`

14. `web` inoltra alla pipeline le richieste del browser che iniziano con `/api/`, e al browser le
    risposte. Con il compose avviato, `http://127.0.0.1:8080/api/status` risponde `200`
    `{"status": "ok"}`. Il resto degli indirizzi continua a servire la pagina. (Roadmap,
    Architecture)
15. Con il compose, appena la pagina risponde su `127.0.0.1:8080`, anche `/api/status` risponde.
    (Grilling)
16. `web` si avvia anche da sola, senza la pipeline, con il `docker run` di `AGENTS.md`, e serve la
    pagina su `http://127.0.0.1:8080`. (Roadmap)

### Qualità

17. `pipeline` e `compiler` soddisfano l'elenco «Una componente nuova» di `AGENTS.md`. I loro unit
    test, il lint, la formattazione e il controllo dei tipi passano, con coverage almeno al 90%.
    Gli unit test delle due componenti girano nella CI esistente, quindi un test che fallisce rende
    rossa la PR. (Roadmap, AGENTS.md)
18. Le immagini finali di `pipeline` e `compiler` non contengono i test. (AGENTS.md)

## Deviazioni

| Documento | Cosa dice | Requisito | Motivo |
|---|---|---|---|
| `ROADMAP.md`, m01 | l'inoltro di `/api/*` ha il buffering spento, perché gli eventi SSE arrivino subito | fuori da m01: va in m08 | decisione dell'utente: in m01 nessuna risposta arriva a pezzi, e anche l'unico evento di m03 arriva insieme alla fine della risposta. La differenza si vede solo con gli stati intermedi di m08 |
| `ROADMAP.md`, m01 | dal browser si raggiunge la pipeline; nessun requisito tra pipeline e compilatore | requisito 13: dalla pipeline si raggiunge il compilatore | decisione dell'utente: un errore nelle reti Docker emergerebbe solo in m03 |
| `ROADMAP.md`, m01 | i tre container partono con un comando; nessun requisito sull'ordine | requisito 15: quando la pagina risponde, risponde anche `/api/status` | decisione dell'utente: nel compose `web` non deve essere pronta prima della pipeline |
| `ARCHITECTURE.md`, «Pipeline e compilatore» | `POST /compile` risponde `200` oppure `422` | requisito 7: `400` per la richiesta malformata | decisione dell'utente: in m07 la pipeline deve distinguere un errore nella propria richiesta da un LaTeX che non compila |

## Domande aperte

- **Non bloccante.** Con `web` avviata da sola, cosa risponde `/api/status`? Risposta provvisoria:
  un errore del server (`5xx`), mentre la pagina resta servita. Non blocca perché in m01 nessuno
  chiama `/api/*` dalla pagina, e la roadmap chiede solo che `web` parta.
- **Non bloccante.** In m01 la pipeline può uscire su internet? Risposta provvisoria: m01 non lo
  chiede né lo vieta. L'uscita serve solo al backend API, e la decide m06.

## Criteri di accettazione

- [ ] `pipeline/fixtures/document.tex` coincide carattere per carattere con il testo del
      requisito 2.
- [ ] `compiler/fixtures/document.pdf` si apre e mostra il titolo «Documento di prova», la frase
      «Questo documento è fisso: il sistema non converte ancora il testo scritto in chat.» e la
      formula ∫₀^∞ e^(−x²) dx = √π / 2.
- [ ] Le immagini di `pipeline` e `compiler` si costruiscono, i container si avviano e le immagini
      non contengono i test.
- [ ] `GET /api/status` sulla pipeline risponde `200` `{"status": "ok"}`.
- [ ] `POST /compile` con `{"tex": "qualunque testo"}` risponde `200`, tipo `application/pdf`, con
      gli stessi byte di `compiler/fixtures/document.pdf`.
- [ ] `POST /compile` con corpo vuoto, corpo non JSON, senza `tex` o con `tex` non testuale
      risponde `400`, senza PDF.
- [ ] Un comando, scritto in `AGENTS.md` sezione «Comandi», avvia i tre container; `ollama` non
      c'è.
- [ ] Con il compose avviato, l'unica porta pubblicata è `127.0.0.1:8080`, di `web`.
- [ ] Dal browser, `http://127.0.0.1:8080/api/status` risponde `200` `{"status": "ok"}`, e
      `http://127.0.0.1:8080/` mostra la pagina.
- [ ] Dal container `compiler`, una connessione verso internet fallisce.
- [ ] Dal container `web`, una richiesta a `http://compiler:8000` fallisce.
- [ ] Dal container `pipeline`, `POST http://compiler:8000/compile` con `{"tex": "x"}` restituisce
      il PDF.
- [ ] Subito dopo il comando del compose, la prima volta che `http://127.0.0.1:8080/` mostra la
      pagina, anche `http://127.0.0.1:8080/api/status` risponde `200`.
- [ ] `web` avviata da sola con il `docker run` di `AGENTS.md` mostra la pagina su
      `http://127.0.0.1:8080`.
- [ ] `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` e `uv run ty check`
      passano, con coverage almeno al 90%.
- [ ] In una PR, un unit test di `pipeline` o di `compiler` reso volutamente fallito rende rossa la
      CI.
