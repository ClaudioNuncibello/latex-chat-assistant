# m05 Conversione con LLM finto: piano

## Sintesi

Il piano porta nella pipeline la conversione deterministica dei blocchi con un LLM finto, applica
i controlli LaTeX e assembla il `.tex` con il preambolo fisso. Poi abilita il test mode e, solo
dopo m03 e m04, collega il `.tex` ai job e mostra il badge nella pagina; il compilatore continua a
restituire il PDF fisso.

## Convenzioni e override

### Convenzioni

- **Lingua e struttura.** La prosa è in italiano; identificatori, nomi di file e commenti nel
  codice sono in inglese. Per ogni modulo Python modificato si usa
  `pipeline/tests/unit/test_<file>.py`. Dichiarare `pydantic` come dipendenza diretta della
  pipeline, perché `models.py` lo importa; aggiornare `pipeline/pyproject.toml` e
  `pipeline/uv.lock` con uv.
- **Prior art Desktop.** Riutilizzare la forma e il comportamento verificati nei file citati nei
  passi, adattandoli alla pipeline Telegram; non copiare interi moduli o i provider reali. Il
  `FakeLlmClient` Desktop che riproduce risposte in coda è un doppio per i test, non il fake di
  prodotto richiesto qui.
- **Modelli e segmentazione.** Riutilizzare `Block`, `LlmResponse`, `BlockResult`, `ConvertedBlock`,
  `Report` e `parse_llm_response` già presenti in
  `pipeline/latex_pipeline/models.py:1-79`. `segment()` è già in
  `pipeline/latex_pipeline/segmenter.py:1-48`. L'ID resta composto dai primi 8 caratteri
  esadecimali di SHA-256 su `"<tipo>:<livello>\n<testo>"`, codificato UTF-8; il livello è `1`, `2`
  o `3` per un heading e `None` altrimenti. L'ID non dipende dalla posizione.
- **Regole di segmentazione.** Una riga vuota separa i blocchi. Un heading corrisponde a
  `^(#{1,3})\s+(.*\S)\s*$`, conserva il testo senza `#` e porta il livello. Righe consecutive che
  iniziano con `-` o con un numero seguito da `.` formano una lista e conservano i marker. Il
  resto forma paragrafi. Un cambio di tipo e ogni heading chiudono il blocco corrente. Un testo
  senza blocchi produce un documento con corpo vuoto in m05; il rifiuto del testo vuoto resta
  rinviato a m08.
- **Limite e controlli.** `MAX_BLOCK_CHARS = 3000`, misurato sui caratteri Unicode di
  `block.text`; il limite si controlla prima della chiamata LLM. Dopo la normalizzazione Unicode,
  applicare nell'ordine: errore LLM; JSON non valido o `block_id` errato; comando vietato;
  carattere di controllo; graffe non bilanciate; comando matematico fuori dal math mode. Il primo
  controllo che fallisce determina il motivo. Rifiutare come comandi vietati `\csname` e
  `\makeatletter`, e rifiutare la sequenza `^^` ovunque nel LaTeX. I motivi pubblici sono
  `too_long`, `llm_error`, `invalid_json`, `forbidden_command`, `broken_escape`,
  `unbalanced_braces` e `unwrapped_math`.
- **Fake e contratto JSON.** Il client di prodotto è deterministico, legge dal payload
  `block_id`, `block_type` e `text_it`, e non usa rete né provider reali. Il mapping fisso è:
  `paragraph` → `Paragrafo convertito dall'LLM finto.`, `heading` →
  `\section*{<testo del titolo>}`, `list` → `\begin{itemize}\n\item Elemento convertito dall'LLM
  finto\n\end{itemize}`. Ogni risposta usa lo schema JSON già definito dai modelli, riporta
  l'ID ricevuto e valori deterministici validi per `confidence` e `ambiguities`. Lo schema continua
  ad ammettere `display_math`; il fake non aggiunge una logica speciale per produrlo.
- **Template e avviso.** Creare `pipeline/templates/main.tex` dal preambolo fisso già presente in
  `pipeline/fixtures/document.tex`, con un solo segnaposto `%%BODY%%`; non modificare il fixture.
  Anteporre `% BLOCK <id>` a ogni blocco. Per un blocco fallito inserire esattamente
  `Blocco <id> non convertito: riscrivi questo passaggio in modo più chiaro.` come testo normale,
  senza reinserire il testo originale o ritentare.
