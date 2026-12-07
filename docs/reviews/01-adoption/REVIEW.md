# Revisione dell'adozione

**Intento:** i nuovi documenti riportano ogni fatto delle fonti, fedeli al codice.

**Oggetto:** branch `adopt-workflow` rispetto a `main`, modifiche non ancora in un commit comprese:
`docs/ideation/IDEA.md`, `docs/skeleton/ARCHITECTURE.md`, `docs/skeleton/ROADMAP.md`,
`GLOSSARY.md`, `docs/adr/0001-*`, `docs/adr/0002-*`, `AGENTS.md`. Fonti: `docs-legacy/`,
`README.md`, `CONTEXT.md`, `.github/pull_request_template.md`, il vecchio `AGENTS.md` di `main`.
Escluso: `docs/ADOPTION.md`.

**Non letto per intero:** di `docs-legacy/scheletro_chat.html` il CSS e il codice dei canvas di
loader e mascotte, solo scorsi.

## Rilievi

| # | Dove | Problema | Decisione | Perché |
|---|---|---|---|---|
| 1 | `ARCHITECTURE.md`, Test | Vitest dato per conforme al criterio del corso, aperto nelle fonti | scartato | confermato dall'utente durante l'adozione |
| 2 | `ROADMAP.md`, lavoro in parallelo | m06 descritta in parallelo a m02–m04 e fuori dalla pagina, ma viene dopo m04 e tocca `web` | corretto | testo riscritto: in parallelo solo la prova di `ollama` e m05 senza l'ultimo task |
| 3 | `ROADMAP.md`, regola delle dipendenze | m05 non può mai partire: dipende dalla prova di `ollama`, che non entra in `main`, e da un task di m04 | corretto | la regola nomina le due eccezioni |
| 4 | `ROADMAP.md`, introduzione | end-to-end con l'LLM finto chiesti anche a m10, che può venire prima di m05 | corretto | con l'LLM finto solo dopo m05 |
| 5 | `ROADMAP.md`, m06 e m07 | job che fallisce prima che esista l'evento `failed` (m08): la pagina resta in attesa; dipendenza di m07 poco chiara | rimandato | domanda sotto m06 e m07, per il Refine; dipendenza riscritta |
| 6 | `ROADMAP.md`, m01 | persi il buffering spento per SSE e il motivo per cui `web` deve partire da sola | corretto | entrambi in m01 |
| 7 | `.github/pull_request_template.md` | sezione «Ticket» con un percorso che non esiste più | corretto | la sezione diventa «Task» del `PLAN.md` |
| 8 | `README.md`, `web/index.html`, `CONTEXT.md`, mockup | riferimenti a documenti spostati o superati | corretto | `index.html` subito; il resto con la decisione sugli originali |
| 9 | tutti | manca lo stato dell'approvazione del professore | scartato | approvazione confermata dall'utente durante l'adozione |
| 10 | `ROADMAP.md`, m01 | «in corso» senza branch, cartella o codice | scartato | stato indicato dall'utente: il lavoro è partito con i ticket dello skeleton; il branch nasce al Refine |
| 11 | `AGENTS.md` | commit e push dell'agente e lingua del merge contro le regole personali dell'utente | scartato | `AGENTS.md` descrive il processo del team; la lingua del merge è decisa dall'utente |
