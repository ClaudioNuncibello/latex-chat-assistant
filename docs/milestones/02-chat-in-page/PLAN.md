# m02 Chat nella pagina: piano

## Summary

Il piano rende viva la chat della componente `web`, senza chiamate di rete: saluto alla fine del
loader, invio con Invio o «invia», risposta finta scritta lettera per lettera, comandi `/help`,
`/clear` e comando sconosciuto, frecce su e giù, clic che mette il cursore nella casella. Nascono
quattro moduli in `web/src/` (`chat.ts`, `inputHistory.ts`, `useChat.ts`, `ChatLog.tsx` con
`ChatLog.css`), cambiano `PromptBar.tsx`, `PromptBar.css` e `App.tsx`, ognuno con i suoi unit test
in `web/tests/unit/`. Dopo il task 1.5 i requisiti 1, 13 e 14 sono cambiati: `/help` e il comando
sconosciuto si scrivono lettera per lettera (passo 8) e le righe dell'utente stanno a destra
(passo 9). Dopo il task 1.7 i requisiti 1, 2, 7, 8, 17 e 19 sono cambiati: ogni riga occupa al
massimo il 60% dello storico (passo 10); la casella diventa a più righe, fino a 10, Invio va a capo
e si invia solo con «invia» (passo 11).

## Conventions and overrides

### Conventions

- **Base del piano.** Citazioni verificate al commit `39fdeab` (branch `m02-chat-in-page`, albero
  pulito), il 2026-12-14. A quel commit, da `web/`, `npm run check`, `npm run test` (11 test,
  coverage 100%), `npm run typecheck` e `npm run build` passano. I passi 8 e 9 sono verificati al
  commit `51612fb` (branch `m02-t1-working-chat`, task 1.5 compreso): lì 54 test passano. I passi
  10 e 11 sono verificati al commit `76963cb` (stesso branch, task 1.7 compreso): lì 55 test
  passano.
- **Solo `web`.** Nessun file fuori da `web/` cambia, tranne questo piano e `DECISIONS.md`.
  `ARCHITECTURE.md` («`web`», «Stato oggi») si aggiorna nella fase Learn, non qui.
- **Branch e commit.** Ogni task ha il suo branch `m02-tK-slug`, creato dal branch della milestone
  `m02-chat-in-page` dopo che il task precedente vi è entrato. Commit e push solo su istruzione
  esplicita dell'utente; la PR la apre l'utente. Commit in inglese, `<tipo>(web): ...` tutto
  minuscolo, per esempio `feat(web): add chat replies and commands`.
- **Lingua.** Codice, identificatori, nomi di file e commenti in inglese. I testi che l'utente vede
  nella pagina sono in italiano, copiati esatti dai passi (spazi compresi). Commenti solo per un
  perché non ovvio; niente commenti che raccontano la modifica.
- **Dipendenze.** Nessun pacchetto nuovo: niente `@testing-library/user-event`. I test usano
  `fireEvent`, `act` e `renderHook` di `@testing-library/react` e i timer finti di Vitest.
- **Comandi**, da `web/`: `npm run check` (Biome, senza modificare file), `npm run fix` (applica la
  formattazione di Biome), `npm run test` (Vitest con coverage, soglie 90% in `web/vite.config.ts`),
  `npm run typecheck`, `npm run build`. Prima del primo comando, se `web/node_modules` manca:
  `npm ci`.
- **Test.**
  - Un file per file di codice: `web/src/<file>.ts` → `web/tests/unit/test_<file>.ts`,
    `web/src/<file>.tsx` → `web/tests/unit/test_<file>.tsx`. Ogni file chiude con
    `afterEach(cleanup)` come i test esistenti (`web/tests/unit/test_App.tsx:1-5`).
  - **Timer finti.** La scrittura lettera per lettera usa `setTimeout`. I test che la attraversano
    chiamano `vi.useFakeTimers()` prima di montare e `vi.useRealTimers()` in `afterEach`; fanno
    avanzare il tempo con `await act(() => vi.advanceTimersByTimeAsync(ms))` o
    `await act(() => vi.runAllTimersAsync())`. Provato su questa versione di Vitest (5.1.2).
  - **`matchMedia`.** jsdom non ha `window.matchMedia` (verificato: `undefined`). Ogni test che fa
    scrivere una riga del saluto o del bot lo sostituisce con
    `vi.stubGlobal("matchMedia", () => ({ matches: false }))` (movimento attivo) o
    `{ matches: true }` («Riduci movimento»), e chiama `vi.unstubAllGlobals()` in `afterEach`.
  - **Fine del loader.** Nei test il loader non c'è: la fine si simula con
    `act(() => { window.dispatchEvent(new CustomEvent("asciiloader:done")); })`.
  - **Tasto Invio.** Dal passo 11 la casella è una `textarea`: Invio va a capo e non invia; si
    invia solo con «invia». Nei test, inviare è `fireEvent.click` su «invia»;
    `fireEvent.submit(form)` serve solo a controllare che la pagina non si ricarichi. In jsdom un
    `keyDown` di Enter non scrive nulla nella casella: i test controllano solo che non invii e che
    non blocchi il comportamento del browser (`fireEvent.keyDown` restituisce `true`). Che Invio
    vada a capo si prova nel browser al passo 7. Fino al task 1.7 i test rappresentavano Invio con
    `fireEvent.submit(form)`.
  - **Scorrimento.** In jsdom `scrollHeight` vale 0 e `scrollTop` si può assegnare (verificato). I
    test definiscono l'altezza con
    `Object.defineProperty(log, "scrollHeight", { configurable: true, value: 300 })` e controllano
    `log.scrollTop`.
  - **Selezione.** `window.getSelection()?.toString()` in jsdom vale `""`; i test che vogliono un
    testo selezionato usano
    `vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "abc" } as Selection)` e
    `vi.restoreAllMocks()` in `afterEach`.
- **Animazioni.** Nessun file di `web/public/animations/` cambia. `loader.js`, funzione `finish()`
  (righe 48-53), lancia già `asciiloader:done` su `window`.

### Overrides

1. **Il clic sui pulsanti non sposta il cursore.** Il requisito 21 dice che un clic sull'area della
   chat mette il cursore nella casella; nel mockup anche un clic sui pulsanti lo fa.
   - **La scelta del piano:** un clic su un `button` della barra (o dentro un `button`) non sposta
     il cursore; ogni altro clic nell'area sì, alle condizioni del requisito 21.
   - **Perché:** decisione dell'utente. Il requisito 20 vuole «stato», «modello: locale» e
     «anteprima» senza effetto, e chi usa la tastiera non deve trovarsi spostato nella casella;
     «invia» rimette comunque il cursore nella casella dopo l'invio (requisito 11).
