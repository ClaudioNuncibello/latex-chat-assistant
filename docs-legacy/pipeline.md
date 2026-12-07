# Componente `pipeline`

Riceve il testo dalla pagina, produce il `.tex`, lo manda al compilatore e restituisce il PDF. Cosa
deve fare a regime è in `docs/architettura-generale.md` (sezioni 4, 5 e 7).

**Per adesso è uno skeleton** (uno scheletro: tutti i collegamenti funzionano, la logica vera manca).

## Modalità *pass*

La pipeline non converte il testo e non chiama alcun modello: riceve il testo, lo ignora, manda al
compilatore il `.tex` fisso di `pipeline/fixtures/document.tex` e conserva il PDF che torna. È
provvisoria: la sostituirà l'LLM finto. Non ha badge «test mode» né `test_mode` nello stato.

## Stack

| Parte | Scelta |
|---|---|
| Linguaggio | Python, workspace uv (`docs/python.md`) |
| API HTTP | FastAPI, eseguita con Uvicorn |
| Chiamate al compilatore e test dell'API | httpx |

## File

```
pipeline/
  pyproject.toml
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

La logica di conversione (segmentazione, controlli, assemblaggio, client LLM) arriva dopo, in file
separati dentro `latex_pipeline/`, un pezzo alla volta e con i suoi test.

## API verso `web`

Porta 8000, raggiungibile solo dalla rete Docker.

| Richiesta | Corpo | Risposta |
|---|---|---|
| `GET /api/status` | | `200` `{"status": "ok"}` |
| `POST /api/jobs` | `{"text": "...", "backend": "local"}` | `202` `{"id": "..."}` |
| `GET /api/jobs/{id}/events` | | flusso SSE con l'evento finale |
| `GET /api/jobs/{id}/pdf` | | `200` `application/pdf`, mostrabile nel browser (`inline`) |
| `GET /api/jobs/{id}/tex` | | `200`, il sorgente `.tex` come testo |

- `backend` vale `local` oppure `api`; nello skeleton è accettato e ignorato.
- **SSE** (Server-Sent Events: il server manda aggiornamenti sulla stessa connessione). Nello
  skeleton c'è un solo evento, `succeeded`, con dati `{}`, e poi il flusso si chiude. Chi si collega
  a job già concluso riceve lo stesso evento. La pagina chiude la connessione quando lo riceve,
  altrimenti il browser si ricollega da solo.
- Si conserva in memoria **solo l'ultimo risultato**: per un `id` precedente, `/pdf` e `/tex`
  rispondono `404`.

## API verso `compiler`

È quella di `docs/compiler.md`. L'indirizzo viene dalla variabile d'ambiente `COMPILER_URL`, con
valore predefinito `http://compiler:8000`.

## Fuori dallo skeleton

- Esito `failed` (il nome dell'evento è riservato) e ogni gestione degli errori.
- «Modello occupato» (`409`), annulla (`DELETE /api/jobs/{id}`), stati intermedi.
- Backend disponibili e test mode in `/api/status`.

## Comandi

Si scrivono qui con il task 1.1.

## Aperto

- Lista dei PDF di una sessione, cancellata a fine sessione: da valutare dopo lo skeleton.
