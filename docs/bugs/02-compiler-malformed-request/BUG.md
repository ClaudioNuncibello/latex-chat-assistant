# `POST /compile` risponde 500 a certe richieste malformate

## Sintomo

`POST /compile` risponde `500` invece di `400` quando il corpo è malformato in un modo che non si
può riscrivere in JSON. La pipeline non può provocarlo, perché manda sempre una stringa. Errore già
su `main` dalla m01.

## Come riprodurlo

Dalla cartella `compiler/`, con il `TestClient` di `latex_compiler.api`, tre richieste:

- corpo `{"tex": NaN}` con `Content-Type: application/json`;
- corpo `{"tex": ["\ud800"]}` con `Content-Type: application/json` (surrogato isolato);
- byte `\xff\xfe` con `Content-Type: application/octet-stream`.

Atteso: `400`. Ottenuto: `500`.

## Diagnosi

`reject_malformed_request` in `compiler/latex_compiler/api.py` mette nella risposta `exc.errors()`,
e ogni errore contiene `input`, cioè il valore ricevuto. Se quel valore è `NaN`, un surrogato isolato
o byte non UTF-8, non si può scrivere in JSON: costruire la risposta di errore solleva a sua volta
un'eccezione, e il client riceve `500`. Causa approvata dall'utente.

## Correzione

Del valore ricevuto non si restituisce nulla: per ogni errore solo `type`, `loc` e `msg`, come fa
`reject_malformed_request` in `pipeline/latex_pipeline/api.py`. Tre casi in
`compiler/tests/unit/test_api.py`, uno per richiesta della sezione «Come riprodurlo».