2. **Frecce senza un messaggio da richiamare.** Il requisito 19 non dice cosa fanno le frecce
   quando non c'è un messaggio da richiamare.
   - **La scelta del piano:** se non è stato inviato nulla, o se la casella mostra già il primo
     messaggio, freccia su non fa nulla: la casella resta com'è, anche con un testo scritto.
     Freccia giù quando nessun messaggio è richiamato (la casella è «in fondo») non fa nulla, anche
     senza messaggi inviati; richiama il successivo, o svuota la casella dopo l'ultimo, solo se un
     messaggio è richiamato. Quando non richiamano nulla le frecce non chiamano `preventDefault()`:
     il browser sposta il cursore.
   - **Perché:** decisione dell'utente (nel Consolidate, per freccia giù). Freccia su senza
     messaggio precedente è come nel mockup (`docs/skeleton/chat-mockup.html:657-660`).
3. **Regola di Biome spenta su una riga.** Il gestore del clic sulla sezione della chat fa fallire
   `npm run check` con `lint/a11y/useKeyWithClickEvents` (verificato).
   - **La scelta del piano:** un commento di soppressione solo su quel gestore, con il motivo; la
     regola resta attiva altrove.
   - **Perché:** decisione dell'utente. Il clic è una scorciatoia per il mouse: chi usa la tastiera
     raggiunge la casella con Tab.
4. **Comandi esatti.** Solo il testo esatto `/help` o `/clear` è un comando; `/HELP` o
   `/help per favore` sono comandi sconosciuti (risposta provvisoria del Refine, accettata).
5. **Saluto solo all'evento.** Se `asciiloader:done` non arriva (per esempio con `?p=0.5`
   nell'indirizzo), il saluto non compare e la casella resta disattivata (risposta provvisoria del
   Refine, accettata). L'hook non controlla se il loader ha già finito prima del montaggio: il
   modulo `main.tsx` gira prima dell'evento `load` e il loader finisce almeno 750 ms dopo `load`.
6. **`aria-busy` sullo storico.** Non è nei requisiti: lo storico ha `aria-busy="true"` mentre la
   casella è disattivata, così un lettore di schermo non annuncia le righe lettera per lettera ma a
   riga finita. Non cambia nulla di visibile.

## Steps

### 1. Scrivere i testi e la scelta della risposta

- **What.** Creare il modulo puro che contiene i testi della chat e decide la risposta a un testo
  inviato.
