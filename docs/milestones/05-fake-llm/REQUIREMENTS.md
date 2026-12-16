# m05 Conversione con LLM finto: requisiti

## Contesto

m05 sostituisce la modalità *pass* con la conversione reale del testo in blocchi, usando un LLM
finto, controllando ogni risultato e assemblando il `.tex`. Il compilatore continua a restituire
il PDF fisso fino a m07. L'integrazione con i job e la pagina si completa nell'ultimo task di m05,
dopo m03 e m04; i client reali non rientrano in m05.

## Fatti verificati nel codice

Codice letto il 2026-12-11 a `telegram-latex-assistant@8e49743` e
`latex-assistant@2ad0f2d`. Nessuna modifica versionata non committata nei due repository; la
cartella locale `.agents/` del repository Telegram è ignorata da Git. Il codice può essere
cambiato da allora.

- Nel repository Telegram, `pipeline/latex_pipeline/api.py` espone solo `GET /api/status`, che
  risponde `{"status": "ok"}`. Non esistono ancora il gestore dei job né le richieste `/api/jobs`.
  `web/src/App.tsx` e `web/src/PromptBar.tsx` mostrano la pagina statica; l'invio non chiama la
  pipeline. `web/nginx.conf` inoltra già `/api/*` alla pipeline.
- `compose.yaml` avvia `web`, `pipeline` e `compiler`. Non include Ollama. `compiler` restituisce
  il PDF fisso; la pipeline non contiene ancora logica di conversione.
- Le sole specifiche di milestone presenti sono quelle di m01. Non ci sono ancora
  `REQUIREMENTS.md` per m03 o m04, da cui dipende l'ultimo task di m05.
- Nel repository Desktop, `src/segmenter.py` separa i blocchi alle righe vuote, riconosce titoli
  da uno a tre `#`, elenchi con `-` o un numero seguito da `.` e paragrafi. Mantiene l'ordine e
  calcola un identificativo stabile per tipo, livello e testo.
- `src/models.py` definisce i modelli `Block`, `LlmResponse`, `BlockResult` e `Report`; la
  risposta JSON richiede `block_id`, `block_type`, `latex`, `confidence` e `ambiguities`, con
  `notes` facoltativo. `parse_llm_response` controlla schema e corrispondenza del `block_id`.
- `src/converter.py` rifiuta blocchi oltre `MAX_BLOCK_CHARS` (3000) prima della chiamata LLM;
  normalizza il LaTeX e applica i controlli in sequenza. Non ritenta. Un errore del singolo
  blocco produce un `BlockResult` fallito; `LlmUnavailableError` interrompe l'esecuzione.
- `src/safety.py` contiene la tabella di normalizzazione Unicode e i controlli per comandi vietati,
  caratteri di controllo, graffe e matematica fuori dal math mode.
- `src/assembler.py` inserisce i frammenti nel template fisso, antepone `% BLOCK <id>` a ogni
  blocco e sostituisce un blocco fallito con un avviso senza reinserire il testo originale.
  `src/pipeline.py` converte i blocchi in ordine e assembla il documento.
- Il `FakeLlmClient` di `src/llm_client.py` è un doppio per i test: restituisce risposte messe in
  coda e registra le richieste. Non è il LLM finto di prodotto descritto dall'architettura
  Telegram, che restituisce frammenti fissi per tipo di blocco. Il repository Desktop contiene
  anche `OllamaClient` (API nativa `/api/chat`) e `GroqClient` (API cloud).
- Il mockup della chat mostra il titolo dell'applicazione nell'intestazione; non definisce la
  posizione del badge «test mode».

## Requisiti

### Conversione del testo

1. Il testo inviato viene diviso in blocchi mantenendo l'ordine. Una riga vuota separa i blocchi;
   una riga di titolo con da uno a tre `#` crea un blocco `heading`; righe consecutive che
   iniziano con `-` o con un numero seguito da `.` formano un blocco `list`; il testo restante
   forma blocchi `paragraph`. Il testo del titolo non contiene i `#`. (Roadmap,
   `docs/skeleton/ROADMAP.md`, m05; codice di riferimento `src/segmenter.py`)
2. Ogni blocco ha un identificativo stabile: lo stesso blocco mantiene lo stesso identificativo
   tra esecuzioni e non dipende dalla posizione nel documento. (Architecture,
   `docs/skeleton/ARCHITECTURE.md`, sezione `pipeline`)
3. Il LLM finto restituisce una risposta deterministica e un frammento LaTeX fisso per ciascun
   tipo di blocco. Ogni risposta usa lo schema JSON del progetto, riporta l'identificativo del
   blocco richiesto e può restituire `display_math` per un paragrafo. Non effettua chiamate a
   Ollama, Groq o altri modelli reali. (Roadmap, Architecture)

### Controlli e blocchi non convertiti

4. Un blocco di oltre 3000 caratteri non viene inviato al LLM finto e fallisce con motivo
   `too_long`; un blocco di 3000 caratteri è convertibile. (Roadmap; codice di riferimento
   `src/config.py` e `src/converter.py`)
5. Prima dei controlli, i simboli matematici Unicode e le lettere greche si normalizzano secondo
   una tabella fissa. I controlli poi avvengono in quest'ordine: errore del LLM, JSON non valido
   o `block_id` errato, comando vietato, carattere di controllo, graffe non bilanciate, comando
   matematico fuori dal math mode. Il primo controllo che fallisce determina il motivo.
   (Roadmap, Architecture; codice di riferimento `src/converter.py` e `src/safety.py`)