- **Test mode.** `FAKE_LLM` è attiva solo per `1`, `true`, `yes` o `on`, ignorando maiuscole e
  spazi esterni. `GET /api/status` conserva `status: "ok"` e restituisce sempre il booleano
  `test_mode`. Quando il fake è attivo, l'avvio scrive esattamente `FAKE LLM ACTIVE`. Nel compose,
  il servizio `pipeline` imposta `FAKE_LLM=true`.
- **Prompt e provider.** m05 non aggiunge prompt per un modello reale: il fake non usa il contenuto
  di `system` e i file prompt versionati restano al lavoro sul modello vero. Il contratto
  `LlmClient` mantiene `complete_json(system, user, *, schema)` per non introdurre un'interfaccia
  incompatibile con il successivo client reale.
- **Test e baseline verificata.** Eseguire i test Python dalla cartella del componente con
  `uv run pytest`; lint, formattazione e tipi con `uv run ruff check .`,
  `uv run ruff format --check .` e `uv run ty check`. Per `web`, usare `npm run test`,
  `npm run check` e `npm run typecheck` (con dipendenze installate da `npm ci`). Durante la
  pianificazione: pipeline, 69 test passati e coverage 98,86%; web, 11 test passati e coverage
  100%, Biome e TypeScript passati; compiler, 9 test passati e coverage 100%. L'end-to-end non è
  stato eseguito: i requisiti m03/m04 non sono ancora in `main`.

### Override

1. **Nessun nuovo test Ollama in m05.** La roadmap richiede una prova preliminare dei due endpoint
   di Ollama; l'utente ha confermato che i client Desktop sono già stati provati e non vanno
   verificati di nuovo. m05 usa solo il fake.
2. **Provider reali rinviati.** La documentazione di base indica OpenAI per il provider API;
   l'utente ha scelto Groq per m06 e ha già un client nel repository Desktop. Questo piano non
   porta alcun provider reale in m05.
3. **Liste numerate.** La roadmap menziona `1.`, mentre il codice da riusare e i requisiti accettano
   qualsiasi numero seguito da `.`; il segmentatore conserva questo comportamento.
4. **PDF fisso.** Il `.tex` diventa dinamico, ma il compilatore continua a restituire il PDF fisso
   di m01 fino a m07. Non cambiare `compiler/fixtures/document.pdf`.
5. **Testo vuoto.** In m05 un input senza blocchi genera un corpo vuoto; il rifiuto come esito
   fallito è rinviato a m08.
6. **Badge.** Il mockup non ne fissa la posizione; mostrarlo nell'header vicino a
   `latex-assistant`, con testo esatto `test mode`.
7. **Fake disattivato.** Il piano precedente prevedeva di usare comunque il fake quando
   `FAKE_LLM` era falso o assente, pur dichiarando `test_mode: false`. La decisione confermata
   dall'utente è non usare il fake senza attivazione esplicita: in m05 non esiste un provider
   reale alternativo e una conversione richiesta in tale stato deve fallire esplicitamente con
   `LlmUnavailableError`, senza un fallback silenzioso.
8. **Fake semplice.** Il fake resta un client di prodotto della pipeline, usato anche per provare
   il percorso della pagina; non è soltanto una fixture isolata per il test web. Per decisione
   dell'utente non si aggiunge una logica speciale per `display_math`: il tipo resta ammesso dallo
   schema e il fake usa il mapping fisso sopra.
9. **Bloccare gli escape LaTeX segnalati in revisione.** Il filtro rifiuta `\csname`,
    `\makeatletter` e `^^` in ogni posizione, con motivo `forbidden_command`; i test coprono i tre
    input che possono leggere un file tramite espansione TeX. L'isolamento del compilatore resta
    comunque necessario e appartiene a m07.
10. **Dipendenza Pydantic dichiarata direttamente.** `models.py` importa Pydantic, quindi la
    pipeline lo dichiara in `pipeline/pyproject.toml` e lo registra in `pipeline/uv.lock`, invece
    di dipendere dalla sua presenza indiretta tramite FastAPI.

## Passi

### 1. Implementare modelli e segmentatore

