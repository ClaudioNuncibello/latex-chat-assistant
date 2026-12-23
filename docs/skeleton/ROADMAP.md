# Roadmap

Le milestone in ordine di costruzione. Ognuna consegna un comportamento osservabile e passa dal
Refine (`REQUIREMENTS.md`) e dal Plan (`PLAN.md`) prima di essere realizzata. I criteri «Finito
quando» e le domande qui sotto sono materiale per il Refine, che li verifica e li completa.

Dopo m04, ogni milestone che cambia la pagina aggiunge i suoi end-to-end, con il sistema avviato dal
compose; dopo m05, con l'LLM finto acceso.

Le milestone della pagina seguono il mockup `docs/skeleton/chat-mockup.html`. Dove la pagina già
costruita è diversa dal mockup, vale la pagina: le differenze sono decisioni prese, elencate in
«Deviations» di `docs/milestones/02-chat-in-page/REQUIREMENTS.md`.

| # | Milestone | Dipende da | Ambito | Stato |
|---|---|---|---|---|
| m01 | Container collegati | — | `pipeline`, `compiler`, `web`, compose | chiusa |
| m02 | Chat nella pagina | — | `web` | chiusa |
| m03 | Dal testo al PDF allegato (modalità *pass*) | m01, m02 | `pipeline`, `web` | chiusa |
| m04 | End-to-end nella CI | m03 | end-to-end, CI | da fare |
| — | Prova di `ollama` | — | fuori da `main` | da fare |
| m05 | Conversione con LLM finto | m01 e la prova di `ollama`; l'ultimo task m04 | `pipeline`, `web` | da fare |
| m06 | Modello vero | m05 | `pipeline`, compose, `web` | da fare |
| m07 | Compilatore vero e isolato | m01; m03 per la parte sul job che fallisce | `compiler`, `pipeline` | chiusa |
| m08 | Stato del job | m05; le cause di fallimento m06 e m07 | `pipeline`, `web` | da fare |
| m09 | Annulla e rigenera | m08 | `pipeline`, `web` | da fare |
| m10 | Documento nella pagina | m03 | `web` | da fare |
| m11 | Immagini su ghcr.io | m01 | CI | da fare |

**Lavoro in parallelo.** Una milestone si assegna a una persona, con tutte le sue parti, pagina
compresa. Si può iniziare una milestone quando quelle da cui dipende sono su `main`. La prova di
`ollama` non entra in `main`: basta che sia conclusa, con le risposte scritte in `IDEA.md`. Una
dipendenza scritta per un solo task, come l'ultimo task di m05, blocca solo quel task. Due persone
lavorano quindi in parallelo su milestone che non dipendono l'una dall'altra. Quando una milestone
entra in `main`, chi ne ha un'altra aperta porta `main` nel suo branch prima di continuare.

Da m01 a m04 si costruisce lo **skeleton**: tutti i container collegati, con la pipeline che non fa
ancora il lavoro vero; il compilatore lo fa da m07. Traguardo: si scrive in chat, arriva il PDF
allegato, si apre e si scaricano PDF e `.tex`.

Dopo m01, la prova di `ollama` e m05, tranne il suo ultimo task, procedono in parallelo a m02, m03 e
m04, sulla logica della pipeline. L'ultimo task di m05 aspetta m03 e m04; m06 viene dopo m05.

## m01 Container collegati

`web`, `pipeline` e `compiler` partono insieme con un comando, e dal browser si raggiunge la
pipeline attraverso `web`.

- **Pipeline**, solo `GET /api/status`, che risponde `200` `{"status": "ok"}`.
- **Compilatore**: `POST /compile` restituisce sempre lo stesso PDF, qualunque `.tex` riceva.
- **I due file fissi**: il `.tex` della pipeline, con il testo qui sotto, e il PDF del compilatore,
  compilato da una persona su Overleaf da quel `.tex` (sul Mac di sviluppo non c'è LaTeX, e
  nell'immagine del compilatore non c'è TeX Live). Fino a m07, che toglie il PDF fisso, se cambia
  uno dei due si rigenera l'altro.
