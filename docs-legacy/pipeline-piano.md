# Lista dei task: `pipeline`

I task per realizzare la componente `pipeline`, in ordine. Ogni voce porta al suo ticket. Come si
scrivono i ticket: `docs/agents/issue-tracker.md`.

Si prende la prima voce non spuntata che non sia bloccata. La spunta si mette nella PR del task.

Specifica in `docs/pipeline.md`.

## Fase 1: skeleton

**Per adesso è uno skeleton:** la pipeline inoltra e non converte (modalità *pass*).

- [ ] [1.1 Skeleton](tickets/pipeline/1.1-skeleton.md)
- [ ] [1.2 Skeleton del percorso pass](tickets/pipeline/1.2-pass-job.md)

L'ordine che attraversa le componenti è in `docs/web-piano.md`, sezione «Skeleton».

## Fasi successive

Da dettagliare dopo lo skeleton: LLM finto e `LlmClient`, poi il passaggio della logica dalla repo di
prova, un pezzo alla volta.
