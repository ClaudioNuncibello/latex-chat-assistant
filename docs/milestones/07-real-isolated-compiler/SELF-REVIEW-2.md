# Self-review 2 — m07-real-isolated-compiler → main

**Esito** 12 finding in tutto: 9 corretti, 1 rimandato, 2 respinti. Ultimo giro pulito, nessuna correzione resta da rivedere. I giri 1-3 e l'elenco dei finding sono in `SELF-REVIEW.md`.

**Revisionato** `5487649` (`m07-real-isolated-compiler` contro `main`, diff dal merge base `7d36c4b`: 13 file, +864 −15)

**Da** Claude Code 2.1.357, claude-opus-5-6 — self-review v1.1, 2026-12-23, review by claude-sonnet-5-6

**Verifiche** il giro 4 è stato fatto leggendo, senza container: Docker era spento. I test di `SELF-REVIEW.md` valgono anche per questo commit, perché dopo quelle prove è cambiata solo la documentazione.

<details>
<summary>Dettagli della revisione (giro 4)</summary>

**Intento** lo stesso di `SELF-REVIEW.md`

**Regole del progetto** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `d55c5f690467e90e3c6b61e34fde4c1f2ef6f6f8`

**Metadati** `6631b37d1b6d8973c804f6804718114059815e92`

**Percorsi esclusi** `docs/milestones/07-real-isolated-compiler/`, mai mostrata al revisore

## Giro 4 — `5487649`, correzione del finding 12 e titolo del commit nuovo, pulito

La frase di `docs/adr/0003-landlock-confines-pdflatex.md` sui programmi eseguibili corrisponde a `FILE_ACCESS_RULES`, e nessun altro punto della repo ripete quella vecchia. Il titolo `test(compiler): check each tex defence on its own` rispetta il formato di `AGENTS.md`.

## Da eseguire e lezioni

Nessuna novità: valgono le sezioni «Da eseguire» (finding 6, fase Learn) e «Lezioni» di `SELF-REVIEW.md`.

</details>