- **Compose** con i tre container; `ollama` non c'è ancora. Solo `web` pubblica una porta, su
  `127.0.0.1:8080`. `compiler` sta già nella rete interna senza internet.
- **Inoltro di `/api/*`** da `web` alla pipeline.

```latex
\documentclass[11pt,a4paper]{article}

\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[italian]{babel}

\usepackage{amsmath}
\usepackage{amssymb}
\usepackage{amsthm}

\begin{document}

\section*{Documento di prova}

Questo documento è fisso: il sistema non converte ancora il testo scritto in chat.

\[
  \int_0^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
\]

\end{document}
```

**Finito quando:**

- i container di pipeline e compilatore si costruiscono e si avviano; `/api/status` risponde `200`
  e `POST /compile` restituisce il PDF, che si apre e corrisponde al `.tex`;
- unit test, lint e tipi delle due componenti passano, con coverage almeno al 90%, e un test che
  fallisce rende rossa la PR;
- i tre container partono con un comando, documentato;
- dal browser `/api/status` risponde;
- `web` si avvia anche da sola, senza la pipeline.

**Note:**

- Prima di creare `pipeline/`, avvisare chi lavora alla logica della pipeline, per non creare gli
  stessi file.
- FastAPI, Uvicorn e httpx sono dipendenze già approvate.
- nginx si ferma se non trova il nome della pipeline: `web` da sola si prova con il `docker run` di
  `AGENTS.md`.

## m02 Chat nella pagina

Si scrive nella chat e lo storico risponde, ancora senza chiamate di rete.

- Invio con il pulsante «invia»; il tasto Invio va a capo. Messaggi dell'utente, del bot e di
  sistema; una risposta finta.
- Saluto iniziale alla fine dell'animazione di caricamento: il loader lancia già l'evento
  `asciiloader:done` (`web/public/animations/loader.js`).
- Comandi `/help` e `/clear`; frecce su e giù per richiamare i messaggi precedenti.

**Finito quando:**

- il testo inviato compare nello storico con una risposta;
- all'apertura compare il saluto;
- ogni comando ha il suo test.

## m03 Dal testo al PDF allegato (modalità *pass*)

L'utente invia un testo e riceve in chat il PDF fisso come allegato, che può aprire e scaricare
insieme al `.tex`.

**Pipeline in modalità *pass*:** riceve il testo, lo ignora, manda al compilatore il `.tex` fisso e
conserva il PDF che torna. Non ha test mode. La sostituisce l'LLM finto in m05.

- `POST /api/jobs` accetta `backend` (`local` o `api`) e lo ignora.
- Il flusso SSE ha un solo evento, `succeeded`, con dati `{}`, poi si chiude. Chi si collega a un job
  già concluso riceve lo stesso evento.
- Si conserva solo l'ultimo risultato: per un job precedente `/pdf` e `/tex` rispondono `404`.
- Niente gestione degli errori, «modello occupato» o annulla.

**Pagina:**

- L'invio crea il job con il testo scritto e il backend `local` fisso, e mette il messaggio nello
  storico.
- La pagina riceve `succeeded` senza ricaricare e chiude la connessione; altrimenti il browser si
  ricollega da solo.
- Alla fine del job compare un messaggio del bot in stile allegato di Telegram: nome del file e tre
  azioni, «apri» (il PDF in una nuova scheda), «scarica PDF», «scarica .tex».
- Le azioni restano solo sull'ultimo allegato, perché la pipeline conserva solo l'ultimo risultato.
- Il pulsante «anteprima» resta senza effetto: la finestra di anteprima è in m10.

**Finito quando:**

- con il compose avviato, un nuovo job porta all'evento `succeeded`, e `/pdf` e `/tex`
  restituiscono i due file fissi;
- le tre azioni dell'allegato funzionano con il sistema avviato dal compose;
- gli unit test passano con pipeline e compilatore simulati, con coverage almeno al 90%.

**Domande:**

- Quali sono i testi definitivi del saluto, di `/help` e del comando sconosciuto? Quelli di oggi, in
  `web/src/chat.ts`, sono provvisori e vengono dal mockup; il saluto promette già la conversione in
  LaTeX, che arriva dopo m03.

