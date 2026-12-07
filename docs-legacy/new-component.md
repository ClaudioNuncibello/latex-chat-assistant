# Iniziare una componente

La sequenza per avviare una componente nuova. I passi 1 e 2 sono solo documentazione; dal passo 3
ogni task segue il percorso di `AGENTS.md`.

## 1. Specifica

Scrivere `docs/<componente>.md`: scopo, scelte tecniche, interfacce con le altre componenti e domande
aperte. Si parte da quanto è già deciso in `docs/architettura-generale.md`.

**Finito quando:** ogni domanda che blocca il primo task ha una risposta, e le interfacce dicono cosa
entra e cosa esce.

## 2. Piano e ticket

Creare la lista di check `docs/<componente>-piano.md` e i file in `docs/tickets/<componente>/`
(`docs/agents/issue-tracker.md`). Le fasi successive alla prima si possono dettagliare più avanti.

**Finito quando:** ogni task della prima fase ha il suo ticket e la sua voce nella lista.

## 3. Scheletro

È il primo task della lista: la cartella `<componente>/` con le dipendenze, un primo file con il suo
test, il `Dockerfile` e il `.dockerignore`.

- Dove stanno i test: `docs/testing.md`.
- Componenti Python: `docs/python.md` per `pyproject.toml` e `members`, `docs/testing.md` per
  `testpaths`.

**Finito quando:** i test passano in locale e il container si costruisce e si avvia.

## 4. Controlli sulla PR

Verificare nella PR che le GitHub Action eseguano davvero i test nuovi.

- Python: bastano i workflow che ci sono; i test si attivano con il primo file `.py`.
- Altri linguaggi: serve un workflow nuovo, e chi amministra la repo aggiunge il suo controllo a
  quelli obbligatori su `main`. Il workflow parte su ogni PR, senza filtro `paths`: un controllo
  obbligatorio saltato resta in attesa e blocca il merge.

**Finito quando:** un test che fallisce rende rossa la PR.

## 5. Comandi

Scrivere in `docs/<componente>.md` come si installano le dipendenze, come si avvia la componente e
come si costruisce il container. I comandi di test e controlli vanno in `docs/testing.md`.

**Finito quando:** chi parte da una copia pulita della repo avvia la componente seguendo il
documento.
