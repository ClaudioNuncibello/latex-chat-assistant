# Componente `compiler`

Compila il `.tex` in un ambiente isolato e restituisce il PDF. Cosa deve fare a regime è in
`docs/architettura-generale.md` (sezioni 5.2 e 8).

**Per adesso è uno skeleton**: non compila. Restituisce sempre il PDF di
`compiler/fixtures/document.pdf`, qualunque `.tex` riceva.

## Stack

| Parte | Scelta |
|---|---|
| Linguaggio | Python, workspace uv (`docs/python.md`) |
| API HTTP | FastAPI, eseguita con Uvicorn |

TeX Live non c'è ancora.

## File

```
compiler/
  pyproject.toml
  Dockerfile
  .dockerignore
  fixtures/
    document.pdf          # il PDF fisso
  latex_compiler/
    api.py
  tests/
    unit/
```

## API verso `pipeline`

Porta 8000, raggiungibile solo dalla rete Docker.

| Richiesta | Corpo | Risposta |
|---|---|---|
| `POST /compile` | `{"tex": "..."}` | `200` `application/pdf` |

`422` con l'errore del compilatore è riservato a quando si compilerà davvero.

## Il PDF fisso

Si ottiene compilando `pipeline/fixtures/document.tex` su Overleaf, così i due file corrispondono. Se
cambia il `.tex`, si rigenera il PDF.

## Fuori dallo skeleton

Compilazione vera, motore (domanda A3) e isolamento della sezione 8 dell'architettura. La rete senza
accesso a internet si imposta già nel compose.

## Comandi

Si scrivono qui con il task 1.1.
