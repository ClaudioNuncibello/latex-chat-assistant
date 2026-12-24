# latex-chat-assistant

Pagina web in forma di chat che converte italiano naturale (formule dettate a parole comprese) in un
PDF LaTeX, con anteprima e download del PDF e del sorgente. Componenti, ognuna in un container
Docker: `web` → `pipeline` → `compiler`. La pipeline chiama il modello linguistico (LLM).

## Comandi

Python, dalla cartella della componente (`pipeline/`, `compiler/`):

```
uv sync                      # installa le dipendenze, strumenti di sviluppo compresi
uv run pytest                # unit test con coverage
uv run pytest tests/e2e --no-cov  # solo da compiler/, con il compose avviato: test di isolamento
uv run ruff check .          # lint
uv run ruff format .         # formattazione (--check per solo verificare)
uv run ty check              # controllo dei tipi
```

`web`, dalla cartella `web/` (serve Node 24):

```
npm ci                       # installa i pacchetti dal lockfile
npm run check                # lint e formattazione con Biome, senza modificare i file
npm run fix                  # applica formattazione e correzioni sicure di Biome
npm run test                 # unit test con Vitest e coverage
npm run typecheck            # controllo dei tipi
npm run build                # build dei file statici
npm run dev                  # server di sviluppo di Vite (non verificato)
```

Container, dalla radice. Il compilatore richiede un kernel Linux 6.2 o successivo, che con Docker
Desktop è quello della sua macchina virtuale (`docker info --format '{{.KernelVersion}}'`): senza,
ogni compilazione riceve `422` (ADR 0003).

```
docker build -t latex-chat-web web
docker run --rm --name latex-chat-web -p 127.0.0.1:8080:8080 latex-chat-web    # http://127.0.0.1:8080
docker build -t latex-chat-pipeline pipeline
docker run --rm -p 127.0.0.1:8000:8000 latex-chat-pipeline   # http://127.0.0.1:8000/api/status
docker build -t latex-chat-compiler compiler
docker run --rm -p 127.0.0.1:8001:8000 latex-chat-compiler   # POST http://127.0.0.1:8001/compile
docker compose up --build    # web, pipeline e compiler; pagina su http://127.0.0.1:8080
docker compose up --build --wait -d   # avvia in sottofondo e aspetta i controlli di salute (prima degli e2e)
docker compose down
```

End-to-end, dalla cartella `tests/e2e/` (serve Node 24 e `docker compose up --build -d --wait` attivo):

```
npm ci                               # installa Playwright e le dipendenze E2E
npx playwright install chromium      # installa il browser Chromium (la prima volta)
npm run check                        # lint e formattazione con Biome, senza modificare i file
npm run fix                          # applica formattazione e correzioni sicure di Biome
npm run typecheck                    # controllo dei tipi
npm test                             # esegue i test end-to-end su Chromium
```

Un comando nuovo si aggiunge qui.

## Regole

Il progetto segue i criteri del corso (`UNICT-Quality-Development/qd-starter-pack`): Conventional
Commits, ogni modifica a `main` con una PR revisionata, CI con linter, type checker, formatter e
test, coverage almeno al 90%. Le regole valgono per chiunque lavori nella repo.

### Lingua

Prosa, documentazione e README in italiano. Identificatori, nomi di file, commenti nel codice,
branch, commit (merge delle milestone compreso) e titoli di PR in inglese.

### Spiegare il lavoro

Chi segue il lavoro deve capire tutto quello che si fa, mentre si fa. Si spiega in chat, in italiano
semplice, definendo ogni termine tecnico la prima volta che compare.

- **Prima di un task:** cosa si farà, a cosa serve nel progetto, quali file si toccano.
- **Durante:** per ogni passo, cosa fa e perché si fa così, anche per configurazione, dipendenze e
  comandi.
- **A task finito:** cosa è cambiato file per file, come provarlo, con quale esito è stato provato,
  cosa resta da fare.
