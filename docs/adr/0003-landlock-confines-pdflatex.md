# Landlock limita i file che pdflatex può aprire

Un documento LaTeX è un programma: alcuni suoi comandi aprono file. Il `.tex` non è attendibile,
quindi può leggere e scrivere solo nella sua cartella di compilazione, oltre a leggere i file di TeX
e quelli di `/usr/lib`, dove stanno le librerie di cui `pdftex` ha bisogno. `/usr/lib` contiene solo
file pubblici dei pacchetti Debian. A farlo rispettare è il kernel Linux: `pdflatex` parte attraverso
`setpriv`, che con **Landlock** gli toglie l'accesso a ogni percorso fuori da un elenco. L'elenco è
`FILE_ACCESS_RULES`, in `compiler/latex_compiler/engine.py`.

## Il problema

TeX Live ha già un'opzione per questo, `openin_any=p`, ma non copre tutti i comandi. `\input` e
`\openin` la rispettano. `\pdfobj`, che inserisce un file nel PDF, no: nei sorgenti di pdfTeX apre il
file senza fare quel controllo. Con la sola `openin_any=p`, questo documento riceveva `200` e un PDF
con dentro `/etc/passwd`:

```latex
\immediate\pdfobj stream file{/etc/passwd}\pdfcatalog{/X \the\pdflastobj\space 0 R}
```

## Opzioni considerate

- **Solo le opzioni di TeX** (`openin_any=p`): non basta, per il motivo sopra. Resta attiva come
  prima difesa, perché per `\input` dà un errore LaTeX leggibile.
- **Vietare i comandi pericolosi**: scartato, perché lo stesso comando ha più nomi. Tolto `\pdfobj`,
  il file usciva con `\pdfprimitive\pdfobj`; tolto anche `\pdfprimitive`, usciva con
  `\csname tex_pdfobj:D\endcsname`, il nome che gli dà LaTeX3.
- **Un namespace separato per ogni compilazione**: `unshare -Ur` è vietato nel container, e `bwrap`
  non è installato.
- **Landlock**: scelto. Vale per qualunque comando TeX, anche per quelli che non conosciamo; funziona
  con un utente non privilegiato; `setpriv` è già nell'immagine di base, quindi non serve nessuna
  dipendenza nuova.

## Prove

Fatte il 2026-12-23 su Docker Desktop per Windows (kernel 6.18, WSL2), con `setpriv` di util-linux
2.41.5 e le restrizioni del compose.

| Prova | Senza Landlock | Con Landlock |
|---|---|---|
| `\pdfobj` su `/etc/passwd`, `/proc/self/environ`, il codice del compilatore, la cartella di un'altra compilazione | il file è nel PDF | compilazione fallita, nessun PDF |
| `\pdfprimitive\pdfobj` su `/etc/passwd` | il file è nel PDF | compilazione fallita |
| `pipeline/fixtures/document.tex`, media di 5 compilazioni | 0,094 s | 0,092 s, PDF della stessa dimensione |
| Documento con più font, formule ed elenchi, media di 5 compilazioni | 0,119 s | 0,119 s, PDF della stessa dimensione |

I test `test_file_outside_the_folder_is_not_embedded`, in `compiler/tests/e2e/test_isolation.py`,
ripetono gli attacchi contro il compilatore avviato dal compose.

## Conseguenze

- **Serve Linux 6.2 o successivo.** Landlock esiste dal 5.13, ma `setpriv` chiede anche il controllo
  sul troncamento dei file, che arriva con il 6.2. Su un kernel più vecchio, o senza Landlock,
  `setpriv` esce con un errore e `pdflatex` non parte: ogni compilazione riceve `422`, e nessuna gira
  senza protezione. Provato simulando l'assenza di Landlock; non provato su un kernel più vecchio, su
  macOS, su un server Linux o nella CI.
- **Il messaggio è generico.** Su una lettura vietata pdfTeX si ferma senza scrivere l'errore nel
  log, quindi il `422` dice `compilation failed without a LaTeX error message`.
- **Un file di TeX in una cartella nuova va aggiunto all'elenco.** Altrimenti la compilazione che lo
  usa fallisce con quello stesso messaggio generico.
- **È anche una seconda difesa contro i comandi, ma non basta da sola.** L'elenco permette di
  eseguire solo `pdftex` e quello che sta in `/usr/lib`, dove oltre alle librerie ci sono alcuni
  programmi di Debian. Tolta per prova `-no-shell-escape`, `\input|"kpsewhich article.cls"` riceve
  ancora `422`.
- **Rete, tempo e memoria restano fuori.** Hanno le loro difese.
