# Componente `web`

Serve la pagina in forma di chat. Cosa deve fare la pagina è in `docs/architettura-generale.md`
(sezioni 1, 5.1 e 9).

## Stack

| Parte | Scelta |
|---|---|
| Pagina | React e TypeScript, costruita con Vite |
| Server | nginx, nell'immagine `nginxinc/nginx-unprivileged` (utente non privilegiato, porta 8080) |
| Pacchetti | npm |
| Unit test | Vitest con jsdom, coverage almeno al 90% |
| Lint e formattazione | Biome (`web/biome.json`) |

- La logica dell'interfaccia sta nella pagina, quindi nel browser. In `web` non c'è codice lato
  server scritto da noi.
- nginx serve i file statici. Quando ci sarà la pipeline, inoltrerà anche `/api/*`: il browser parla
  con un solo indirizzo e la pipeline resta sulla rete Docker.

## Container

`web/Dockerfile` ha due fasi: Node installa i pacchetti e costruisce la pagina, poi l'immagine
finale riceve solo nginx e i file statici. Il contesto di build è la cartella `web/`;
`web/.dockerignore` esclude pacchetti, file generati, test e file `.env`.

La porta si pubblica solo su `127.0.0.1`, perché la pagina non ha login.

## File

`web/` è un progetto npm autonomo, con dentro i suoi test.

```
web/
  Dockerfile
  .dockerignore
  nginx.conf
  index.html
  package.json            # dipendenze e script
  package-lock.json       # versioni bloccate, lo modifica solo npm
  tsconfig.json
  vite.config.ts          # configurazione di Vite e Vitest
  biome.json              # configurazione di lint e formattazione
  public/                 # file che Vite copia nella build senza elaborarli
    animations/
      theme.js            # colori e caratteri delle animazioni
      loader.js           # animazione di caricamento
      mascot.html         # pagina della mascotte, mostrata in un iframe
      mascot.js           # il robottino animato
  src/
    main.tsx              # monta l'applicazione nella pagina
    App.tsx               # componente principale
    App.css               # stili della pagina e colori
    PromptBar.tsx         # casella di testo e pulsanti
    PromptBar.css         # stile della barra
  tests/
    unit/
      test_main.tsx
      test_App.tsx
      test_PromptBar.tsx
```

## Dipendenze

- `web` è un progetto npm autonomo: `package.json` e `package-lock.json` stanno in `web/`. Il
  lockfile (le versioni bloccate) si modifica solo con npm.
- Una dipendenza si aggiunge da `web/` con `npm install <pacchetto>`.
- L'immagine installa dal lockfile, con `npm ci`.

## Comandi

Dalla cartella `web/` (serve Node 24):

```
npm ci                       # installa i pacchetti dal lockfile
npm run dev                  # server di sviluppo di Vite
```

Container, dalla radice:

```
docker build -t latex-chat-web web                                             # immagine
docker run --rm --name latex-chat-web -p 127.0.0.1:8080:8080 latex-chat-web    # http://127.0.0.1:8080
```

Test e controlli sono in `docs/testing.md`. Un comando nuovo si aggiunge qui.

## Animazioni

In `web/public/animations/` sta il codice solo decorativo, copiato dal mockup. È tenuto separato dal
codice React: HTML e JavaScript semplice, senza unit test,
coverage e controllo dei tipi (eccezione scritta in `docs/testing.md`). Lint e formattazione di Biome
valgono anche qui.

- `loader.js` copre la pagina all'apertura e poi si rimuove. Alla fine lancia l'evento
  `asciiloader:done`, che servirà al saluto in chat. Testi e durata sono in `CONFIG`, in cima al file.
- `mascot.html` è una pagina a sé, che `App.tsx` mostra in un `iframe` nell'area a sinistra. Il
  robottino si muove sempre, in un ciclo di 6 secondi, e non riceve nulla dalla chat. Gli occhi
  seguono il puntatore solo quando è sopra la sua area.
- `loader.js` è caricato da `index.html`; `theme.js` serve sia al loader sia alla mascotte.
- I colori di `theme.js` ripetono quelli di `src/App.css`: se cambiano, si cambiano in entrambi. Il
  colore di sfondo è ripetuto anche in `mascot.html`.
- Il JavaScript va nei file `.js`, non dentro l'HTML, così Biome lo controlla.

La CI non si accorge se un'animazione si rompe. A ogni modifica si controlla nel browser che il
loader compaia e sparisca, che la mascotte si muova e che in console non ci siano errori:

- con il movimento attivo dura circa 5 secondi; con «Riduci movimento» acceso nel sistema si vede
  solo il nome fermo per meno di un secondo, e la mascotte sta ferma;
- `?p=0.5` nell'indirizzo blocca l'animazione al 50% (solo con il movimento attivo).

## Stato

La pagina ha la disposizione del mockup `docs/scheletro_chat.html`: area mascotte con il robottino
animato e area chat con barra del titolo e storico vuoto. Sotto gli 800 px le aree sono una sopra l'altra.
All'apertura compare l'animazione di caricamento.

In basso c'è una barra con la casella di testo e quattro pulsanti, per ora senza effetto:

| Pulsante | A cosa servirà |
|---|---|
| stato | chiedere alla pipeline su cosa sta lavorando |
| modello: locale | scegliere il modello; per ora è un finto modello locale |
| anteprima | aprire e chiudere l'anteprima, una finestra sopra il chatbot che lo copre quasi del tutto |
| invia | inviare il testo |

Per lo skeleton il PDF arriva come messaggio in chat, in stile allegato. La finestra di anteprima è
rimandata e il pulsante «anteprima» resta senza effetto.

I passi successivi sono in `docs/web-piano.md`.

## Aperto

- I criteri del corso parlano di unit test con pytest: va confermato che per `web` vada bene Vitest.