- **What.** Implementare i modelli dei blocchi e la loro segmentazione deterministica.
- **Where.**
  - `pipeline/latex_pipeline/models.py`
  - `pipeline/latex_pipeline/segmenter.py`
  - `pipeline/tests/unit/test_models.py`
  - `pipeline/tests/unit/test_segmenter.py`
- **How.** Definire in `models.py` i modelli `Block`, `LlmResponse`, `BlockResult`,
  `ConvertedBlock` e `Report`, con `parse_llm_response` che valida JSON, schema e `block_id`.
  Implementare in `segmenter.py` la divisione alle righe vuote, il riconoscimento di titoli,
  liste e paragrafi, e ID stabili secondo le Convenzioni. Aggiungere i test per i modelli, i tipi
  di blocco, l'ordine e la stabilità degli ID. La forma di riferimento è
  `../latex-assistant/latex-assistant/src/models.py:11-45` e
  `../latex-assistant/latex-assistant/src/segmenter.py:1-48`.
- **Depends on.** —

### 2. Implementare normalizzazione e controlli LaTeX

- **What.** Implementare la normalizzazione Unicode e i controlli LaTeX.
- **Where.**
  - `pipeline/latex_pipeline/safety.py`
  - `pipeline/tests/unit/test_safety.py`
- **How.** Implementare la normalizzazione Unicode, il rifiuto dei comandi e delle sequenze
  vietati, il controllo dei caratteri di controllo, delle graffe e dei comandi matematici fuori
  dal math mode. Includere `\csname`, `\makeatletter` e `^^` nel controllo dei comandi vietati e
  aggiungere test per `\csname input\endcsname{/etc/passwd}`, `$^^5cinput{/etc/passwd}$` e
  `\makeatletter\@input{/etc/passwd}\makeatother`. I test verificano anche i casi validi e i
  singoli controlli; la conversione li applica nell'ordine delle Convenzioni. La forma di
  riferimento è `../latex-assistant/latex-assistant/src/safety.py:1-358`.
- **Depends on.** —

### 3. Creare il client finto di prodotto

- **What.** Definire il contratto LLM e il fake deterministico senza rete.
- **Where.**
  - `pipeline/latex_pipeline/llm_client.py`
  - `pipeline/tests/unit/test_llm_client.py`
- **How.** Definire `LlmReply`, `LlmError`, `LlmUnavailableError`, il Protocol `LlmClient` e uno
  schema flat senza `$ref`/`$defs`. Implementare il fake come client di prodotto, distinto dal
  doppio a risposte in coda del repository Desktop. Decodificare il payload JSON e selezionare il
  frammento fisso in base al tipo; serializzare una risposta valida che usa il `block_id` ricevuto.
  Testare ripetibilità, ID, schema e assenza di chiamate di rete. Riusare solo la forma del
  contratto in `../latex-assistant/latex-assistant/src/llm_client.py:20-63`.
- **Depends on.** 1

### 4. Convertire i blocchi e assemblare il `.tex`

- **What.** Applicare limite e controlli a ogni blocco, poi assemblare il documento fisso.
- **Where.**
  - `pipeline/latex_pipeline/converter.py`
  - `pipeline/latex_pipeline/assembler.py`
  - `pipeline/latex_pipeline/pipeline.py`
  - `pipeline/templates/main.tex`
  - `pipeline/tests/unit/test_converter.py`
  - `pipeline/tests/unit/test_assembler.py`
  - `pipeline/tests/unit/test_pipeline.py`
- **How.**
  - Rifiutare con `too_long` un blocco oltre 3000 caratteri prima di chiamare il client; 3000
    caratteri restano validi.
  - Convertire un errore `LlmError` in un fallimento del blocco, ma rilanciare
    `LlmUnavailableError` per fermare l'intera esecuzione. Convertire JSON non valido o ID errato
    in `invalid_json`, quindi normalizzare e applicare i controlli LaTeX nell'ordine delle
    Convenzioni. Nessun retry.
  - In `run`, segmentare e convertire in ordine. Un blocco fallito diventa un `ConvertedBlock` con
    `latex=None`; assemblarlo come avviso e continuare con i blocchi successivi. Non continuare
    dopo `LlmUnavailableError`. Restituire `PipelineResult(tex, report)`.
  - In `assemble`, inserire i frammenti nel template con un solo `%%BODY%%`, un marker per blocco
    e l'avviso esatto delle Convenzioni. Usare il preambolo del fixture attuale come base, senza
    modificare il fixture del compilatore.
  - Verificare i limiti 3000/3001, ogni motivo, la precedenza dei controlli, la mancanza di retry,
    la continuità dopo un blocco fallito e il documento con corpo vuoto.

  Forma di riferimento: `../latex-assistant/latex-assistant/src/config.py:9`,
  `../latex-assistant/latex-assistant/src/converter.py:65-124`,
  `../latex-assistant/latex-assistant/src/assembler.py:1-30` e
  `../latex-assistant/latex-assistant/src/pipeline.py:11-29`.
