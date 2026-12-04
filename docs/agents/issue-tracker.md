# Ticket

I ticket sono le **issue di GitHub** di questo repository e si gestiscono con `gh`. Quali lavori ne
richiedono uno è scritto in `AGENTS.md`.

## Come è fatto un ticket

- Titolo e testo in italiano.
- Un'etichetta per la componente: `web`, `pipeline` o `compiler`. Il lavoro che non appartiene a una
  componente resta senza. Sono le uniche etichette in uso: se una skill ne propone altre (per esempio
  `ready-for-agent`), non si applicano.
- Il testo ha tre parti:

```
## Cosa fare
## Finito quando
## Bloccato da
```

In «Finito quando» ci sono criteri che si possono verificare. In «Bloccato da» i numeri dei ticket
da chiudere prima (`#12`), oppure «Nessuno».

## Comandi

```
gh issue list --label web                          # ticket aperti di una componente
gh issue view <numero> --comments                  # testo e commenti
gh issue create --title "..." --body-file <file> --label web
```

La PR che chiude un ticket riporta `Closes #<numero>`: al merge il ticket si chiude da solo.

## Ticket e piani

Un **piano** (per esempio `docs/web-piano.md`) tiene le fasi e l'ordine; cosa fare in un task e
quando è finito si scrive nel ticket. I ticket si creano una fase alla volta.