- **A milestone finita:** cosa funziona adesso, come si collegano le parti, quale milestone viene
  dopo.

### Il percorso di una milestone

Ogni milestone di `docs/skeleton/ROADMAP.md` passa da queste fasi; i suoi documenti stanno in
`docs/milestones/NN-slug/`. Ogni fase finisce con il suo documento e si ferma per l'approvazione.

1. **Refine** → `REQUIREMENTS.md`: comportamento osservabile, criteri di accettazione, fuori scope.
2. **Plan** → `PLAN.md`: decisioni tecniche e lista dei task; ogni task sta in una sessione.
3. **Act**, un task per sessione (sotto).
4. **Consolidate** → `SELF-REVIEW.md` sul branch della milestone.
5. **Learn** → milestone chiusa in `ROADMAP.md`; si aggiornano i documenti che il lavoro ha
   smentito; si scrive il messaggio di merge.

Un `HANDOFF.md` nella cartella della fase dice dove si era rimasti: se c'è, si legge per primo.

### Il percorso di un task

Un gruppo di task del `PLAN.md` = un branch = una PR; ogni task è un commit su quel branch.

1. **Branch** `mNN-gK-slug` (`K` = numero del gruppo), dal branch della milestone, al primo task del
   gruppo, quando la PR del gruppo precedente è entrata.
2. **Codice e test** nello stesso task. Una dipendenza nuova si chiede all'utente prima di
   aggiungerla.
3. **Controlli:** lanciare in locale quelli delle parti toccate finché passano; spuntare il task
   nel `PLAN.md`; ogni deviazione dal piano va in `DECISIONS.md`.
4. **Pubblicazione:** commit, `git push`, poi ci si ferma. A gruppo finito, la PR la scrive e la apre
   l'utente su GitHub; l'agente usa `gh pr create` solo se l'utente lo chiede.
5. **Merge:** lo fa il collega dopo la revisione, in squash (sul branch della milestone resta un
   commit per gruppo). Il branch del gruppo non si cancella ancora: si cancella con quello della
   milestone, quando la milestone entra in `main`.

### Branch, commit e PR

| Branch | Nasce da | Entra in |
|---|---|---|
| milestone `mNN-slug` | `main`, al Refine | `main`, con PR approvata dal collega e unita in squash |
| gruppo `mNN-gK-slug` | branch della milestone | branch della milestone, con PR revisionata e unita in squash |
| correzione `fix-slug` | `main`, per un errore già su `main` | `main` con PR; poi `main` si porta nel branch della milestone aperta |

Un branch si cancella quando il suo lavoro è in `main`: un `fix-slug` dopo il merge della sua PR; il
branch della milestone e quelli dei suoi gruppi quando la milestone entra in `main`.

`main` è protetto: ci si arriva solo con una PR approvata e con i controlli verdi. Le GitHub Action
in `.github/workflows/` girano su ogni PR; se fallisce `unit-tests (ubuntu-latest)`,
`unit-tests (windows-latest)`, `lint` o `web`, il merge è impedito. `unit-tests (macos-latest)`
non blocca.

Titoli di PR e commit: `<tipo>(<componente>): <verbo all'imperativo> ...`, tutto minuscolo, per
esempio `fix(pipeline): reject empty text`. Tipo = `feat`, `fix`, `refactor`, `test`, `docs`,
`chore` (configurazione, dipendenze). Per il lavoro che non appartiene a una sola componente, e per
il merge di una milestone, al posto di `<componente>` si scrive `repo`. Il corpo del merge di una
milestone dice cosa è stato consegnato, come verificarlo e cosa resta aperto.

La descrizione della PR segue `.github/pull_request_template.md`: cosa cambia, come è stato testato
(unit, end-to-end eseguiti o no, con esito), quali task realizza.

### Testo non attendibile

Il testo dell'utente, le risposte dell'LLM e i log di LaTeX possono essere enormi o contenere righe
di log false: si limita quanto se ne legge, e si tolgono gli a capo da ciò che finisce nel log.