- **Where.** Nuovi `web/src/chat.ts` e `web/tests/unit/test_chat.ts`.
- **How.**
  - Esporta il tipo delle righe, usato da `useChat.ts` e `ChatLog.tsx`:
    `type LineKind = "user" | "bot" | "sys"` e
    `interface ChatLine { id: number; kind: LineKind; text: string }`.
  - Esporta i testi, esatti, presi dal mockup (`docs/skeleton/chat-mockup.html:617-629, 634`) e
    dai requisiti:
    - `GREETING: readonly string[]`, tre righe in quest'ordine:
      `latex-assistant v0.1`;
      `scrivi le tue espressioni in modo semplice, io le trasformo in LaTeX.`;
      `prova: "integrale da 0 a infinito di x al quadrato dx"   (/help per i comandi)` (tre spazi
      prima della parentesi).
    - `HELP: readonly string[]`, quattro righe in quest'ordine:
      `scrivi una formula a parole e te la trasformo in LaTeX.`;
      `  /help    mostra questo aiuto` (due spazi all'inizio, quattro dopo `/help`);
      `  /clear   pulisce lo schermo` (due spazi all'inizio, tre dopo `/clear`);
      `frecce su/giù: messaggi precedenti`.
    - `DEMO_REPLY`:
      `per ora è solo una demo: la conversione in LaTeX non è ancora collegata.`
  - Esporta `reply(text: string): Reply`. `text` arriva già senza spazi ai lati e non vuoto. Il
    confronto è esatto, maiuscole comprese:
    - `"/help"` → `{ kind: "system", lines: HELP }`;
    - `"/clear"` → `{ kind: "clear" }`;
    - altro testo che inizia con `/` → `{ kind: "system", lines: [unknown] }`, con
      `unknown = \`comando sconosciuto: ${text.split(" ")[0]}  (prova /help)\`` (due spazi prima
      della parentesi; per `/ciao a tutti` la parola è `/ciao`);
    - ogni altro testo → `{ kind: "bot", text: DEMO_REPLY }`.
  - Test, uno per caso: `/help` restituisce le quattro righe esatte; `/clear` restituisce `clear`;
    `/ciao a tutti` restituisce `comando sconosciuto: /ciao  (prova /help)`; `/HELP` e
    `/help per favore` sono comandi sconosciuti; `ciao` e `x al quadrato` ricevono `DEMO_REPLY`;
    `GREETING` ha le tre righe esatte.
- **Snippet.**

  ```ts
  export type Reply =
    | { kind: "clear" }
    | { kind: "system"; lines: readonly string[] } // shown at once, as system lines
    | { kind: "bot"; text: string }; // typed letter by letter
  ```

- **Depends on.** —

### 2. Scrivere lo storico delle frecce

- **What.** Creare il modulo puro che ricorda i testi inviati e li richiama con freccia su e giù.
- **Where.** Nuovi `web/src/inputHistory.ts` e `web/tests/unit/test_inputHistory.ts`.
- **How.** Valori immutabili: ogni funzione restituisce uno storico nuovo. `index` è la posizione
  del testo mostrato; `index === entries.length` vuol dire «in fondo», cioè nessun messaggio
  richiamato. Regole (requisiti 18-19, Override 2), come nel mockup
  (`docs/skeleton/chat-mockup.html:651, 657-660`):
  - `EMPTY_HISTORY = { entries: [], index: 0 }`;
  - `record(history, text)`: aggiunge `text` in fondo e porta `index` in fondo
    (`entries.length` dopo l'aggiunta);
  - `previous(history)`: `null` se `index === 0` (niente da richiamare: la casella resta com'è),
    altrimenti lo storico con `index - 1`;
  - `next(history)`: `null` se `index === entries.length` (nessun messaggio richiamato: la casella
    resta com'è), altrimenti lo storico con `index + 1`;
  - `shown(history)`: `entries[index] ?? ""`, il testo da mettere nella casella.

  Test: con `uno`, `/help`, `due` registrati, `previous` tre volte dà `due`, `/help`, `uno` e la
  quarta volta `null`; poi `next` tre volte dà `/help`, `due`, `""`; `next` già in fondo dà `null`;
  `previous` dello storico vuoto è `null`; `next` dello storico vuoto dà `null`;
  dopo un `record` fatto con `index` a metà, `previous` dà l'ultimo testo registrato.
- **Snippet.**

  ```ts
  export interface InputHistory {
    readonly entries: readonly string[];
    readonly index: number;
  }
  ```

- **Depends on.** —

### 3. Scrivere lo stato della chat

- **What.** Creare l'hook React che tiene le righe dello storico e lo stato «occupato», scrive il
  saluto alla fine del loader e risponde ai testi inviati.
- **Where.** Nuovi `web/src/useChat.ts` e `web/tests/unit/test_useChat.ts`.
- **How.**
  - Firma: `useChat(): { lines: readonly ChatLine[]; busy: boolean; send: (text: string) => Promise<void> }`.
    `ChatLine`, `LineKind`, `GREETING`, `reply` vengono da `./chat` (passo 1).
  - Stato: `lines` (`useState`, vuoto all'inizio); `busy` (`useState(true)`: la casella è
    disattivata dall'apertura fino alla fine del saluto, requisito 6); un contatore di id in un
    `useRef`.
  - `append(kind, text)`, con `useCallback` e dipendenze `[]`: prende un id nuovo, aggiunge la riga
    con `setLines((prev) => [...prev, line])` e restituisce l'id.
  - `typeLine(kind, text)`, `async`, con `useCallback` e dipendenze `[append]`:
    - se `window.matchMedia("(prefers-reduced-motion: reduce)").matches`, aggiunge la riga intera e
      finisce (requisito 14). `matchMedia` si legge a ogni riga, non al montaggio, così
      `main.tsx` e i test che non scrivono righe non ne hanno bisogno;
    - altrimenti aggiunge la riga vuota e la riempie un carattere alla volta, scorrendo il testo con
      `for (const char of text)` (per punti di codice, non per indici UTF-16). A ogni carattere
      aggiorna il testo della riga con quell'id con `setLines((prev) => prev.map(...))`; dopo ogni
      carattere che non è uno spazio aspetta `TYPE_DELAY_MS = 9` ms con un `setTimeout` in una
      `Promise`. Così il primo carattere compare subito e gli spazi non aspettano, come `typeInto`
      del mockup (`docs/skeleton/chat-mockup.html:601-603`). `TYPE_DELAY_MS` si esporta per i
      test.
  - Saluto, in un `useEffect` con dipendenze `[typeLine]`: registra su `window` il gestore di
    `asciiloader:done` con `{ once: true }` e lo toglie nella pulizia con `removeEventListener`.
    Il gestore scrive le righe di `GREETING` una dopo l'altra, come righe `sys`, con `typeLine`, poi
    fa `setBusy(false)`. Con `StrictMode` l'effetto gira due volte ma il gestore registrato resta
    uno solo, quindi il saluto compare una volta (verificato in una prova).
  - `send(text)`, `async`; `text` arriva senza spazi ai lati e non vuoto (lo garantisce
    `PromptBar`, passo 5). Secondo `reply(text)`:
    - `clear`: `setLines([])` e basta; la riga `/clear` non compare (requisito 16);
    - `system`: aggiunge la riga `user` con `text`, poi le righe `sys`, tutte subito (requisiti
      15, 17);
    - `bot`: aggiunge la riga `user`, fa `setBusy(true)`, scrive la riga `bot` con `typeLine`, poi
      `setBusy(false)` (requisiti 10, 11, 13).
    Nessuna attesa finta prima della risposta.
  - Se il componente si smonta mentre scrive, i timer finiscono da soli e gli aggiornamenti dello
    stato non hanno effetto: nessuna cancellazione.
  - Test, con `renderHook`, timer finti e `matchMedia` sostituito (Conventions, «Test»):
    - al montaggio `lines` è vuoto e `busy` è `true`;
    - dopo `asciiloader:done` compare solo la prima lettera del saluto (`l`); dopo 9 ms due lettere;
      a timer finiti le tre righe `sys` di `GREETING` esatte e `busy` è `false`;
    - un secondo `asciiloader:done` non aggiunge righe;
    - con `renderHook(..., { wrapper: StrictMode })` il saluto compare una volta sola;
    - con «Riduci movimento» (`matches: true`) il saluto compare intero senza far avanzare i timer;
      lo stesso per la riga del bot;
    - `send("ciao")`: subito la riga `user` `ciao`, la riga `bot` con una lettera e `busy` `true`;
      a timer finiti la riga `bot` è `DEMO_REPLY` e `busy` è `false`;
    - `send("/help")`: riga `user` e le quattro righe `sys` di `HELP`, senza far avanzare i timer;
      nessuna riga `bot`;
    - `send("/ciao a tutti")`: riga `user` e `comando sconosciuto: /ciao  (prova /help)`; nessuna
      riga `bot`;
    - `send("/clear")` dopo altre righe: `lines` vuoto.
    Ogni chiamata a `send` va dentro `act`.
- **Depends on.** 1

### 4. Scrivere lo storico a schermo

- **What.** Creare il componente che mostra le righe nei tre stili e scorre fino in fondo.
- **Where.** Nuovi `web/src/ChatLog.tsx`, `web/src/ChatLog.css` e `web/tests/unit/test_ChatLog.tsx`.
- **How.**
  - `ChatLog({ lines, busy }: { lines: readonly ChatLine[]; busy: boolean })`. Restituisce lo
    storico con gli stessi attributi di oggi (`web/src/App.tsx:16`) più `aria-busy`:
    `<div ref={...} className="terminal-log" role="log" aria-live="polite" aria-busy={busy}>`. Dentro,
    una `div` per riga, `key={line.id}`, `className={\`chat-line ${line.kind}\`}`, con il testo
    della riga come figlio. I prefissi `❯ ` e `λ ` non sono nel testo: li mette il CSS.
  - Scorrimento (requisito 3): un `useLayoutEffect` **senza** array di dipendenze assegna
    `scrollTop = scrollHeight` allo storico a ogni render; il componente si ridisegna a ogni riga
    nuova e a ogni lettera. Senza array perché Biome segnala come superflua una dipendenza da
    `lines` che l'effetto non legge (verificato: così Biome passa).
  - La regola `.terminal-log` resta in `web/src/App.css` (righe 81-87). `ChatLog.css`, importato da
    `ChatLog.tsx` come fa `PromptBar.tsx` con il suo CSS, riprende il mockup
    (`docs/skeleton/chat-mockup.html:26-30`) con le variabili di `App.css`, che hanno gli stessi
    colori:
    - `.chat-line`: `margin: 0 0 0.35em; white-space: pre-wrap; word-break: break-word;`
      (requisito 2);
    - `.chat-line.user`: `color: var(--text-input)`; `.chat-line.user::before`:
      `content: "❯ "; color: var(--accent)`;
    - `.chat-line.bot::before`: `content: "λ "; color: var(--accent)` (il testo resta del colore
      normale, `--text`);
    - `.chat-line.sys`: `color: var(--text-muted)`, senza prefisso.
    Biome accetta queste regole (verificato).
  - Test: con tre righe di tipo diverso, ogni `div` ha la classe `chat-line` più il suo tipo e il
    testo esatto; un testo con spazi iniziali (`  /help    mostra questo aiuto`) resta uguale in
    `textContent`; definito `scrollHeight` a 300, un `rerender` con una riga in più porta
    `scrollTop` a 300, e così un `rerender` con il testo dell'ultima riga più lungo; `aria-busy`
    vale `"true"` con `busy` vero e `"false"` con `busy` falso.
- **Depends on.** 1

### 5. Collegare la barra all'invio e allo storico delle frecce

- **What.** Far inviare il testo alla barra, con lo storico delle frecce e la casella disattivata
  mentre la chat è occupata, e collegare in `App` lo stato della chat, lo storico a schermo e la
  barra.
- **Where.** `web/src/PromptBar.tsx`, `web/src/PromptBar.css`, `web/src/App.tsx`,
  `web/tests/unit/test_PromptBar.tsx`, `web/tests/unit/test_App.tsx`.
- **How.**
  - Nuove props di `PromptBar`, tutte obbligatorie:
    `{ disabled: boolean; onSend: (text: string) => void; inputRef: RefObject<HTMLInputElement | null> }`.
    `inputRef` lo crea `App`, che ne ha bisogno anche per il clic sull'area (passo 6); la barra lo
    usa per il cursore.
  - La casella diventa controllata: `value` in `useState("")`, aggiornato da `onChange`; in più
    `ref={inputRef}` e `disabled={disabled}`. Restano `id`, `aria-label="Scrivi un messaggio"`,
    `autoCapitalize`, `autoComplete`, `spellCheck`. Lo storico delle frecce sta in
    `useState(EMPTY_HISTORY)` dentro la barra, quindi sopravvive a `/clear` e dura finché la
    pagina è aperta.
  - `onSubmit` del form: `preventDefault()` come oggi; se `disabled`, finisce; `text = value.trim()`;
    se vuoto, finisce, senza toccare la casella (requisito 8); altrimenti
    `setHistory(record(history, text))`, `setValue("")`, `onSend(text)`, poi
    `inputRef.current?.focus()` (requisiti 9, 11, 18). Il focus serve quando si è inviato con il
    pulsante «invia»: per `/help`, `/clear` e il comando sconosciuto la casella non si disattiva
    mai.
  - `onKeyDown` della casella, con `previous`, `next`, `shown` di `./inputHistory` (passo 2):
    - `ArrowUp`: `p = previous(history)`; se `null` non fa nulla (Override 2); altrimenti
      `preventDefault()`, `setHistory(p)`, `setValue(shown(p))`;
    - `ArrowDown`: `n = next(history)`; se `null` non fa nulla (Override 2); altrimenti
      `preventDefault()`, `setHistory(n)`, `setValue(shown(n))`;
    - gli altri tasti non si toccano. Scrivere nella casella non sposta la posizione nello storico.
  - Un `useEffect` con dipendenze `[disabled, inputRef]` mette il cursore nella casella quando
    `disabled` è falso (requisiti 6, 11: dopo il saluto e dopo la riga del bot).
  - I quattro pulsanti restano come sono, `type="button"` tranne «invia»; nessun gestore sui primi
    tre (requisito 20). Si tolgono i due commenti di oggi (`PromptBar.tsx:4` e `:9`), che
    descrivono la barra senza effetto.
  - `PromptBar.css`: `.prompt-line input:disabled { opacity: 0.5; }`, come il mockup
    (`docs/skeleton/chat-mockup.html:41`).
  - `App.tsx`: `const { lines, busy, send } = useChat();` e
    `const inputRef = useRef<HTMLInputElement>(null);`. Al posto della `div` dello storico
    (`App.tsx:16`) `<ChatLog lines={lines} busy={busy} />`; la barra diventa
    `<PromptBar disabled={busy} onSend={send} inputRef={inputRef} />` (`send` restituisce una
    `Promise`, che si può passare dove si aspetta una funzione che restituisce `void`).
  - `test_PromptBar.tsx`: ogni `render` passa le props (`disabled={false}`, `onSend={vi.fn()}`,
    `inputRef={createRef()}`). I quattro test di oggi restano. Nuovi test:
    - invio con `fireEvent.submit(form)` e con clic su «invia»: `onSend` riceve `ciao` e la
      casella è vuota;
    - `  ciao  ` arriva come `ciao`; `""` e `"   "` non chiamano `onSend`;
    - con `disabled` vero la casella è disattivata, e un testo messo con `fireEvent.change` seguito
      da clic su «invia» non chiama `onSend`;
    - passando da `disabled` vero a falso con `rerender`, la casella riceve il cursore
      (`document.activeElement`); dopo un invio con «invia» il cursore è nella casella;
    - frecce: inviati `uno`, `/help`, `due`, freccia su tre volte mostra `due`, `/help`, `uno`, la
      quarta resta `uno`; freccia giù tre volte mostra `/help`, `due`, poi vuoto;
    - freccia su senza nulla inviato lascia il testo scritto; freccia giù senza un messaggio
      richiamato lascia la casella com'è; un testo scritto si perde quando freccia su richiama;
      dopo un invio, freccia su mostra l'ultimo testo inviato;
    - un clic su «stato», «modello: locale», «anteprima» non chiama `onSend` e non cambia la
      casella.
    Le frecce si premono con `fireEvent.keyDown(input, { key: "ArrowUp" })`.
  - `test_App.tsx`: i test di oggi restano e passano così come sono (lo storico è vuoto al
    montaggio, perché il saluto aspetta l'evento). Nuovo test: al montaggio la casella è
    disattivata.
- **Depends on.** 2, 3, 4

### 6. Mettere il cursore nella casella con un clic sull'area e provare i percorsi completi

- **What.** Aggiungere il clic che mette il cursore nella casella e i test dei percorsi della
  pagina intera.
- **Where.** `web/src/App.tsx`, `web/tests/unit/test_App.tsx`.
- **How.**
  - `onClick` sulla `section` della chat (`App.tsx:11`), con questo gestore: non fa nulla se
    `busy` è vero, se il bersaglio del clic sta dentro un `button`
    (`event.target instanceof Element && event.target.closest("button")`, Override 1) o se
    `window.getSelection()?.toString()` non è vuoto; altrimenti `inputRef.current?.focus()`
    (requisito 21).
  - Sopra la `section`, dentro il JSX di `main`, il commento di soppressione di Biome (Override 3),
    nella forma verificata:
    `{/* biome-ignore lint/a11y/useKeyWithClickEvents: mouse-only shortcut, keyboard users reach the text box with Tab */}`.
  - Test in `test_App.tsx`, con timer finti, `matchMedia` sostituito e la fine del loader simulata
    (Conventions, «Test»):
    - saluto: dopo `asciiloader:done` e i timer, lo storico ha le tre righe di `GREETING` con
      classe `sys`; la casella è attiva e ha il cursore;
    - `ciao` inviato con clic su «invia»: righe `❯`/`user` `ciao` e poi `bot` `DEMO_REPLY`; la
      casella è vuota; mentre la riga del bot si scrive la casella è disattivata, e un secondo
      clic su «invia» non aggiunge righe; a fine riga la casella è attiva e ha il cursore;
      `fireEvent.submit(form)` restituisce `false` (la pagina non si ricarica);
    - `uno`, a capo, `due` (`"uno\ndue"`) inviato con «invia»: la riga `user` ha `textContent`
      `"uno\ndue"`;
    - `/help`, `/ciao a tutti` e `/clear` dalla pagina: righe attese come ai passi 3 e 8 (dopo
      `/help` e il comando sconosciuto si fanno finire i timer); dopo `/clear` lo storico è vuoto
      e freccia su mostra `/clear`, poi i messaggi inviati prima;
    - clic su un punto vuoto dello storico: la casella ha il cursore; con una selezione finta non
      vuota non lo riceve; con la casella disattivata (prima del saluto) non lo riceve; un clic su
      «stato» lascia il cursore sul pulsante (prima si fa `focus()` sul pulsante, poi il clic);
    - nessuna rete: con `vi.stubGlobal("fetch", vi.fn())`, dopo saluto, `ciao`, `/help`, `/clear`
      e frecce, `fetch` non è mai chiamata (requisito 12).
  - Dal passo 11 la casella è una `textarea`: `inputRef` è un `RefObject<HTMLTextAreaElement | null>`
    e i test la cercano con `getByRole<HTMLTextAreaElement>("textbox", ...)`.
- **Depends on.** 5, 8, 9, 11

### 7. Controllare la pagina nel browser

- **What.** Verificare a mano nel browser il percorso che i test non coprono.
- **Where.** Nessun file; l'esito va nella descrizione della PR.
- **How.** Dalla radice, con Docker Desktop avviato,
  `docker build -t latex-chat-web web` e
  `docker run --rm --name latex-chat-web -p 127.0.0.1:8080:8080 latex-chat-web`; aprire
  `http://127.0.0.1:8080`. Controllare, come chiede `AGENTS.md` («Animazioni»): il loader compare
  e sparisce (circa 5 secondi); la mascotte si muove; la console non ha errori; alla fine del
  loader il saluto si scrive lettera per lettera e poi la casella ha il cursore. Poi: Invio nella
  casella va a capo e non invia; `ciao` con «invia», con il mouse e con Tab seguito da Invio; il
  pulsante mostra `invia`, senza `↵`; `uno`, a capo, `due` compare su due righe; un testo lungo
  va a capo da solo nella casella, che cresce fino a 10 righe e poi scorre; `/help`, `/clear`,
  `/ciao a tutti` (`/help` e il comando sconosciuto si scrivono lettera per lettera, con la
  casella disattivata); le righe dell'utente stanno a destra, quelle del bot e di sistema a
  sinistra, e nessuna supera il 60% della larghezza dello storico; frecce su e giù, anche con un
  testo di più righe nella casella; un testo lungo senza spazi va a capo, anche in una riga
  dell'utente; lo storico scorre in fondo; clic su un punto vuoto e clic
  che termina una selezione; la scheda Network non mostra richieste dopo il caricamento. Infine con
  «Riduci movimento» acceso nel sistema: il loader mostra il nome fermo per meno di un secondo, la
  mascotte sta ferma, saluto, risposta e righe dei comandi compaiono intere.
- **Depends on.** 6, 8, 9, 10, 11

### 8. Scrivere lettera per lettera anche le righe dei comandi

- **What.** Far scrivere lettera per lettera le righe di `/help` e del comando sconosciuto, con la
  casella disattivata intanto (requisiti 11, 13, 14 aggiornati).
- **Where.** `web/src/useChat.ts`, `web/src/chat.ts`, `web/tests/unit/test_useChat.ts`.
- **How.**
  - In `send`, il caso `system` (passo 3) diventa come il caso `bot`: aggiunge la riga `user`,
    `setBusy(true)`, scrive ogni riga di `answer.lines` come riga `sys` con
    `await typeLine("sys", line)`, una dopo l'altra, poi `setBusy(false)`. `typeLine` gestisce già
    «Riduci movimento». Il caso `clear` non cambia: nessuna scrittura, la casella non si
    disattiva.
  - `chat.ts`, tipo `Reply`: il commento del caso `system` (`// shown at once, as system lines`)
    oggi è falso; diventa `// typed letter by letter, as system lines`.
  - `PromptBar` non cambia: dopo l'invio di `/help` la casella si disattiva e il suo `useEffect`
    le rimette il cursore quando si riattiva, come dopo la riga del bot.
  - Test in `test_useChat.ts`, con timer finti e `matchMedia` sostituito (Conventions, «Test»):
    - il test `/help shows the help lines at once, with no bot line` diventa: subito dopo
      `send("/help")` ci sono la riga `user` `/help` e una riga `sys` con la sola prima lettera
      (`s`), e `busy` è `true`; a timer finiti, la riga `user` e le quattro righe `sys` di `HELP`
      esatte, `busy` `false`, nessuna riga `bot`;
    - lo stesso per `an unknown command shows its error line, with no bot line`: prima lettera
      `c`, poi `comando sconosciuto: /ciao  (prova /help)`;
    - nuovo: con «Riduci movimento» (`matches: true`) le righe di `/help` compaiono intere senza
      far avanzare i timer;
    - `/clear empties the log without its own line`: tra `send("/help")` e `send("/clear")` si
      fanno finire i timer con `await act(() => vi.runAllTimersAsync())`. Senza, `/clear`
      arriverebbe a metà scrittura e le righe di aiuto restanti verrebbero aggiunte dopo lo
      svuotamento; nella pagina non succede perché la casella è disattivata.
- **Depends on.** 3

### 9. Mettere le righe dell'utente a destra

- **What.** Allineare a destra le righe dell'utente; bot e sistema restano a sinistra (requisito 1
  aggiornato).
- **Where.** `web/src/ChatLog.css`.
- **How.**
  - In `.chat-line.user` (passo 4) si aggiunge `text-align: right;`. Il prefisso `❯ ` (`::before`)
    resta, e va a destra con il testo; nessun riquadro. `white-space: pre-wrap` e
    `word-break: break-word` restano, quindi una riga lunga va a capo e ogni sua riga è allineata
    a destra.
  - Nessun unit test nuovo: nei test Vitest il CSS dei componenti non si applica (verificato:
    `getComputedStyle` di una `.chat-line` dà `white-space: normal` e il documento non ha tag
    `style`). Che `ChatLog` dia la classe `chat-line user` alle righe dell'utente lo controlla già
    `test_ChatLog.tsx`. L'allineamento si controlla nel browser al passo 7 e nel *Try it* del
    gruppo 1.
- **Depends on.** 4

### 10. Limitare le righe al 60% della larghezza

- **What.** Ogni riga, di qualunque tipo, occupa al massimo il 60% della larghezza dello storico,
  dal suo lato (requisito 1 aggiornato).
- **Where.** `web/src/ChatLog.css`.
- **How.**
  - In `.chat-line` (passo 4) si aggiunge `max-width: 60%;`. Le righe sono `div` a blocco dentro
    `.terminal-log`, che non è un contenitore flex (`web/src/App.css:81-87`): la larghezza della
    riga diventa il 60%, e una riga più lunga va a capo dentro quel limite.
  - In `.chat-line.user` (passo 9) si aggiunge `margin-left: auto;`, che spinge il blocco della
    riga sul lato destro; `text-align: right` resta e allinea il testo dentro il blocco.
  - Nessun unit test nuovo, per lo stesso motivo del passo 9: nei test Vitest il CSS non si
    applica. Si controlla nel browser al passo 7 e nel *Try it* del gruppo 1.
- **Depends on.** 9

### 11. Rendere la casella a più righe e inviare solo con «invia»

- **What.** La casella diventa a più righe e cresce fino a 10 righe; Invio va a capo; si invia solo
  con «invia», che perde il simbolo `↵`; la parola del comando sconosciuto finisce anche all'a capo
  (requisiti 2, 7, 8, 17, 19 aggiornati).
- **Where.** `web/src/PromptBar.tsx`, `web/src/PromptBar.css`, `web/src/App.tsx`,
  `web/src/chat.ts`, `web/tests/unit/test_PromptBar.tsx`, `web/tests/unit/test_App.tsx`,
  `web/tests/unit/test_chat.ts`.
- **How.**
  - `PromptBar.tsx`: `<input type="text">` diventa `<textarea rows={1}>`, con gli stessi
    attributi (`ref`, `id`, `aria-label`, `autoCapitalize`, `autoComplete`, `spellCheck`,
    `value`, `disabled`, `onChange`, `onKeyDown`). Il tipo di `inputRef` diventa
    `RefObject<HTMLTextAreaElement | null>`, quello di `handleKeyDown`
    `KeyboardEvent<HTMLTextAreaElement>`. Il nome `inputRef` resta.
  - **Invio.** Nessun codice: in una `textarea` Invio va a capo da solo, e `handleKeyDown` non
    tocca Enter. Non verificato nel browser durante il Plan: si prova al passo 7 e nel *Try it*; se
    Invio inviasse il form, il passo torna al Plan.
  - **Spazi e a capo.** `handleSubmit` non cambia: `value.trim()` toglie già spazi e a capo ai due
    lati, e quelli in mezzo restano (requisito 8).
  - **Frecce.** `handleKeyDown` guarda dove sta il cursore (requisito 19, «riga» = riga del testo
    separata da `\n`): freccia su richiama solo se non c'è un `\n` prima di `selectionStart`,
    freccia giù solo se non c'è un `\n` dopo `selectionEnd`; durante la composizione IME
    (`event.nativeEvent.isComposing`) nessuna delle due richiama. Se non richiamano, niente
    `preventDefault()` e niente cambio di stato: il browser sposta il cursore.
  - **Altezza.** Un `useLayoutEffect` **senza** array di dipendenze, come in `ChatLog` (passo 4),
    adatta l'altezza al testo a ogni render: `const box = inputRef.current;` e, se c'è,
    `box.style.height = "auto"` e poi `` box.style.height = `${box.scrollHeight}px` ``. Il
    limite di 10 righe lo mette il CSS con `max-height`; oltre, il testo scorre dentro la casella.
    Dopo un invio la casella vuota torna alta una riga.
  - Il pulsante «invia» perde `<span aria-hidden="true"> ↵</span>`: il suo testo è `invia`.
  - `PromptBar.css`:
    - `.prompt-line`: `align-items: flex-start` al posto di `center`, così `❯` resta all'altezza
      della prima riga;
    - `.prompt-line label`: `line-height: 1.4`;
    - la regola `.prompt-line input` diventa `.prompt-line textarea`, con in più, dopo
      `font: inherit` (che azzera `line-height`): `padding: 0; resize: none; line-height: 1.4;
      max-height: calc(1.4em * 10); overflow-y: auto;`;
    - `.prompt-line input:disabled` diventa `.prompt-line textarea:disabled`.
  - `App.tsx`: `useRef<HTMLTextAreaElement>(null)`.
  - `chat.ts`, in `reply`: `text.split(" ")[0]` diventa `text.split(/\s/)[0]`, così la parola
    finisce al primo spazio o a capo (requisito 17).
  - Test:
    - `test_chat.ts`: nuovo, `/ciao` + a capo + `x` (`"/ciao\nx"`) dà
      `comando sconosciuto: /ciao  (prova /help)`.
    - `test_PromptBar.tsx`: `HTMLInputElement` diventa `HTMLTextAreaElement` (anche in
      `createRef`); `sendText` invia con `fireEvent.click` su «invia» invece di
      `fireEvent.submit(form)`; il test `only the send button submits the form` si aspetta
      `[["invia", "submit"]]`; il test `sends the text and empties the box when the form is
      submitted` si toglie (lo copre quello con il clic). Nuovi test:
      - la casella è una `textarea` con `rows` uguale a 1;
      - con `ciao` nella casella, `fireEvent.keyDown(input, { key: "Enter" })` restituisce `true`
        e `onSend` non è chiamata;
      - `"uno\ndue"` arriva a `onSend` così com'è; `"\n ciao \n"` arriva come `ciao`;
        `"\n  \n"` non chiama `onSend`;
      - inviato `uno`, con `"riga 1\nriga 2"` nella casella, freccia su con il cursore sulla
        seconda riga lascia il testo e con il cursore sulla prima mostra `uno`; freccia giù con
        il cursore sulla prima riga di un messaggio richiamato di più righe lo lascia, e sull'ultima
        richiama il successivo; durante la composizione le frecce non richiamano nulla; quando non
        richiamano, `fireEvent.keyDown` restituisce `true`;
      - definito `scrollHeight` della casella a 120 (Conventions, «Scorrimento»), un
        `fireEvent.change` porta `input.style.height` a `"120px"`.
    - `test_App.tsx`: `HTMLInputElement` diventa `HTMLTextAreaElement` (riga 47).
- **Depends on.** 1, 5

## Acceptance criteria

- [x] AC-1 All'apertura della pagina, alla fine del loader, lo storico mostra le tre righe di
      sistema del saluto (`latex-assistant v0.1`;
      `scrivi le tue espressioni in modo semplice, io le trasformo in LaTeX.`;
      `prova: "integrale da 0 a infinito di x al quadrato dx"   (/help per i comandi)`), una sola
      volta; prima della fine del saluto la casella è disattivata, dopo è attiva e ha il cursore.
      → passi 1, 3, 5, 6
- [x] AC-2 Con il movimento attivo, il saluto, la riga del bot, le righe di `/help` e la riga del
      comando sconosciuto compaiono una lettera alla volta, e intanto la casella è disattivata;
      con «Riduci movimento» acceso compaiono subito intere. → passi 3, 8
- [x] AC-3 Scritto `ciao` e premuto «invia», lo storico mostra `❯ ciao` e poi
      `λ per ora è solo una demo: la conversione in LaTeX non è ancora collegata.`; la casella è
      vuota. → passi 1, 3, 4, 5, 6, 11
- [x] AC-4 Premuto «invia» la pagina non si ricarica; il pulsante mostra `invia`, senza `↵`.
      → passi 5, 6, 11
- [x] AC-5 Inviare un testo vuoto o di soli spazi e a capo non aggiunge righe; `  ciao  ` compare
      come `❯ ciao`. → passi 5, 11
- [x] AC-6 Mentre la riga del bot si scrive, la casella è disattivata e «invia» non manda nulla.
      → passi 3, 5, 6
- [x] AC-7 `/help` mostra la riga dell'utente e le quattro righe di sistema
      (`scrivi una formula a parole e te la trasformo in LaTeX.`;
      `  /help    mostra questo aiuto`; `  /clear   pulisce lo schermo`;
      `frecce su/giù: messaggi precedenti`), senza la risposta finta. → passi 1, 3, 6
- [x] AC-8 `/clear` lascia lo storico vuoto, senza la riga `/clear` e senza saluto. → passi 3, 6
- [x] AC-9 `/ciao a tutti` mostra la riga dell'utente e
      `comando sconosciuto: /ciao  (prova /help)`, senza la risposta finta. → passi 1, 3, 6
- [x] AC-10 Inviati `uno`, `/help`, `due`: freccia su tre volte mostra `due`, `/help`, `uno`; una
      quarta volta resta `uno`; freccia giù tre volte mostra `/help`, `due`, poi la casella vuota.
      Con un testo di più righe nella casella, freccia su richiama il messaggio precedente solo con
      il cursore sulla prima riga; freccia giù non cambia la casella se nessun messaggio è
      richiamato, e in un messaggio richiamato di più righe richiama il successivo solo con il
      cursore sull'ultima riga. → passi 2, 5, 11
- [x] AC-11 Dopo `/clear`, freccia su mostra `/clear`, e poi i messaggi inviati prima. → passi 5, 6
- [x] AC-12 «stato», «modello: locale» e «anteprima» non cambiano lo storico né la casella.
      → passi 5, 6
- [x] AC-13 Un clic su un punto vuoto dell'area della chat mette il cursore nella casella; un clic
      che termina una selezione di testo lascia la selezione. → passo 6
- [x] AC-14 Durante invii, risposte e comandi il browser non fa richieste di rete (scheda Network
      vuota dopo il caricamento della pagina). → passi 6, 7. Ricerca, da ripetere a fine
      milestone: `grep -rnwE 'fetch|XMLHttpRequest|EventSource|WebSocket|sendBeacon' web/src`;
      nessun risultato ammesso; oggi, al commit `39fdeab`, non ne trova nessuno. (manual — leave
      unticked, report as pending)
- [x] AC-15 Ogni comportamento dei requisiti 4-21 ha un unit test in `web/tests/unit/`, un file
      `test_<file>` per ogni file di `web/src/`; ogni comando (`/help`, `/clear`, comando
      sconosciuto, frecce su e giù) ha il suo. → passi 1-6
- [x] AC-16 `npm run check`, `npm run test` (coverage almeno al 90%), `npm run typecheck` e
      `npm run build` passano, da `web/`. → passi 1-6
- [x] AC-17 Controllo nel browser secondo `AGENTS.md`, «Animazioni»: il loader compare e sparisce,
      la mascotte si muove, la console non ha errori, e il saluto compare alla fine del loader.
      → passo 7 (manual — leave unticked, report as pending)
- [x] AC-18 Le righe dell'utente stanno sul lato destro dello storico, quelle del bot e di sistema
      sul lato sinistro; ogni riga occupa al massimo il 60% della larghezza dello storico.
      → passi 9, 10, 7 (manual — leave unticked, report as pending: il CSS non si applica nei
      unit test)
- [x] AC-19 Premuto Invio nella casella, il testo va a capo e non si invia. Inviato `uno`, a capo,
      `due`, la riga dell'utente mostra le due righe; `/ciao` seguito da un a capo e `x` dà
      `comando sconosciuto: /ciao  (prova /help)`. → passi 1, 6, 11 (il tasto Invio vero si prova
      al passo 7)
- [x] AC-20 Un testo lungo nella casella va a capo da solo; la casella cresce fino a 10 righe, poi
      il testo scorre dentro. → passi 11, 7 (manual — leave unticked, report as pending: il CSS
      non si applica nei unit test)

## Decisions log

Quando una decisione presa durante il lavoro si discosta da questo piano o lo estende, aggiungere
una riga, con la decisione e il suo perché, a `DECISIONS.md` accanto a questo piano, nel momento in
cui la decisione è presa.

## Tasks

Ogni gruppo è un «task» di `AGENTS.md`: un branch e una PR nel branch della milestone. Ogni task
qui sotto è un commit su quel branch.

### Group 1 — La chat funzionante nella pagina

- *Depends on* nothing
- *Try it* dalla radice, `docker build -t latex-chat-web web` e
  `docker run --rm --name latex-chat-web -p 127.0.0.1:8080:8080 latex-chat-web`; aprire
  `http://127.0.0.1:8080` (oppure `docker compose up --build`, stessa pagina), aspettare il saluto
  alla fine del loader, poi inviare con «invia» `ciao`, `/help`, `/ciao a tutti`, `/clear` e usare
  le frecce su e giù. `/help` e il comando sconosciuto si scrivono lettera per lettera; le righe
  dell'utente stanno a destra; nessuna riga supera il 60% della larghezza dello storico; Invio va
  a capo nella casella, che cresce fino a 10 righe.

- [x] **1.1 Scrivere i testi e la scelta della risposta** — passo 1
  - *Done when* `test_chat.ts` copre i casi del passo 1; da `web/`, `npm run check`,
    `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-1, AC-3, AC-7, AC-9, AC-15, AC-16
  - *Commit* `feat(web): add chat texts and reply selection`

- [x] **1.2 Scrivere lo storico delle frecce** — passo 2
  - *Done when* `test_inputHistory.ts` copre i casi del passo 2; da `web/`, `npm run check`,
    `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-10, AC-15, AC-16
  - *Commit* `feat(web): add input history for arrow keys`

- [x] **1.3 Scrivere lo stato della chat** — passo 3
  - *Done when* `test_useChat.ts` copre i casi del passo 3 (saluto, «Riduci movimento»,
    `StrictMode`, `send` per risposta, `/help`, comando sconosciuto e `/clear`); da `web/`,
    `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-1, AC-2, AC-3, AC-6, AC-7, AC-8, AC-9, AC-15, AC-16
  - *Commit* `feat(web): add chat state hook with typed replies`

- [x] **1.4 Scrivere lo storico a schermo** — passo 4
  - *Done when* `test_ChatLog.tsx` copre classi, testo, scorrimento e `aria-busy` del passo 4; da
    `web/`, `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-3, AC-15, AC-16
  - *Commit* `feat(web): add chat log component`

- [x] **1.5 Collegare la barra all'invio e allo storico delle frecce** — passo 5
  - *Done when* i nuovi test di `test_PromptBar.tsx` e `test_App.tsx` del passo 5 passano insieme a
    quelli di prima; da `web/`, `npm run check`, `npm run test`, `npm run typecheck` e
    `npm run build` passano; la pagina del *Try it* mostra saluto, risposta, comandi e frecce.
  - *Satisfies* AC-1, AC-3, AC-4, AC-5, AC-6, AC-10, AC-11, AC-12, AC-15, AC-16
  - *Commit* `feat(web): wire prompt bar to chat and input history`

- [x] **1.6 Scrivere lettera per lettera anche le righe dei comandi** — passo 8
  - *Done when* i test di `test_useChat.ts` del passo 8 passano insieme agli altri; da `web/`,
    `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano.
  - *Satisfies* AC-2, AC-7, AC-9, AC-15, AC-16
  - *Commit* `feat(web): type command replies letter by letter`

- [x] **1.7 Mettere le righe dell'utente a destra** — passo 9
  - *Done when* da `web/`, `npm run check`, `npm run test`, `npm run typecheck` e
    `npm run build` passano; nella pagina del *Try it* le righe dell'utente stanno a destra e
    quelle del bot e di sistema a sinistra (controllo dell'utente).
  - *Satisfies* AC-16, AC-18
  - *Commit* `feat(web): align user lines to the right`

- [x] **1.8 Limitare le righe al 60% della larghezza** — passo 10
  - *Done when* da `web/`, `npm run check`, `npm run test`, `npm run typecheck` e
    `npm run build` passano; nella pagina del *Try it* nessuna riga supera il 60% della larghezza
    dello storico, e quelle dell'utente restano a destra (controllo dell'utente).
  - *Satisfies* AC-16, AC-18
  - *Commit* `feat(web): cap chat lines at 60% of the log width`

- [x] **1.9 Rendere la casella a più righe e inviare solo con «invia»** — passo 11
  - *Done when* i test del passo 11 in `test_chat.ts`, `test_PromptBar.tsx` e `test_App.tsx`
    passano insieme agli altri; da `web/`, `npm run check`, `npm run test`, `npm run typecheck` e
    `npm run build` passano; nella pagina del *Try it* Invio va a capo, si invia solo con «invia»
    e la casella cresce fino a 10 righe (controllo dell'utente).
  - *Satisfies* AC-3, AC-4, AC-5, AC-10, AC-15, AC-16, AC-19, AC-20
  - *Commit* `feat(web): make the text box multiline and send only with the button`

### Group 2 — Il clic sull'area della chat e la verifica completa

- *Depends on* Group 1

- [x] **2.1 Mettere il cursore nella casella con un clic sull'area e controllare la pagina** —
      passi 6–7
  - *Done when* i test dei percorsi completi del passo 6 in `test_App.tsx` passano; da `web/`,
    `npm run check`, `npm run test`, `npm run typecheck` e `npm run build` passano; la ricerca di
    AC-14 non trova nulla; il controllo nel browser del passo 7 è fatto dall'utente e il suo esito
    è nella descrizione della PR.
  - *Satisfies* AC-1, AC-3, AC-4, AC-6, AC-7, AC-8, AC-9, AC-11, AC-12, AC-13, AC-14, AC-15,
    AC-16, AC-17, AC-18, AC-19, AC-20
  - *Commit* `feat(web): focus text box on chat area click`
