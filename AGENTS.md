# latex-chat-assistant

Pagina web in forma di chat che converte italiano naturale (formule dettate a parole comprese) in un
PDF LaTeX, con anteprima e download del PDF e del sorgente. Componenti, ognuna in un container
Docker: `web` → `pipeline` → `compiler`. La pipeline chiama il modello linguistico (LLM).

## Documenti

| Documento | Quando leggerlo |
|---|---|
| `docs/handoff.md` | se esiste, per primo: dice dove si era rimasti |
| `docs/architettura-generale.md` | per requisiti, componenti e decisioni già prese |
| `docs/web.md`, `pipeline.md`, `llm.md`, `compiler.md` | prima di lavorare su quella parte; se il file manca, vale l'architettura |
| `docs/new-component.md` | prima di iniziare una componente nuova |
| `docs/testing.md` | prima di scrivere codice o test, e prima di pubblicare un branch |
| `docs/python.md` | prima di toccare codice o dipendenze Python |
| `docs/<componente>-piano.md` | per sapere quale task viene dopo |
| `docs/agents/issue-tracker.md` | per leggere o creare un ticket |
| `CONTEXT.md` | per usare i termini del prodotto nel loro significato |

Ogni componente ha la sua cartella, con dentro codice, configurazione e test. In radice stanno
`scripts/` (strumenti del repo), `tests/` (test che non appartengono a una componente) e `docs/`.

## Lingua

Prosa, documentazione e ticket in italiano. Identificatori, nomi di file, commenti nel codice,
branch, commit e titoli di PR in inglese.

## Spiegare il lavoro

Chi segue il lavoro deve capire tutto quello che si fa, mentre si fa. Si spiega in chat, in italiano
semplice, definendo ogni termine tecnico la prima volta che compare.

- **Prima di un task:** cosa si farà, a cosa serve nel progetto, quali file si toccano.
- **Durante:** per ogni passo, cosa fa e perché si fa così, anche per configurazione, dipendenze e
  comandi.
- **A task finito:** cosa è cambiato file per file, come provarlo, con quale esito è stato provato,
  cosa resta da fare.
- **A fase di un piano finita:** cosa funziona adesso, come si collegano le parti, quale fase viene
  dopo.

## Il percorso di un task

Un task è la cosa più piccola che si descrive in una riga. Un ticket = un task = un branch = una PR.
Funzionalità, correzioni e refactoring hanno un ticket; le piccole modifiche a documentazione o
configurazione possono non averlo.

1. **Ticket:** leggerlo in `docs/tickets/`, o crearlo se manca (`docs/agents/issue-tracker.md`).
2. **Branch:** nuovo, da `main` aggiornato.
3. **Codice e test:** nello stesso task (`docs/testing.md`). Una dipendenza nuova si chiede
   all'utente prima di aggiungerla.
4. **Controlli:** lanciare in locale quelli delle parti toccate (`docs/testing.md`) finché passano,
   e spuntare il task nella lista di check.
5. **Pubblicazione:** commit, `git push`, poi ci si ferma. La PR la scrive e la apre l'utente su
   GitHub; l'agente usa `gh pr create` solo se l'utente lo chiede.
6. **Merge:** lo fa il collega dopo la revisione, in squash (su `main` resta un commit per PR). Il
   branch resta come storico.

`main` è protetto: ci si arriva solo con una PR approvata e con i controlli verdi.

La descrizione della PR segue `.github/pull_request_template.md`: cosa cambia, come è stato testato
(unit, e2e eseguiti o no, con esito), quale file di ticket realizza.

## Nomi

Tipo = `feat`, `fix`, `refactor`, `test`, `docs`, `chore` (configurazione, dipendenze).
Tutto minuscolo, con i trattini.

| Cosa | Forma | Esempio |
|---|---|---|
| Branch | `<tipo>/<componente>-<descrizione-breve>` | `feat/web-model-selector` |
| Titolo PR e commit | `<tipo>(<componente>): <verbo all'imperativo> ...` | `fix(pipeline): reject empty text` |

Per il lavoro che non appartiene a una componente, al posto di `<componente>` si scrive `repo`.
