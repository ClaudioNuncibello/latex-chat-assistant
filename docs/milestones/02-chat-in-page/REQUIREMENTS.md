# m02 Chat nella pagina: requisiti

## Context

Seconda milestone dello **Skeleton** (`docs/skeleton/ROADMAP.md`, m02), solo nella componente
`web`: si scrive nella chat e lo storico risponde con una risposta finta, ancora senza chiamate di
rete. All'apertura compare un saluto; ci sono i comandi `/help` e `/clear` e il richiamo dei
messaggi precedenti con le frecce. Non dipende da altre milestone; m03 la usa per mandare il testo
alla pipeline.

Fuori scope: chiamate a `/api/*` e allegato PDF (m03); blocco di codice LaTeX con il pulsante
«copia» (m10); effetto dei pulsanti «stato» (m08), «modello: locale» (m06) e «anteprima» (m10);
mascotte che «pensa» mentre il bot risponde; end-to-end (m04).

## Verified codebase facts

Letti al commit `8e49743`, il 2026-12-14; il codice può essere cambiato da allora.

- `web/src/App.tsx`: la sezione `Chat` contiene la barra del titolo, lo storico vuoto
  `<div className="terminal-log" role="log" aria-live="polite" />` e `<PromptBar />`. La mascotte
  è un `iframe` su `/animations/mascot.html`.
- `web/src/PromptBar.tsx`: un `form` con la casella di testo (etichetta accessibile «Scrivi un
  messaggio») e quattro pulsanti. Solo «invia» ha `type="submit"`; `onSubmit` fa solo
  `preventDefault()`. Nessun pulsante ha effetto.
- `web/src/` non fa chiamate di rete.
- `web/public/animations/loader.js`, funzione `finish()` (riga 48 circa): rimuove il loader e lancia
  `asciiloader:done` su `window`. Con «Riduci movimento» acceso il loader mostra il nome fermo e
  chiama `finish()` dopo l'evento `load` più 750 ms; altrimenti dopo almeno `minMs` (2800 ms), al
  massimo dopo `maxMs` (12000 ms). Con `?p=` nell'indirizzo l'animazione resta ferma e `finish()`
  non viene chiamata.
- `web/index.html` carica `theme.js` e `loader.js` prima di `/src/main.tsx`; `main.tsx` monta
  `<App />` dentro `StrictMode`.
- `web/public/animations/mascot.js` non espone nulla alla chat (nessun `setThinking`).
  `ARCHITECTURE.md`, sezione «Animazioni», sulla mascotte: «Non riceve nulla dalla chat».
- `docs/skeleton/chat-mockup.html` contiene la chat di riferimento in JavaScript: classi `.line.user`,
  `.line.bot`, `.line.sys` (righe 26-30), testi del saluto (funzione `greet`, righe 624-629), di
  `/help` (costante `HELP`, righe 617-622) e del comando sconosciuto (funzione `handle`, riga 634),
  storico con le frecce (righe 657-660), clic che mette il cursore nella casella (riga 661).
- Test esistenti: `web/tests/unit/test_App.tsx`, `test_PromptBar.tsx`, `test_main.tsx`. Il test
  `renders an empty message log` di `test_App.tsx` controlla che lo storico sia vuoto al montaggio;
  il test `does not reload the page when the form is submitted` di `test_PromptBar.tsx` controlla
  che l'invio non ricarichi la pagina.
- `web/vite.config.ts`: Vitest con jsdom, test in `tests/unit/test_*.{ts,tsx}`, coverage su
  `src/**/*.{ts,tsx}` con soglie al 90%.

## Requirements

### Storico