**Note:**

- Nessuna libreria nuova per l'allegato.
- Starlette dichiara deprecato `httpx` nel `TestClient`, a favore di `httpx2`; in m01 l'avviso è
  stato accettato. Il client verso il compilatore decide se restare su `httpx`: passare a `httpx2`
  richiede l'approvazione dell'utente.

## m04 End-to-end nella CI

Gli end-to-end con Playwright girano su ogni PR, come chiede il corso.

- Primo test sul percorso dello skeleton: invio del testo, allegato, apertura e download di PDF e
  `.tex`, con il sistema avviato dal compose.
- Una GitHub Action avvia i container con il compose ed esegue gli end-to-end. Da qui gli
  end-to-end non si lanciano più solo a mano.
- La stessa GitHub Action esegue anche i test di isolamento del compilatore, `compiler/tests/e2e/`,
  che da m07 si lanciano a mano. Da confermare che Landlock funzioni sulla macchina della CI
  (ADR 0003).
- Test scritti in TypeScript, con la dipendenza `@playwright/test`, da approvare prima di
  aggiungerla.

**Finito quando:**

- il test passa in locale contro il sistema avviato dal compose, e il comando è documentato;
- gli end-to-end partono sulla PR, compresi quelli di isolamento del compilatore.

**Domande:**

- Dove sta il test? Il percorso attraversa più componenti, e la convenzione mette questi test in
  `tests/e2e/system/`.

## Prova di `ollama`

Non è una milestone: è un esperimento usa e getta, che non entra in `main`, e si può fare da subito.
Si avvia `ollama` in container con `qwen2.5:3b` e gli si manda un blocco vero, dall'ingresso nativo
e dall'ingresso `/v1`, confrontando validità e tempi.

- Verifica le ipotesi L1, L2 e L7 di `docs/ideation/IDEA.md` e risponde a L3 (domande sotto m06).
- Va prima di m05 perché L1 decide se il client è uno solo o due, e quindi come è fatto
  `LlmClient`.
- Le risposte si scrivono in `IDEA.md` e diventano materiale per il Refine di m05 e m06.

## m05 Conversione con LLM finto

Il testo dell'utente viene davvero diviso in blocchi, convertito (dall'LLM finto), controllato e
montato nel `.tex`. Sostituisce la modalità *pass*.

Si può iniziare dopo m01. L'**ultimo task** collega la conversione al lavoro dello skeleton:
sostituisce la modalità *pass* e mostra il test mode nella pagina. Si fa dopo aver portato nel branch
il `main` con m03 e m04, perché da lì gli end-to-end della CI girano con l'LLM finto.

La logica esiste nella repo di prova privata e si porta qui un pezzo alla volta, ognuno con i suoi
test. L'LLM finto viene prima del modello vero perché passa per divisione in blocchi e controlli
veri.

**Divisione in blocchi:** una riga vuota separa i blocchi; una riga che inizia con `#`, `##` o
`###` è un titolo; righe consecutive che iniziano con `-` o `1.` formano un elenco; il resto è
paragrafo.

**Controlli**, in quest'ordine; il primo che fallisce decide il motivo:

1. blocco troppo lungo, oltre 3000 caratteri: non viene inviato all'LLM;
2. errore o timeout dell'LLM;
3. JSON non valido, o `block_id` diverso da quello inviato;
4. comando vietato;
5. caratteri di controllo (backslash non raddoppiata);
6. graffe non bilanciate;
7. comandi matematici fuori dal modo matematico.

Prima dei controlli, i simboli Unicode matematici e greci si traducono in comandi LaTeX con una
tabella fissa.

**Blocco che fallisce:** diventa nel documento l'avviso «Blocco … non convertito: riscrivi questo
passaggio in modo più chiaro», e il resto del documento si produce. Nessun ciclo di riparazione.

**Test mode visibile**, perché l'LLM finto non si scambi per un modello vero:

- all'avvio la pipeline scrive nel log `FAKE LLM ACTIVE`;
- `GET /api/status` espone `test_mode`;
- la pagina mostra il badge «test mode».

