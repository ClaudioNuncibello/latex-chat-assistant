# Self-review — m07-real-isolated-compiler → main

**Esito** 12 finding: 9 corretti, 1 rimandato, 2 respinti. Il terzo e ultimo giro ne ha trovati 2, nessuno blocca il merge.

**Correzione non rivista** la correzione del finding 12, una frase di `docs/adr/0003-landlock-confines-pdflatex.md`, è stata scritta dopo l'ultimo giro.

**Revisionato** working tree su `3595676`, `unpinned` (`m07-real-isolated-compiler` contro `main`, diff dal merge base `7d36c4b`: 13 file, +862 −15)

**Da** Claude Code 2.1.357, claude-opus-5-6 — self-review v1.1, 2026-12-23, review by claude-sonnet-5-6

**Verifiche** e2e contro il compose: 22 su 22, con i controlli aggiunti per il finding 9. Unit test: `compiler` 34, coverage 100%; `pipeline` 50, coverage 99%. `ruff check`, `ruff format --check` e `ty check` passano in entrambe. Dopo queste prove è cambiata solo la documentazione.

**Non provato** il limite di 256 MiB di `prlimit` con un documento vero: non se ne è trovato uno che ci arrivi, e lo controlla solo lo unit test del comando. Landlock su un kernel precedente al 6.2, su macOS, su un server Linux e nella CI.

<details>
<summary>Dettagli della revisione (3 giri)</summary>

**Intento** `POST /compile` compila davvero il `.tex` ricevuto, in un container isolato con limiti di tempo e di memoria, invece di restituire un PDF fisso. Una compilazione fallita risponde `422` con i soli messaggi di errore di LaTeX, e la pipeline mette quel testo nella riga di log del job fallito.

**Regole del progetto** `docs/SELF-REVIEW-RULES.md` non presente

**Diff** `fff1c132e215f2425399ec3c87749e32c2ec79c6`

**Metadati** `c92dcb9af5a3d3ae658ac22297b8571497c1c5d4`

**Percorsi esclusi** `docs/milestones/07-real-isolated-compiler/`, mai mostrata ai revisori

## Giro 1 — `f5dabf4`, 7 finding

1. `compiler/latex_compiler/engine.py:32` — `openin_any=p` non copre `\pdfobj`: un documento mette `/etc/passwd` nel PDF con risposta `200`, contro il requisito 8 → **corretto** con Landlock (ADR 0003)
2. `compiler/tests/e2e/test_isolation.py` — i test su `/etc/passwd`, `\write18`, `\input|` e memoria passano anche senza la difesa che dicono di provare → **corretto**: casi nuovi con `/etc/hostname` e `kpsewhich`; il test della memoria prende il nome del limite che prova, quello interno di TeX. Completato con il finding 9
3. `engine.py`, `compile_latex` — il log si legge tutto: con 60 MiB serve circa 1 GiB, contro i 512 MiB del container, e cade Uvicorn → **corretto**: si legge solo il primo MiB
4. `pipeline/latex_pipeline/compiler_client.py` — gli errori separati da `\n` spezzano la riga di log del job, e un documento può scrivere righe false → **corretto**: si uniscono con ` | `
5. `engine.py`, `_BANG_ERROR` — `!pdfTeX error: ...` non ha lo spazio dopo `!`, e il `422` perde il messaggio → **corretto**
6. `docs/skeleton/ARCHITECTURE.md:6,21,91,211,220-221` — descrive ancora il PDF fisso → **rimandato** alla fase Learn, come previsto dal piano (Da eseguire 1)
7. `engine.py`, `compile_latex` — con `/tmp` pieno `write_bytes` solleva `OSError` e la risposta è `500`, non `422` → **respinto**: `422` vuol dire che il documento non compila, qui è il server ad aver finito lo spazio; servono più compilazioni insieme, e m08 prevede un solo job alla volta

## Giro 2 — `3595676`, correzioni del giro 1 e titolo del commit nuovo, 3 finding

8. `docs/adr/0003-landlock-confines-pdflatex.md:50` — chiede solo «un kernel con Landlock», ma `setpriv` chiede anche il permesso sul troncamento: prima di Linux 6.2 ogni compilazione riceve `422` → **corretto**: l'ADR chiede Linux 6.2 o successivo
9. `compiler/tests/e2e/test_isolation.py:128-216` — con Landlock attivo, senza `-no-shell-escape` o con `openin_any` e `openout_any` permissive nessun e2e fallisce → **corretto**: due test nuovi (`\pdfshellescape`, scrittura di `.hidden`) e un controllo sul messaggio di `/etc/hostname`
10. `docs/adr/0003-landlock-confines-pdflatex.md:3` — dice che un documento legge solo la sua cartella e i file di TeX, ma `\pdfobj` mette nel PDF anche un file di `/usr/lib` → **corretto** nell'ADR, con la differenza dal requisito 8 in `DECISIONS.md`: `pdftex` ha bisogno di quelle librerie, e lì ci sono solo file pubblici dei pacchetti Debian

## Giro 3 — working tree su `3595676`, correzioni del giro 2, 2 finding

11. `compiler/tests/e2e/test_isolation.py:199` — `test_hidden_file_is_not_written` passa anche se si toglie `openout_any=p` → **respinto**: senza la riga il comportamento è identico, perché `p` è già il valore predefinito di TeX Live; l'e2e scopre un valore permissivo, lo unit test scopre la riga mancante
12. `docs/adr/0003-landlock-confines-pdflatex.md:60` — dice che si possono eseguire solo `pdftex` e le librerie, ma parte anche `/usr/lib/apt/apt-helper`: chi si fida potrebbe togliere `-no-shell-escape` → **corretto**: la frase nomina i programmi di `/usr/lib` e dice che Landlock non basta da solo

## Da eseguire

1. Finding 6, nella fase Learn. I numeri di riga valgono al commit `3595676`.
   - `docs/skeleton/ARCHITECTURE.md:6,21,91,211,220-221`: il compilatore usa `pdflatex` davvero, `fixtures/` non c'è più, ci sono `engine.py` e `tests/e2e/`; il `422` è `{"detail": "<testo>"}`, con i soli errori di LaTeX, il numero di riga e al massimo 2000 caratteri.
   - Stesso file, limiti e isolamento: 10 s e 256 MiB per compilazione; nel compose 1 CPU, 512 MiB, filesystem in sola lettura e 64 MiB per `/tmp`.
   - Stesso file, tabella «Sicurezza»: Landlock, con il rimando all'ADR 0003 e Linux 6.2 come versione minima; del log si legge il primo MiB; nel log della pipeline gli errori si uniscono con ` | `.
   - `docs/skeleton/ROADMAP.md`: la domanda A3 si chiude con `pdflatex`; gli e2e di isolamento si aggiungono a m04 (CI).
   - `GLOSSARY.md`, voce **Skeleton**: «il compilatore restituisce sempre lo stesso PDF» non descrive più il sistema.

## Lezioni

- Il test di una difesa deve fallire quando quella difesa si toglie, anche se un'altra blocca lo stesso attacco: finding 2 e 9; `AGENTS.md`, «Test».
- Il testo che un documento può controllare si limita e si ripulisce prima di leggerlo o di scriverlo nel log: finding 3 e 4; `AGENTS.md`.
- Quando un documento dice cosa una difesa permette, l'elenco si confronta con la configurazione vera, requisiti di sistema compresi: finding 8, 10 e 12; `AGENTS.md`.

</details>