6. Se un blocco fallisce, nel `.tex` appare
   `Blocco <id> non convertito: riscrivi questo passaggio in modo più chiaro.` Il testo originale
   del blocco non viene inserito al suo posto; gli altri blocchi vengono comunque convertiti e il
   documento viene assemblato. Non si ritenta la conversione. (Roadmap, Idea; codice di
   riferimento `src/assembler.py` e `src/pipeline.py`)
7. Il documento finale usa il preambolo fisso del progetto. Ogni frammento è preceduto da
   `% BLOCK <id>`. Il `.tex` riflette i blocchi convertiti, mentre il compilatore continua a
   restituire il PDF fisso di m01 fino a m07. (Architecture, ADR-0002; codice di riferimento
   `src/assembler.py`)

### Test mode e integrazione

8. Quando il LLM finto è attivo, all'avvio la pipeline scrive `FAKE LLM ACTIVE`. `GET /api/status`
   mantiene `status: "ok"` e include `test_mode: true`. (Roadmap, Architecture)
9. Quando l'ultimo task di m05 integra la conversione con il flusso dei job, il `.tex` restituito
   dal job è quello assemblato dai blocchi convertiti; il PDF resta quello fisso del compilatore.
   La pagina mostra il badge `test mode`, così il LLM finto non viene scambiato per un modello
   vero. (Roadmap, Architecture)
10. L'integrazione del requisito 9 si completa solo dopo m03 e m04. Le richieste dei job e i test
    end-to-end devono rispettare i requisiti di quelle milestone, senza sostituirli o anticiparli.
    (Roadmap)

## Deviazioni

| Documento | Cosa dice | Requisito | Motivo |
|---|---|---|---|
| `docs/skeleton/ROADMAP.md`, dipendenza di m05 | La prova di Ollama deve confrontare l'API nativa con `/v1` e verificare anche la compatibilità OpenAI; deve precedere m05 | Per il lavoro successivo si riusano due client distinti: Ollama nativo e Groq via API. L'implementazione reale resta in m06; m05 usa solo il client finto | Decisione dell'utente: i client Ollama e Groq presenti nel repository Desktop sono già stati provati e non vanno verificati di nuovo. La loro efficacia è una conferma dell'utente, non una misura ripetuta in questo repository |
| `docs/skeleton/ARCHITECTURE.md` e `docs/skeleton/ROADMAP.md`, m06 | Il backend API previsto è OpenAI | Il backend API scelto per m06 è Groq; m05 non effettua chiamate a provider reali | Decisione dell'utente: usare il `GroqClient` già presente nel repository Desktop |
| `docs/skeleton/ROADMAP.md`, m05 | Descrive gli elenchi con righe che iniziano con `-` o `1.` | Si accettano anche righe numerate con `2.`, `3.` e così via | Il codice sorgente da riusare riconosce un numero seguito da `.`; il suo test copre una lista numerata |

## Domande aperte

- **Bloccante per l'ultimo task di m05.** I requisiti di m03 e m04 non sono ancora presenti su
  `main`. Prima di pianificare l'integrazione con i job e la pagina, confrontare nuovamente questo
  documento con i `REQUIREMENTS.md` di m03 e m04 quando saranno disponibili. Questo non blocca il
  lavoro di conversione interno alla pipeline.
- **Non bloccante.** Il codice sorgente produce un documento vuoto quando l'input non contiene
  blocchi; m08 prevede invece che il testo vuoto sia un errore. Risposta provvisoria: mantenere in
  m05 il comportamento sorgente e introdurre l'errore quando arriva la gestione degli esiti in
  m08. La differenza è limitata al periodo prima di m08.
- **Non bloccante.** Il mockup non mostra il badge `test mode`. Risposta provvisoria: collocarlo
  nell'intestazione della chat, vicino al nome dell'applicazione; il requisito vincola il testo e
  la visibilità, non una posizione precisa.

## Criteri di accettazione

- [ ] Il testo viene diviso nei tipi di blocco previsti, nell'ordine originale; i titoli non
      contengono `#`, le liste con `-` e con numeri sono riconosciute, e gli identificativi restano
      stabili tra chiamate e posizioni.
- [ ] Il LLM finto produce una risposta valida e ripetibile per ciascun tipo di blocco, usa
      l'identificativo ricevuto e non contatta servizi esterni.
- [ ] Un blocco di 3000 caratteri viene elaborato; uno di 3001 caratteri non viene inviato al LLM
      finto e riceve `too_long`.
- [ ] Ciascun controllo del LaTeX rifiuta il proprio caso invalido con il motivo previsto e, se
      più controlli falliscono, prevale il primo nell'ordine del requisito 5.
- [ ] Il fallimento di un blocco genera l'avviso esatto del requisito 6, non reinserisce il testo
      originale, non ritenta e non impedisce di convertire i blocchi successivi.
- [ ] Il `.tex` contiene il preambolo fisso, i marcatori `% BLOCK <id>` e i frammenti convertiti;
      il PDF restituito dal compilatore resta identico al fixture di m01.
- [ ] All'avvio della pipeline compare `FAKE LLM ACTIVE`; `GET /api/status` risponde `200`,
      conserva `status: "ok"` e include `test_mode: true`.
- [ ] Dopo il completamento di m03 e m04, l'end-to-end del job mostra il badge `test mode`, espone
      il `.tex` dinamico e continua a ricevere il PDF fisso.
- [ ] I test unitari delle parti Python e web modificate passano con coverage almeno al 90%;
      l'end-to-end del requisito precedente passa con il sistema avviato dal compose e il LLM
      finto attivo.
