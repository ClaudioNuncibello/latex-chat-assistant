# Self-review — m02-chat-in-page → main

**Outcome** 9 finding: 2 corretti, 1 rimandato, 6 scartati. L'ultimo giro non ha richiesto correzioni

**Reviewed** `aa43ad6`, stamped from working tree su `ba97f09` (`m02-chat-in-page` contro `main`, diff dal merge base `8e49743`: 14 file, +1159 −24)

**By** Claude Code, claude-opus-5-5 — self-review v1.2, 2026-12-15, review by claude-sonnet-5-5

**Verifiche** sullo stato finale, da `web/`, passano `npm run check`, `npm run typecheck`, `npm run build` e `npm run test` (76 test; coverage 100% delle righe, 96,15% dei rami). Dopo le correzioni l'utente ha provato la chat nel browser: le frecce funzionano come previsto.

<details>
<summary>Dettagli della revisione (2 giri)</summary>

**Intent** La pagina web diventa una chat funzionante: saluto dopo il loader, risposta demo fissa a ogni messaggio, `/help`, `/clear` e comando sconosciuto, testo scritto lettera per lettera (subito intero con «Riduci movimento»), frecce per richiamare i messaggi inviati, casella a più righe che si invia solo con «invia», clic sull'area della chat che mette il cursore nella casella. Nessuna chiamata di rete. Nel giro 2 l'intento comprendeva la regola nuova delle frecce: richiamano solo dalla prima riga (su) o dall'ultima (giù), dove «riga» è quella separata da un a capo.

**Project rules** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `2abd05b4d7e46e8e8a62ba23c3643fe254f45cb4`

**Metadata** `d0bfb6ed7bd91ef397cad99904ca0a05b29a082c`

Il diff e la revisione escludono `docs/milestones/02-chat-in-page/`.

Il soggetto di `aa43ad6` è stato scritto dopo l'ultimo giro, quindi il revisore non l'ha visto: `fix(web): keep the draft when arrow keys move the caret (#30)`.

## Round 1 — `ba97f09`, 6 finding

1. `web/src/PromptBar.tsx:55-70` — nella casella a più righe freccia giù cancella la bozza, anche senza messaggi inviati, e freccia su la sostituisce invece di spostare il cursore di riga → **fixed**: le frecce richiamano solo dalla prima o dall'ultima riga; requisito 19, `PLAN.md` e `DECISIONS.md` aggiornati
2. `docs/skeleton/ARCHITECTURE.md:124-132`, `docs/skeleton/ROADMAP.md:15,102` — descrivono ancora lo storico vuoto, «invia» senza effetto, l'invio con il tasto Invio e m02 «da fare»: chi inizia m03 parte da informazioni false → **deferred**: si aggiornano nella fase Learn, prima del merge in `main` (To execute 1)
3. soggetto `feat(web): add working chat to the page T1 (#26)` — `T1` maiuscolo, mentre `AGENTS.md` chiede titoli tutti minuscoli → **dismissed**: il commit è già pubblicato e correggerlo richiede un push forzato; nessuno strumento legge il titolo
4. `web/src/App.tsx:12-14` — il controllo `if (busy) return` non ha effetto, perché a chat occupata la casella è già disattivata: chi legge può crederlo necessario → **fixed**: tolto, con una riga in `DECISIONS.md`
5. `web/src/useChat.ts:18,49-58` — se `asciiloader:done` non arriva mai, la casella resta disattivata → **dismissed**: succede solo se `theme.js` o `loader.js` non si caricano, e arrivano dallo stesso server della pagina; si risolve ricaricando. Il caso `?p=` è già accettato nei requisiti
6. `web/src/ChatLog.css:1-12` — le righe al 60% della larghezza sono strette sul telefono (circa 230 px) e si discostano dal mockup → **dismissed**: limite del 60% e righe dell'utente a destra sono decisioni dell'utente (requisito 1), con le differenze dal mockup già annotate nei requisiti

## Round 2 — working tree su `ba97f09`, correzioni del giro 1 e i file di test non letti nel giro 1 (`test_chat.ts`, `test_inputHistory.ts`), 3 finding

7. `web/src/PromptBar.tsx:61,63` — le frecce con Shift, Cmd, Alt o Ctrl richiamano comunque: Shift + freccia su dalla prima riga sostituisce la bozza invece di selezionare il testo → **dismissed**: riguarda solo combinazioni meno usate ed era già così prima della correzione; l'utente ha provato la chat nel browser e le frecce funzionano come previsto
8. `web/tests/unit/test_PromptBar.tsx:190-235` — scambiando `selectionStart` e `selectionEnd` nel codice, i 76 test passano lo stesso → **dismissed**: il requisito 19 definisce il comportamento per il cursore, non per una selezione su più righe; i casi con il cursore sono coperti dai test
9. `web/tests/unit/test_chat.ts:1,5` — `afterEach(cleanup)` in un file che non mostra componenti → **dismissed**: è la convenzione del piano per tutti i file di test, e non ha effetti

## To execute

1. Finding 2 → fase Learn, prima del merge in `main`. I numeri di riga valgono al commit `ba97f09`.
   - `docs/skeleton/ARCHITECTURE.md`, `web`, «Stato oggi» (righe 124-132):
     - riga 128: lo storico non è più vuoto. Alla fine dell'animazione di caricamento mostra il
       saluto; a ogni messaggio risponde con una frase fissa, senza chiamate di rete;
     - aggiungere i comandi `/help` e `/clear` (ogni altro testo che inizia con `/` è un comando
       sconosciuto) e le frecce su e giù, che richiamano i messaggi inviati quando il cursore è
       sulla prima o sull'ultima riga;
     - righe 131-132: la casella ha più righe e si invia solo con «invia»; restano senza effetto
       «stato», «modello: locale» e «anteprima».
   - `docs/skeleton/ROADMAP.md`, riga 15: stato di m02 da «da fare» a «chiusa».
   - `docs/skeleton/ROADMAP.md`, riga 102: «Invio con il tasto Invio» diventa «Invio con il pulsante
     «invia»; il tasto Invio va a capo».

</details>