- **Snippet.**
  ```python
  def run(text: str, llm: LlmClient, system_prompt: str = "") -> PipelineResult: ...
  ```
  Il prompt è vuoto nel fake; i prompt versionati si aggiungono quando verrà introdotto il modello
  reale.
- **Depends on.** 1, 2, 3

### 5. Attivare il fake e dichiarare il test mode

- **What.** Selezionare il fake solo quando è esplicitamente attivo e riportarne lo stato.
- **Where.**
  - `pipeline/latex_pipeline/api.py`
  - `pipeline/tests/unit/test_api.py`
  - `compose.yaml`
- **How.** Leggere `FAKE_LLM` con i valori e la normalizzazione definiti nelle Convenzioni. Creare
  il fake solo se la variabile è vera; in caso contrario, una richiesta di conversione deve
  ricevere `LlmUnavailableError`, senza avviare un provider o usare il fake di nascosto. Scrivere
  `FAKE LLM ACTIVE` all'avvio soltanto quando il fake è attivo e senza registrare testo utente o
  risposte complete. Aggiornare `GET /api/status` per mantenere `status: "ok"` e restituire sempre
  `test_mode` come booleano. Impostare `FAKE_LLM=true` nel servizio `pipeline` del compose; non
  aggiungere Ollama, porte o dipendenze.
- **Depends on.** 3, 4

### 6. Integrare i job e mostrare il badge dopo m03/m04

- **What.** Collegare la conversione al flusso dei job già esistente e mostrare `test mode`.
- **Where.**
  - Implementazione e test dei job introdotti da m03, senza sostituire i contratti di m03.
  - `web/src/App.tsx` e `web/tests/unit/test_App.tsx`.
  - Test end-to-end di sistema introdotti da m04 in `tests/e2e/system/`.
- **How.** Questo passo è bloccato finché i requisiti e l'implementazione m03/m04 non sono
  disponibili su `main`; al momento non lo sono. Quando saranno presenti, confrontarli con questo
  piano e usare i loro nomi, payload, esiti, SSE, storage e download, senza anticiparli né
  riscriverli. Nel job passare il testo a `run`, conservare il `.tex` assemblato come risultato,
  inviare quel `.tex` al compilatore e lasciare invariato il PDF fisso. Nell'header accanto a
  `latex-assistant`, mostrare il badge visibile `test mode`. Coprire testo e visibilità con il test
  web; eseguire l'end-to-end con il compose e il fake attivo, verificando badge, `.tex` dinamico e
  PDF uguale al fixture. Il test esistente
  `compiler/tests/unit/test_api.py:15-19` verifica che il compilatore restituisca il fixture
  identico.
- **Depends on.** 5 e disponibilità di m03/m04 su `main`

## Criteri di accettazione

- [x] **AC-1** Il testo viene diviso nei tipi di blocco previsti, nell'ordine originale; i titoli
  non contengono `#`, le liste con `-` e con numeri sono riconosciute, e gli identificativi
  restano stabili tra chiamate e posizioni. → step 1
- [ ] **AC-2** Il LLM finto produce una risposta valida e ripetibile per ciascun tipo di blocco,
  usa l'identificativo ricevuto e non contatta servizi esterni. → step 3
- [ ] **AC-3** Un blocco di 3000 caratteri viene elaborato; uno di 3001 caratteri non viene
  inviato al LLM finto e riceve `too_long`. → step 4
- [ ] **AC-4** Ciascun controllo del LaTeX rifiuta il proprio caso invalido con il motivo previsto
  e, se più controlli falliscono, prevale il primo nell'ordine del requisito 5. → steps 2, 4