1. Lo storico (`role="log"` in `web/src/App.tsx`) mostra tre tipi di riga, con l'aspetto del mockup
   `docs/skeleton/chat-mockup.html:26-30` (Roadmap, Grilling):
   - **utente**: colore del testo scritto, preceduta da `❯ ` nel colore d'accento;
   - **bot**: preceduta da `λ ` nel colore d'accento;
   - **sistema**: colore attenuato, senza prefisso.

   Le righe dell'utente stanno sul lato destro dello storico; quelle del bot e di sistema sul lato
   sinistro, come in una chat di messaggistica. Nessun riquadro intorno alle righe: cambia solo
   l'allineamento. (Grilling, decisione dell'utente dopo il task 1.5)
2. Le righe vanno a capo dentro lo storico, anche le parole più lunghe della riga, e conservano gli
   spazi scritti, come nel mockup (`white-space: pre-wrap; word-break: break-word`). (Grilling)
3. A ogni riga nuova, e mentre una riga si scrive lettera per lettera, lo storico scorre fino in
   fondo. (Grilling)

### Saluto

4. Quando il loader lancia l'evento `asciiloader:done`, lo storico mostra il saluto: righe di
   sistema, una sola volta per apertura della pagina. (Roadmap)
5. Testo provvisorio del saluto, tre righe di sistema, in quest'ordine (vedi Open questions):
   - `latex-assistant v0.1`
   - `scrivi le tue espressioni in modo semplice, io le trasformo in LaTeX.`
   - `prova: "integrale da 0 a infinito di x al quadrato dx"   (/help per i comandi)`

   (Grilling)
6. Dall'apertura della pagina fino alla fine del saluto la casella di testo è disattivata; alla
   fine del saluto si riattiva e riceve il cursore. (Grilling)

### Invio e risposta finta

7. Il messaggio si invia con il tasto Invio nella casella di testo oppure con il pulsante «invia»;
   la pagina non si ricarica. (Roadmap, Grilling)
8. Il testo inviato perde gli spazi all'inizio e alla fine. Un testo vuoto, o fatto solo di spazi,
   non si invia e non lascia righe. (Grilling)
9. Un testo inviato compare nello storico come riga dell'utente, e la casella si svuota. (Roadmap)
10. Un testo che non inizia con `/` riceve subito, senza attese finte, una riga del bot con
    esattamente questo testo: `per ora è solo una demo: la conversione in LaTeX non è ancora
    collegata.` La risposta è sempre la stessa, qualunque sia il testo. (Roadmap, Grilling)
11. Dall'invio fino alla fine della risposta (riga del bot o righe di un comando) la casella di
    testo è disattivata, quindi non parte un secondo invio; alla fine si riattiva e riceve il
    cursore. (Grilling)
12. Nessun invio, risposta o comando fa chiamate di rete. (Roadmap)

### Effetto macchina da scrivere

