# m07 Compilatore vero e isolato: decisioni

- Group 1 (task 1.1) è entrato nel branch della milestone con un fast-forward locale, senza PR:
  decisione dell'utente, perché la modifica era di poche righe.
- `pdflatex` si lancia attraverso `setpriv` con Landlock, oltre a `openin_any=p` previsto dal piano:
  la self-review ha trovato che `\pdfobj` legge file fuori dalla cartella e viola il requisito 8.
  Decisione dell'utente; motivi, prove e alternative in `docs/adr/0003-landlock-confines-pdflatex.md`.