- [ ] **AC-5** Se un blocco fallisce, nel `.tex` appare
  `Blocco <id> non convertito: riscrivi questo passaggio in modo più chiaro.` Il testo originale
  del blocco non viene inserito al suo posto; gli altri blocchi vengono comunque convertiti e il
  documento viene assemblato. Non si ritenta la conversione. → step 4
- [ ] **AC-6** Il documento finale usa il preambolo fisso del progetto. Ogni frammento è preceduto
  da `% BLOCK <id>`. Il `.tex` riflette i blocchi convertiti, mentre il compilatore continua a
  restituire il PDF fisso di m01 fino a m07. → steps 4, 6
- [ ] **AC-7** Quando il LLM finto è attivo, all'avvio la pipeline scrive `FAKE LLM ACTIVE`.
  `GET /api/status` mantiene `status: "ok"` e include `test_mode: true`. → step 5
- [ ] **AC-8** *(manual — leave unticked, report as pending)* Dopo il completamento di m03 e m04,
  l'end-to-end del job mostra il badge `test mode`, espone il `.tex` dinamico e continua a
  ricevere il PDF fisso. → step 6
- [ ] **AC-9** *(manual — leave unticked, report as pending)* I test unitari delle parti Python e
  web modificate passano con coverage almeno al 90%; l'end-to-end del requisito precedente passa
  con il sistema avviato dal compose e il LLM finto attivo. → steps 1–6

## Decisions log

When a settled decision deviates from or extends this plan, append one line — the decision and its
why — to `DECISIONS.md` beside this plan, the moment it's settled.

## Tasks

### Group 1 — Conversione della pipeline con LLM finto

- *Depends on* niente
- *Try it* avviare `docker compose up --build pipeline web compiler`, verificare
  `curl http://127.0.0.1:8080/api/status` dopo il task 1.5, e da `pipeline/` eseguire
  `uv run pytest tests/unit/test_pipeline.py` per provare la conversione.

- [x] **1.1 Aggiungere modelli dei blocchi e segmentazione** — step 1
  - *Done when* `pipeline/tests/unit/test_models.py` e
    `pipeline/tests/unit/test_segmenter.py` passano; heading, paragrafi, liste e ID stabili sono
    verificati.
  - *Satisfies* AC-1
  - *Commit* `feat(pipeline): add block models and segmentation`

- [x] **1.2 Aggiungere normalizzazione Unicode e controlli LaTeX** — step 2
  - *Done when* `pipeline/tests/unit/test_safety.py` passa e copre normalizzazione, comandi vietati,
    caratteri di controllo, graffe e matematica fuori dal math mode.
  - *Satisfies* AC-4
  - *Commit* `feat(pipeline): add LaTeX safety checks`

- [ ] **1.3 Aggiungere il client LLM finto** — step 3
  - *Done when* `pipeline/tests/unit/test_llm_client.py` passa e verifica JSON deterministico,
    `block_id` corrispondente, schema flat e assenza di chiamate di rete.
  - *Satisfies* AC-2
  - *Commit* `feat(pipeline): add deterministic fake LLM`

- [ ] **1.4 Convertire i blocchi e assemblare il documento fisso** — step 4
  - *Done when* i test di converter, assembler e pipeline passano; limiti 3000/3001, ordine degli
    errori, avvisi e continuità dopo un blocco fallito sono verificati.
  - *Satisfies* AC-3, AC-4, AC-5, AC-6
  - *Commit* `feat(pipeline): assemble converted blocks`

- [ ] **1.5 Attivare il fake e dichiarare il test mode** — step 5
  - *Done when* `GET /api/status` restituisce `status: "ok"` e `test_mode: true`; all'avvio compare
    `FAKE LLM ACTIVE`; i test pipeline e l'avvio del compose passano.
  - *Satisfies* AC-7
  - *Commit* `feat(pipeline): enable fake LLM test mode`

### Group 2 — Integrazione del fake nei job e nella pagina

- *Depends on* Group 1 e completamento dei requisiti e dell'implementazione m03/m04

- [ ] **2.1 Integrare la conversione nei job e mostrare il badge test mode** — step 6
  - *Done when* i test unitari Python e web modificati passano con coverage almeno al 90%;
    l'end-to-end col compose conserva il PDF fisso, espone il `.tex` dinamico e mostra `test mode`.
  - *Satisfies* AC-8 (manual — leave unticked, report as pending), AC-9
  - *Commit* `feat(pipeline): integrate fake conversion with jobs`
