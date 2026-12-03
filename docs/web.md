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

- La logica dell'interfaccia sta nella pagina, quindi nel browser. In `web` non c'è un backend
  scritto da noi.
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

I comandi sono in `AGENTS.md`.

## Stato

La pagina ha la disposizione del mockup `docs/scheletro_chat.html`: area mascotte (vuota) e area
chat con barra del titolo e storico vuoto. Sotto gli 800 px le aree sono una sopra l'altra.

In basso c'è una barra con la casella di testo e quattro pulsanti, per ora senza effetto:

| Pulsante | A cosa servirà |
|---|---|
| stato | chiedere alla pipeline su cosa sta lavorando |
| modello: locale | scegliere il modello; per ora è un finto modello locale |
| anteprima | aprire e chiudere l'anteprima, una finestra sopra il chatbot che lo copre quasi del tutto |
| invia | inviare il testo |

I passi successivi sono in `docs/web-piano.md`.

## Aperto

- I criteri del corso parlano di unit test con pytest: va confermato che per `web` vada bene Vitest.