### Test

- Ogni file di codice e ogni script ha i suoi unit test, scritti nello stesso task. Coverage almeno
  al 90%, altrimenti il controllo fallisce (Python: `fail_under` nel `pyproject.toml` della
  componente; `web`: soglie in `web/vite.config.ts`).
- I test stanno in `<componente>/tests/unit/`, un file `test_<file>` per ogni file testato (in
  `web`: `web/src/<file>.tsx` → `web/tests/unit/test_<file>.tsx`, e lo stesso per i `.ts`).
- Nessun test dipende da un modello vero: la pipeline si prova con l'LLM finto.
- Le immagini Docker finali non contengono i test.
- Gli end-to-end, finché non girano nella CI, si lanciano a mano quando una modifica tocca i punti
  che coprono; l'esito si riporta nella PR.

### Dipendenze

- Python: solo uv, senza `requirements.txt`. Ogni componente ha nella sua cartella il suo
  `pyproject.toml`, con il gruppo `dev`, e il suo `uv.lock`, che si modifica solo con uv. La sua
  immagine installa con `uv sync --locked --no-dev`. La configurazione di ruff è una sola, in
  `ruff.toml` nella radice: una componente nuova si aggiunge al suo `src`.
- `web`: un pacchetto si aggiunge da `web/` con `npm install <pacchetto>`; `package-lock.json` si
  modifica solo con npm; l'immagine installa con `npm ci`.

### Animazioni

`web/public/animations/` tiene il codice decorativo, separato dal codice React. Non ha unit test,
coverage né controllo dei tipi; Biome vale anche lì. La logica dell'applicazione sta fuori da quella
cartella.

- Il JavaScript va nei file `.js`, non dentro l'HTML, così Biome lo controlla.
- Alla fine `loader.js` deve lanciare `asciiloader:done` su `window`: senza quell'evento il saluto non
  parte e la casella della chat resta disattivata.
- I colori di `theme.js` ripetono quelli di `web/src/App.css`, e lo sfondo è ripetuto anche in
  `mascot.html`: si cambiano insieme.
- La CI non si accorge se un'animazione si rompe. A ogni modifica si controlla nel browser che il
  loader compaia e sparisca, che poi compaia il saluto e la casella si attivi, che la mascotte si
  muova e che in console non ci siano errori. Con il movimento attivo il loader dura circa 5
  secondi; con «Riduci movimento» acceso nel sistema si vede solo il nome fermo per meno di un
  secondo e la mascotte sta ferma. `?p=0.5` nell'indirizzo blocca l'animazione al 50% (solo con il
  movimento attivo).

### Una componente nuova

- La cartella `<componente>/` con le dipendenze, un primo file con il suo test, `Dockerfile` e
  `.dockerignore`. Python: i suoi passi in `test.yml` e `lint.yml`, dentro i job esistenti e senza
  cambiarne i nomi, che il ruleset di `main` richiede; la sua cartella in `src` di `ruff.toml`.
- Un linguaggio senza workflow: un workflow nuovo, che parte su ogni PR senza filtro `paths` (un
  controllo obbligatorio saltato resta in attesa e blocca il merge); chi amministra la repo lo
  rende obbligatorio su `main`.
- I suoi comandi si aggiungono a «Comandi».
- Finita quando i test passano in locale, il container si costruisce e si avvia, e un test che
  fallisce rende rossa la PR.

## Documenti

| Documento | Quando leggerlo |
|---|---|
| `docs/ideation/IDEA.md` | per il problema, la visione e le ipotesi ancora da verificare |
| `docs/skeleton/ARCHITECTURE.md` | prima di toccare una componente o il modo in cui parlano tra loro |
| `docs/skeleton/ROADMAP.md` | per sapere quale milestone viene dopo, da cosa dipende e le sue domande aperte |
| `GLOSSARY.md` | per usare i termini del progetto nel loro significato |
| `docs/adr/` | prima di rimettere in discussione una scelta già presa |
