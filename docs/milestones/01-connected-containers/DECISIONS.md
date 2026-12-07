# m01 Container collegati: decisioni

- Task 1.3: il commento sul codice di uscita 5 di pytest in `.github/workflows/test.yml` dice «a wrong test folder» invece di «a wrong `testpaths`», perché il passo 6 chiede di tenerlo e il controllo del passo 7 (AC-18) vuole che `grep` non trovi `testpaths` in `.github/`; il significato non cambia.
- Ruleset di `main`: `unit-tests (macos-latest)` non è più un controllo obbligatorio, perché il job macOS a volte resta in coda fino a 15 minuti e il professore permette di testare anche su un solo sistema operativo. Il job continua a girare su ogni PR; i controlli obbligatori sono `unit-tests (ubuntu-latest)`, `unit-tests (windows-latest)`, `lint` e `web`.