13. Le righe del saluto, la riga del bot, le righe di `/help` e la riga del comando sconosciuto
    compaiono una lettera alla volta, circa 9 ms per lettera, come `typeInto` del mockup, una riga
    dopo l'altra. Solo le righe dell'utente compaiono subito intere. (Grilling, decisione
    dell'utente dopo il task 1.5)
14. Con «Riduci movimento» acceso nel sistema (`prefers-reduced-motion: reduce`) nessuna riga si
    scrive lettera per lettera: saluto, riga del bot e righe dei comandi compaiono subito intere.
    (Grilling)

### Comandi

15. `/help` aggiunge la riga dell'utente e poi, come righe di sistema, il testo provvisorio
    seguente, in quest'ordine, spazi iniziali compresi (vedi Open questions); non riceve la
    risposta finta (Roadmap, Grilling):
    - `scrivi una formula a parole e te la trasformo in LaTeX.`
    - `  /help    mostra questo aiuto`
    - `  /clear   pulisce lo schermo`
    - `frecce su/giù: messaggi precedenti`
16. `/clear` svuota lo storico, riga dell'utente `/clear` compresa; il saluto non ricompare. Non
    svuota lo storico delle frecce (requisito 19). (Roadmap, Grilling)
17. Un testo che inizia con `/` e non è `/help` né `/clear` aggiunge la riga dell'utente e una riga
    di sistema con testo provvisorio `comando sconosciuto: <parola>  (prova /help)`, con due spazi
    prima della parentesi, dove `<parola>` è il testo fino al primo spazio (per `/ciao a tutti`:
    `comando sconosciuto: /ciao  (prova /help)`). Non riceve la risposta finta. (Grilling)

### Frecce su e giù

18. Ogni testo inviato, comandi compresi, entra nello storico delle frecce così come è stato
    inviato (requisito 8). (Roadmap, Grilling)
19. Nella casella di testo, **freccia su** mette nella casella il messaggio precedente a quello
    mostrato; arrivata al primo, resta lì. **Freccia giù** mette il messaggio successivo; dopo
    l'ultimo la casella si svuota. Dopo ogni invio si riparte dal fondo: la prima freccia su mostra
    l'ultimo messaggio inviato. Un testo scritto e non inviato si perde premendo una freccia. Lo
    storico delle frecce dura finché la pagina resta aperta e sopravvive a `/clear`. (Roadmap,
    Grilling)

### Barra e clic

20. «stato», «modello: locale» e «anteprima» restano senza effetto. (Grilling)
21. Un clic sull'area della chat mette il cursore nella casella di testo, tranne quando il clic
    lascia del testo selezionato o la casella è disattivata. (Grilling)

### Qualità

22. Ogni comportamento dei requisiti 4-21 ha il suo unit test in `web/tests/unit/`, un file
    `test_<file>` per ogni file di `web/src/`; ogni comando (`/help`, `/clear`, comando
    sconosciuto, frecce su e giù) ha il suo test. Coverage di `web` almeno al 90%. (Roadmap,
    AGENTS.md)
23. `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano. (AGENTS.md)

## Deviations

| Documento | Cosa dice | Requisito | Motivo |
|---|---|---|---|
| `ROADMAP.md`, m02 | comandi `/help` e `/clear`; nulla su altri testi che iniziano con `/` | requisito 17: risposta «comando sconosciuto» | decisione dell'utente, come nel mockup: altrimenti in m03 un comando sbagliato partirebbe come job |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | il mockup risponde con un mini convertitore, un blocco di codice e il pulsante «copia» | requisito 10: una frase fissa | decisione dell'utente: il blocco con «copia» è di m10, e il convertitore sarebbe sostituito dal job in m03 |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | il mockup aspetta 700 ms prima della risposta e fa «pensare» la mascotte | requisito 10: nessuna attesa; mascotte fuori scope | `ARCHITECTURE.md` dice che la mascotte «non riceve nulla dalla chat»; senza mascotte che pensa l'attesa non serve (decisione dell'utente) |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | il mockup scrive lettera per lettera anche con «Riduci movimento» | requisito 14: con «Riduci movimento» il testo compare subito | decisione dell'utente, come già fanno loader e mascotte |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | nel mockup la casella resta attiva mentre si scrive il saluto | requisito 6: disattivata fino alla fine del saluto | decisione dell'utente: un messaggio inviato in quel momento si mescolerebbe con il saluto |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | nel mockup tutte le righe stanno a sinistra | requisito 1: le righe dell'utente a destra | decisione dell'utente dopo il task 1.5: lato diverso per utente e bot, come nelle chat di messaggistica |
| `ROADMAP.md`, «le milestone della pagina seguono il mockup» | nel mockup le righe di `/help` e del comando sconosciuto compaiono subito intere | requisito 13: anche loro lettera per lettera | decisione dell'utente dopo il task 1.5: ogni risposta della chat si scrive allo stesso modo |
| `ARCHITECTURE.md`, `web`, «Stato oggi» | storico vuoto; quattro pulsanti senza effetto, «invia» compreso | requisiti 4-21: lo storico risponde, «invia» manda il messaggio | è lo scopo della milestone; Learn aggiorna la sezione |

## Open questions

- **Non bloccante.** Testi definitivi del saluto (requisito 5), di `/help` (requisito 15) e del
  comando sconosciuto (requisito 17). Risposta provvisoria: i testi del mockup, riportati nei
  requisiti. L'utente li sostituirà; non blocca perché cambiare un testo non cambia il piano. Il
  saluto oggi promette la conversione in LaTeX, che in m02 non c'è ancora.
- **Non bloccante.** Un comando con altre parole dopo, come `/help per favore`, o scritto in
  maiuscolo, come `/HELP`, conta come comando? Risposta provvisoria: no, come nel mockup: solo il
  testo esatto `/help` o `/clear` è un comando, il resto che inizia con `/` è un comando sconosciuto
  (requisito 17). Non blocca perché il caso è raro e cambiarlo tocca solo il confronto del testo.
- **Non bloccante.** Se `asciiloader:done` non arriva (per esempio con `?p=0.5` nell'indirizzo, che
  ferma il loader), il saluto non compare e la casella resta disattivata. Risposta provvisoria: va
  bene così, perché in quel caso il loader copre comunque la pagina. Non blocca perché `?p=` serve
  solo a guardare l'animazione.

## Acceptance criteria

- [ ] All'apertura della pagina, alla fine del loader, lo storico mostra le tre righe di sistema del
      requisito 5, una sola volta; prima della fine del saluto la casella è disattivata, dopo è
      attiva e ha il cursore.
- [ ] Con il movimento attivo, il saluto, la riga del bot, le righe di `/help` e la riga del
      comando sconosciuto compaiono una lettera alla volta, e intanto la casella è disattivata;
      con «Riduci movimento» acceso compaiono subito intere.
- [ ] Scritto `ciao` e premuto Invio, lo storico mostra `❯ ciao` e poi `λ per ora è solo una demo:
      la conversione in LaTeX non è ancora collegata.`; la casella è vuota.
- [ ] Lo stesso succede premendo «invia» invece di Invio, e la pagina non si ricarica.
- [ ] Le righe dell'utente stanno sul lato destro dello storico, quelle del bot e di sistema sul
      lato sinistro.
- [ ] Inviare un testo vuoto o di soli spazi non aggiunge righe; `  ciao  ` compare come `❯ ciao`.
- [ ] Mentre la riga del bot si scrive, la casella è disattivata e Invio non manda nulla.
- [ ] `/help` mostra la riga dell'utente e le quattro righe di sistema del requisito 15, senza la
      risposta finta.
- [ ] `/clear` lascia lo storico vuoto, senza la riga `/clear` e senza saluto.
- [ ] `/ciao a tutti` mostra la riga dell'utente e `comando sconosciuto: /ciao  (prova /help)`,
      senza la risposta finta.
- [ ] Inviati `uno`, `/help`, `due`: freccia su tre volte mostra `due`, `/help`, `uno`; una quarta
      volta resta `uno`; freccia giù tre volte mostra `/help`, `due`, poi la casella vuota.
- [ ] Dopo `/clear`, freccia su mostra `/clear`, e poi i messaggi inviati prima.
- [ ] «stato», «modello: locale» e «anteprima» non cambiano lo storico né la casella.
- [ ] Un clic su un punto vuoto dell'area della chat mette il cursore nella casella; un clic che
      termina una selezione di testo lascia la selezione.
- [ ] Durante invii, risposte e comandi il browser non fa richieste di rete (scheda Network vuota
      dopo il caricamento della pagina).
- [ ] Ogni comportamento dei requisiti 4-21 ha un unit test in `web/tests/unit/`; ogni comando
      (`/help`, `/clear`, comando sconosciuto, frecce su e giù) ha il suo.
- [ ] `npm run check`, `npm run test` (coverage almeno al 90%), `npm run typecheck` e
      `npm run build` passano.
- [ ] Controllo nel browser secondo `AGENTS.md`, «Animazioni»: il loader compare e sparisce, la
      mascotte si muove, la console non ha errori, e il saluto compare alla fine del loader.
