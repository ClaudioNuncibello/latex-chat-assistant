# m03 Dal testo al PDF allegato: decisioni

- Richieste malformate (passo 3): la risposta `400` contiene di ogni errore solo `type`, `loc` e `msg`, non il valore ricevuto. Il piano voleva un gestore uguale a quello del compiler, che però risponde `500` con `NaN` o con byte non UTF-8. Il compiler ha ancora il difetto, da correggere a parte (`SELF-REVIEW.md`, To execute 2). Decisione dell'utente nel Consolidate.
