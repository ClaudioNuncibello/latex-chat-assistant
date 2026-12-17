# Sulle finestre strette lo storico non scorre

## Sintomo

Con la finestra larga al massimo 800 px (mascotte sopra, chat sotto), quando i messaggi superano lo
spazio disponibile lo storico non scorre: si allunga, e la pagina scivola in alto. Errore nato in m02.

## Come riprodurlo

Finestra 400×700, pagina aperta, attendere il saluto, inviare `/help` tre volte. Atteso: la pagina
resta ferma e scorre solo lo storico.

## Diagnosi

Sotto gli 800 px `.app` dispone i riquadri in colonna (`web/src/App.css`). Un elemento flex ha
`min-height: auto`, cioè non diventa più basso del suo contenuto: `.terminal` cresce con lo storico e
`.chat-log` non ha mai contenuto in eccesso da scorrere. Causa approvata dall'utente.

## Correzione

`min-height: 0` su `.terminal`.

Nessun test automatico: i test (jsdom) non applicano il CSS. La verifica è nel browser, con i passi di
«Come riprodurlo».
