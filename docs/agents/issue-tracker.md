# Ticket

Il tracker sono dei **file nella repo**, uno per ticket. Le issue di GitHub non si usano. Quali
lavori richiedono un ticket è scritto in `AGENTS.md`.

## Dove stanno

- `docs/tickets/<componente>/<numero>-<descrizione>.md`, per esempio
  `docs/tickets/web/2.3-chat-messages.md`. Il lavoro che non appartiene a una componente va in
  `docs/tickets/repo/`.
- `docs/<componente>-piano.md` è la **lista di check**: le fasi, l'ordine e una voce per ticket, con
  il collegamento al file.

Il `<numero>` è `fase.progressivo` e non si riusa. Il nome del file è in inglese, il testo in
italiano.

## Come è fatto un ticket

```
# <numero> <titolo>

- **Branch:** `<tipo>/<componente>-<descrizione>`
- **PR:** `<tipo>(<componente>): ...`

## Cosa fare
## Finito quando
## Bloccato da
## Note
```

Il ticket si capisce da solo, senza leggere gli altri. In «Finito quando» ci sono criteri che si
possono verificare. In «Bloccato da» ciò che deve esistere prima di iniziare. «Note» c'è solo se
serve.

## Stato

Lo stato sta solo nella lista di check: `[ ]` da fare, `[x]` fatto. La PR del task spunta la sua
voce. Un ticket nuovo si aggiunge insieme alla sua voce.