**Note:**

- Il compilatore compila davvero da m07: quando la conversione è collegata ai job, il PDF segue il
  `.tex` montato.
- Gli end-to-end da qui in poi girano con l'LLM finto acceso.

## m06 Modello vero

L'utente sceglie tra il modello locale (`ollama`) e quello via API (OpenAI), e il testo si converte
con il modello scelto.

- Client verso Ollama e verso OpenAI, dietro `LlmClient`, come deciso dalla prova di `ollama`.
- `ollama` nel compose, raggiungibile solo dalla pipeline.
- `GET /api/status` dichiara i backend disponibili.
- Il selettore della pagina (oggi il pulsante «modello: locale») mostra i backend dichiarati dalla
  pipeline e permette di scegliere tra API e locale.
- Se il modello non è raggiungibile, l'intero job si ferma.

**Domande:**

| # | Domanda | Perché conta | Come si chiude |
|---|---|---|---|
| L3 | Dove si fissano `num_ctx`, `num_gpu`, `num_thread`, `keep_alive` quando Ollama è in container? | dall'ingresso `/v1` non passano per richiesta: vanno nel server (variabili del container, Modelfile, `gpus` nel compose) | la prova di `ollama`; si documenta in m06 |
| L5 | Dove gira il server della demo, con quale hardware? | su Mac Docker non vede la GPU: il modello in container gira solo su CPU, più lento. Su Windows con GPU NVIDIA (WSL2) e su Linux con NVIDIA Container Toolkit sì. In ogni caso serve un kernel Linux 6.2 o successivo (con Docker Desktop, quello della sua macchina virtuale): senza, ogni compilazione riceve `422` (ADR 0003) | decisione del team; tempi misurati nella prova |
| L8 | Dove si tiene la chiave API? | mai nell'immagine, nel repo o nei log | variabile d'ambiente o secret di Docker |
| L9 | Il modello (circa 2 GB) si scarica al primo avvio: chi lo scarica e dove? | primo avvio lento; nella CI non serve, perché usa l'LLM finto | volume del container `ollama` e comando documentato |
| — | Fino a m08 non c'è l'evento `failed`: cosa riceve la pagina quando il job si ferma? | se il flusso si chiude senza `succeeded`, la pagina mostra una riga di errore generica: la causa non si vede | al Refine: un `failed` minimo in questa milestone, oppure m08 prima |
| — | Oggi la pipeline esce sempre su internet, attraverso la rete `frontend` del compose, che non è interna: l'uscita va limitata al solo backend API? | l'architettura prevede l'uscita solo per il backend API | al Refine (propensione: sì) |

**Note:** le ipotesi L4 (modello che basta per la demo, modello OpenAI da offrire) e L6 (il prompt
`v2` con un modello OpenAI) di `IDEA.md` si possono misurare quando c'è il client API.

## m07 Compilatore vero e isolato

Il PDF nasce dal `.tex` prodotto, compilato in un container isolato.

- TeX Live nell'immagine del compilatore.
- `POST /compile` risponde `422` con l'errore del compilatore quando la compilazione fallisce.
- Compilazione fallita: il job fallisce, senza cicli di riparazione. La pagina mostra l'errore con
  gli esiti di m08, e l'utente rifà la richiesta con «rigenera» di m09.
- Isolamento del container: nessuna rete, filesystem in sola lettura tranne una cartella temporanea
  per ogni compilazione, utente non privilegiato, timeout, limiti di CPU e memoria, niente
  shell-escape.

**Finito quando:** test dimostrano che `\write18`, `\input` di file dell'host e l'accesso alla rete
falliscono.

**Domande:**

| # | Domanda | Come si chiude |
|---|---|---|
| A3 | Motore: `pdflatex` (come Overleaf) o `tectonic`? | chiusa: `pdflatex`, scelto dopo la prova nel container |
| — | Fino a m08 non c'è l'evento `failed`: cosa riceve la pagina quando la compilazione fallisce? Se il flusso si chiude senza `succeeded`, mostra una riga di errore generica, senza la causa. | chiusa: in m07 la pagina mostra la riga di errore generica; `failed` arriva con m08 |
| — | La pipeline aspetta il compilatore al massimo 30 secondi per l'intera chiamata: bastano con la compilazione vera? | chiusa: sì, il compilatore ferma una compilazione dopo 10 secondi |

