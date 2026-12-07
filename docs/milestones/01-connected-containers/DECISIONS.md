# m01 Container collegati: decisioni

- Task 1.3: il commento sul codice di uscita 5 di pytest in `.github/workflows/test.yml` dice «a wrong test folder» invece di «a wrong `testpaths`», perché il passo 6 chiede di tenerlo e il controllo del passo 7 (AC-18) vuole che `grep` non trovi `testpaths` in `.github/`; il significato non cambia.
