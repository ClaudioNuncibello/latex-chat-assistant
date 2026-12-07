# Lista dei task: `web`

I task per realizzare la componente `web`, in ordine. Ogni voce porta al suo ticket, che dice cosa
fare e quando è finito. Come si scrivono i ticket: `docs/agents/issue-tracker.md`.

Si prende la prima voce non spuntata. La spunta si mette nella PR del task. Un task troppo grande si
divide, e si aggiornano ticket e lista.

Stack e container sono descritti in `docs/web.md`. Gli end-to-end si scrivono con Playwright in
TypeScript.

## Skeleton

Prima di continuare le fasi si costruisce lo skeleton: tutti i container collegati, con pipeline e
compilatore finti. Traguardo: si scrive in chat, arriva il PDF allegato, si apre e si scaricano PDF
e `.tex`. Finché non è finito, vale quest'ordine:

1. [`pipeline` 1.1](tickets/pipeline/1.1-skeleton.md)
2. [`compiler` 1.1](tickets/compiler/1.1-skeleton.md)
3. [4.1 Compose](tickets/web/4.1-compose.md)
4. [4.2 Inoltro](tickets/web/4.2-api-proxy.md)
5. [`pipeline` 1.2](tickets/pipeline/1.2-pass-job.md)
6. [2.3 Messaggi](tickets/web/2.3-chat-messages.md)
7. [4.5 Invio](tickets/web/4.5-submit-text.md) e [4.6 Avanzamento](tickets/web/4.6-job-progress.md)
8. [4.13 PDF allegato](tickets/web/4.13-pdf-attachment.md)
9. [3.1 Playwright](tickets/web/3.1-playwright-setup.md) e [3.2 E2E nella CI](tickets/web/3.2-e2e-ci.md)

## Fase 1: container con configurazione base

- [x] [1.1, 1.2 e 1.3 Stack, container nginx e progetto React](tickets/web/1.1-react-container.md)
- [x] [1.4 Controlli sulla PR](tickets/web/1.4-ci-checks.md)

## Fase 2: scheletro della pagina

- [x] [2.1 Layout](tickets/web/2.1-page-layout.md)
- [x] [2.2 Chat](tickets/web/2.2-chat-input.md)
- [ ] [2.3 Messaggi](tickets/web/2.3-chat-messages.md)
- [ ] [2.4 Codice](tickets/web/2.4-latex-block.md)
- [ ] [2.5 Comandi](tickets/web/2.5-chat-commands.md)
- [x] [2.6 Mascotte](tickets/web/2.6-mascot.md)
- [x] [2.7 Loader](tickets/web/2.7-loader.md)
- [x] [2.8 Barra](tickets/web/2.8-toolbar.md)
- [ ] [2.9 Annulla e rigenera](tickets/web/2.9-job-buttons.md)
- [ ] [2.10 Anteprima](tickets/web/2.10-preview-window.md)

## Fase 3: end-to-end e pubblicazione

- [ ] [3.1 Playwright](tickets/web/3.1-playwright-setup.md)
- [ ] [3.2 E2E nella CI](tickets/web/3.2-e2e-ci.md)
- [ ] [3.3 Immagine](tickets/web/3.3-publish-image.md)

## Fase 4: pagina viva

Si inizia quando è disponibile il container della pipeline, anche solo con l'LLM finto.

- [ ] [4.1 Compose](tickets/web/4.1-compose.md)
- [ ] [4.2 Inoltro](tickets/web/4.2-api-proxy.md)
- [ ] [4.3 Stato](tickets/web/4.3-model-status.md)
- [ ] [4.4 Backend](tickets/web/4.4-backend-selector.md)
- [ ] [4.5 Invio](tickets/web/4.5-submit-text.md)
- [ ] [4.6 Avanzamento](tickets/web/4.6-job-progress.md)
- [ ] [4.7 Esiti](tickets/web/4.7-job-outcome.md)
- [ ] [4.8 Anteprima](tickets/web/4.8-pdf-preview.md)
- [ ] [4.9 Download PDF](tickets/web/4.9-pdf-download.md)
- [ ] [4.10 Sorgente](tickets/web/4.10-tex-source.md)
- [ ] [4.11 Annulla](tickets/web/4.11-cancel-job.md)
- [ ] [4.12 Rigenera](tickets/web/4.12-regenerate.md)
- [ ] [4.13 PDF allegato](tickets/web/4.13-pdf-attachment.md)
- [ ] [4.14 Stati intermedi](tickets/web/4.14-job-states.md)

## Da chiarire

- **Approvazione del professore:** l'architettura risulta ancora una bozza da far approvare;
  `docs/web.md` è stato scritto senza aspettare.
- **Test del frontend:** i criteri del corso parlano di unit test con pytest: va confermato che per
  `web` vada bene Vitest.