## m08 Stato del job

La pagina mostra in ogni momento se il modello è occupato, a che punto è il job e come è finito.

- **Modello occupato:** un job alla volta. Mentre il modello lavora, la pagina mostra l'indicatore e
  blocca l'invio; un nuovo job in quel momento riceve `409`, e la pagina lo segnala.
- **Stati intermedi**, senza ricaricare la pagina: in coda, blocco in corso (per esempio «blocco 3 di
  9»), compilazione.
- **Esiti:**
  - *riuscito*;
  - *riuscito con avvisi*: PDF prodotto, con il numero dei blocchi non convertiti;
  - *fallito*, con una causa tra: modello non disponibile, compilazione fallita, testo vuoto o
    troppo lungo, tempo scaduto, annullato dall'utente. Il nome dell'evento `failed` è già
    riservato.
- **Inoltro senza buffering:** in `web/nginx.conf` l'inoltro di `/api/*` ha il buffering spento,
  perché gli eventi SSE arrivino alla pagina subito e non tutti insieme alla fine. FastAPI manda già
  `X-Accel-Buffering: no` con il flusso SSE, quindi forse `web/nginx.conf` non va cambiato; l'effetto
  su nginx è da confermare.

**Finito quando:**

- la pagina rispecchia `/api/status`;
- lo stato si aggiorna senza ricaricare;
- ogni esito ha il suo messaggio, provato nei test.

**Domande:**

| # | Domanda | Come si chiude |
|---|---|---|
| A6 | Forma esatta dell'API e degli eventi SSE oltre lo skeleton: nomi e dati degli stati intermedi e degli esiti | concordata tra chi fa la pagina e chi fa la pipeline |
| — | Il compilatore risponde `422` sia per un errore LaTeX sia per il tempo scaduto, e cambia solo il testo di `detail`: come si distinguono le due cause? | al Refine |

- Il pulsante «stato» della barra serve a chiedere alla pipeline su cosa sta lavorando, ma nessun
  ticket lo realizzava: entra in questa milestone?

## m09 Annulla e rigenera

L'utente ferma il job in corso, oppure rifà l'ultima richiesta.

- Pulsanti «annulla» e «rigenera» nella barra.
- **Annulla:** il job si ferma tra un blocco e l'altro e interrompe la chiamata in corso all'LLM;
  poi la pagina permette un nuovo invio. Che l'interruzione liberi davvero il modello è l'ipotesi L7,
  verificata dalla prova di `ollama`.
- **Rigenera:** un nuovo job con l'ultimo testo inviato.

**Finito quando:**

- dopo «annulla» il job si ferma e si può inviare di nuovo;
- «rigenera» crea un job con l'ultimo testo inviato.

## m10 Documento nella pagina

Il documento si guarda dentro la pagina, non solo in una nuova scheda.

- **Finestra di anteprima:** sopra la chat, che copre quasi del tutto; si apre e si chiude con il
  pulsante «anteprima». Dentro: il PDF del job concluso, il download di PDF e `.tex`, la vista del
  sorgente.
- **Vista del sorgente:** il testo mostrato coincide con il `.tex` scaricato e con quello della
  pipeline.
- **Blocco di codice LaTeX** con il pulsante «copia», che mette il codice negli appunti.

**Finito quando:**

- la finestra si apre e si chiude, e il PDF si vede nella pagina;
- testo mostrato e file scaricato coincidono con quelli della pipeline;
- «copia» mette il codice negli appunti.

## m11 Immagini su ghcr.io

Le immagini di `web`, `pipeline` e `compiler` si pubblicano su ghcr.io, come chiede il corso.

**Finito quando:** ogni immagine pubblicata si scarica e si avvia.

**Domande:**

| # | Domanda | Come si chiude |
|---|---|---|
| A5 | Quando si pubblicano le immagini: a ogni merge su `main` o su tag? | si decide scrivendo il workflow |
