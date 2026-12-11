# m05 Conversione con LLM finto: piano

## Sintesi

Il piano porta nella pipeline la divisione in blocchi, l'interfaccia dell'LLM, un doppio finto
deterministico, i controlli LaTeX nell'ordine richiesto e l'assemblaggio del documento fisso.
Aggiunge poi il test mode allo stato e prepara la sostituzione dell'eventuale modalità pass nei job
e il badge nella pagina. Il compilatore continua a restituire il PDF fisso di m01.

## Convenzioni e override

### Convenzioni

- **Base verificata.** Citazioni verificate al commit `cbd8f83` (`m05-fake-llm`), al
  2026-12-11, con albero Git pulito. Il commit precedente del repository Telegram è `8e49743`;
  il codice può essere cambiato da allora.
- **Prior art Desktop.** Il codice `../latex-assistant/latex-assistant/src/` è una fonte di forma
  e verifica tecnica, non una copia line-by-line. Le scelte che seguono sono adattate al runtime
  Telegram e sono controllate negli step.
- **Lingua.** Prosa in italiano; identificatori, nomi di file, commenti nel codice, branch, commit
  e titoli PR in inglese. Commenti solo per un perché non ovvio.
- **Struttura Python.** Uno file per responsabilità sotto `pipeline/latex_pipeline/`, con
  `pipeline/tests/unit/test_<file>.py` per ogni file testato. Nessuna dipendenza nuova senza
  approvazione dell'utente.
- **Modelli.** Si usa Pydantic, già reso disponibile da FastAPI. I tipi letterali restano
  `paragraph`, `heading`, `list` in ingresso e `paragraph`, `heading`, `display_math`, `list`
  in uscita. Schema JSON flat, senza `$ref`/`$defs`.
- **Identificatori.** L'ID è composto da 8 caratteri esadecimali dell'hash SHA-256 di
  `"<tipo>:<livello>\n<testo>"`, UTF-8. `<livello>` è `1`, `2` o `3` per un heading e `None`
  negli altri casi. Lo stesso testo e tipo producono lo stesso ID su tutte le chiamate e la
  posizione nel documento non entra nell'hash.
- **Divisione.** Una riga vuota separa i blocchi. Un heading è una riga che corrisponde a
  `^(#{1,3})\s+(.*\S)\s*$`; si tolgono il numero di `#` e il testo vuoto. Il testo del titolo
  mantiene il contenuto dopo i marker. Linee consecutive iniziate da `-` o da un numero seguito
  da `.` formano un `list`; il resto forma `paragraph`. Un cambio di tipo o un heading separa il
  blocco corrente. Un testo privo di blocchi produce il documento vuoto in m05, come nel prior art;
  il testo vuoto come esito viene introdotto in m08.
- **Limite.** `MAX_BLOCK_CHARS = 3000`, contato sui caratteri Unicode del testo del blocco. Il
  limite si verifica prima di qualsiasi chiamata al client.
- **Ordine dei controlli.** Prima la normalizzazione Unicode, poi:
  1. errore del client LLM;
  2. JSON non valido o `block_id` diverso;
  3. comando vietato;
  4. carattere di controllo;
  5. graffe non bilanciate;
  6. comando matematico fuori dal math mode.
  `too_long` è controllato prima dell'ordine sopra.
- **Motivi.** I nomi pubblici dei fallimenti sono `too_long`, `llm_error`, `invalid_json`,
  `forbidden_command`, `broken_escape`, `unbalanced_braces`, `unwrapped_math`.
- **Comandi vietati.** Minimo iniziale: `\usepackage`, `\documentclass`, `\input`, `\include`,
  `\write`, `\openin`, `\openout`, `\immediate`, `\def`, `\newcommand`, `\renewcommand`,
  `\catcode`. Il matching è sul nome completo del comando, non sui prefissi.
- **Avviso fallito.** Nel `.tex`, per un blocco fallito scrivere esattamente
  `Blocco <id> non convertito: riscrivi questo passaggio in modo più chiaro.`
  Nessun testo originale, parentesi aggiuntive o testo in grassetto.
- **Template.** `pipeline/templates/main.tex` contiene il preambolo fisso dell'architettura e
  esattamente un segnaposto `%%BODY%%`. L'assembler sostituisce una sola volta il segnaposto.
  Ogni blocco è preceduto da `% BLOCK <id>`.
- **LLM finto.** Un singolo modulo `ProductFakeLlmClient` o equivalente legge soltanto il testo e
  il tipo del blocco dal payload e restituisce JSON deterministico. Non accede a rete, Ollama,
  Groq o provider reali. Frammenti fissi:
  - `paragraph`: `Paragrafo convertito dall'LLM finto.`, tipo `paragraph`;
  - `heading`: `\section*{<testo del titolo>}`, tipo `heading`;
  - `list`: `\begin{itemize}\n\item Elemento convertito dall'LLM finto\n\end{itemize}`, tipo
    `list`.
  Lo schema continua ad ammettere `display_math` come tipo LLM valido. Il fake deve anche usare
  il `block_id` ricevuto; non serve che scelga `display_math` nel mapping base.
- **Test mode.** La pipeline usa la variabile booleana `FAKE_LLM=true` per attivare il fake.
  Valori veri sono `1`, `true`, `yes`, `on`; altri valori lo disattivano. All'avvio stampa
  esattamente `FAKE LLM ACTIVE` solo se attivo. `GET /api/status` mantiene `{"status":"ok"}` e
  restituisce `test_mode: true` solo in fake mode. Fuori dal fake mode restituisce
  `test_mode: false`.
- **Test.** Per ogni modulo Python un `test_<file>.py`. Testare casi validi, limiti esatti,
  tutti i motivi di fallimento, prevalenza dell'ordine, nessuna retry, nessuna chiamata oltre
  3000 caratteri, continuità dopo un blocco fallito e nessun contatto di rete nel fake. La
  coverage Python resta almeno al 90%. I test web usano Vitest.
- **Comandi baseline.** I comandi veri si lanciano dalla cartella della componente:
  `uv run python -m pytest`, `uv run ruff check .`,
  `uv run ruff format --check .`, `uv run ty check`. Per il test che blocca lo spawn dell'eseguibile
  pytest nell'ambiente corrente, usare `python -m pytest` finché lo spawn torna disponibile.
- **Integrazione differita.** m03/m04 non hanno ancora `REQUIREMENTS.md` nel repository. La parte
  interna viene completata prima. Quando m03/m04 saranno presenti su `main`, il task finale
  riunisce i rami, legge di nuovo i loro requisiti e porta la conversione nel flusso dei job
  esistente; non anticipa né cambia il loro contratto.

### Override

1. **Il PDF resta fisso.** `ROADMAP.md`, m05, usa il `.tex` dinamico ma il PDF del compilatore
   resta quello di m01 fino a m07. Il piano usa il fixture corrente del compilatore, senza leggere
   o cambiare il PDF.
2. **Nessun testo vuoto come errore.** L'evento `failed` e il rifiuto del testo vuoto arrivano in
   m08. In m05 un testo privo di blocchi continua a produrre un `.tex` con corpo vuoto.
3. **Posizione del badge.** Il mockup non fissa la posizione del badge. Il piano lo mette
   nell'header della chat accanto a `latex-assistant`, con il testo esatto `test mode`.
4. **Nessun provider reale in m05.** Non si riintroducono Ollama o Groq nel compose e nel fake.
   Il client reale resta fuori da m05, come richiesto dalla deviazione del milestone.

## Passi

### 1. Portare il dominio dei blocchi e il segmento

- **What.** Aggiungere modelli Pydantic stabili e il segmentatore deterministico.
- **Where.**
  - `pipeline/latex_pipeline/models.py`
  - `pipeline/latex_pipeline/segmenter.py`
  - `pipeline/tests/unit/test_models.py`
  - `pipeline/tests/unit/test_segmenter.py`
- **How.**
  - Definire `Block`, `LlmResponse`, `BlockResult`, `ConvertedBlock`, `Report` e i literal dei tipi
    usando Pydantic. `Block` è immutabile e contiene `block_id`, `block_type`, `text` e
    `level: int | None`. `LlmResponse` richiede `block_id`, `block_type`, `latex`, `confidence` e
    `ambiguities`; `notes` è opzionale. `parse_llm_response(raw, expected_block_id)` valida JSON,
    oggetto, schema e corrispondenza dell'ID.
  - Implementare `segment(text)`. Riusare la forma verificata in
    `../latex-assistant/latex-assistant/src/segmenter.py:1-49` e
    `../latex-assistant/latex-assistant/src/models.py:1-76`, adattando i nomi al pacchetto
    `latex_pipeline`.
  - Separare le linee consecutive dello stesso tipo, ma flushare sempre tra paragrafi, liste e
    heading. La lista conserva i marker `-` o numerici nel testo. Il heading restituisce solo il
    testo dopo i marker e porta `level`.
- **Depends on.** —

### 2. Portare normalizzazione e controlli LaTeX

- **What.** Creare la tabella Unicode e i controlli puri nell'ordine richiesto.
- **Where.**
  - `pipeline/latex_pipeline/safety.py`
  - `pipeline/tests/unit/test_safety.py`
- **How.**
  - Portare la tabella fissa dei simboli matematici e delle lettere greche di
    `../latex-assistant/latex-assistant/src/safety.py:148-240`, adattandola alla costante
    `UNICODE_TO_LATEX`.
  - Normalizzare solo dentro regioni math per tutti i simboli, tranne i simboli testuali sicuri
    `±×÷·` fuori dal math mode. Implementare `find_forbidden`, `find_control_chars`,
    `check_unbalanced_braces` e `find_unwrapped_math`.
  - Riusare il matching verificato in
    `../latex-assistant/latex-assistant/src/safety.py:1-147` e
    `../latex-assistant/latex-assistant/src/safety.py:241-280`, senza ricopiare il modulo
    completo. I controlli ignorano correttamente i backslash raddoppiati, i commenti e le regioni
    math enumerate dalla convenzione.
- **Depends on.** —

### 3. Creare il contratto LLM e il fake deterministico

- **What.** Definire l'interfaccia del client e il falso prodotto che risponde senza rete.
- **Where.**
  - `pipeline/latex_pipeline/llm_client.py`
  - `pipeline/tests/unit/test_llm_client.py`
- **How.**
  - Definire `LlmReply(text, ...)`, `LlmError`, `LlmUnavailableError`, `LlmClient` come Protocol e
    `RESPONSE_SCHEMA` flat. Il fake espone `complete_json(system, user, *, schema)`, valida che lo
    schema ricevuto contenga il contratto atteso e registra l'ultimo payload per i test.
  - Il fake decodifica il payload JSON con `block_id`, `block_type` e `text_it`, genera una
    risposta JSON deterministica dal mapping della sezione Convenzioni e usa lo stesso
    `block_id`. Non implementa Ollama, Groq o chiamate HTTP.
  - Riusare l'idea di interfaccia da
    `../latex-assistant/latex-assistant/src/llm_client.py:11-44`, ma non portare il doppio a
    codei test: il fake è il doppio di prodotto richiesto da m05.
- **Depends on.** 1

### 4. Convertire un blocco e assemblare il documento

- **What.** Applicare limiti e controlli a ogni blocco, poi montare il `.tex` fisso.
- **Where.**
  - `pipeline/latex_pipeline/converter.py`
  - `pipeline/latex_pipeline/assembler.py`
  - `pipeline/latex_pipeline/pipeline.py`
  - `pipeline/templates/main.tex`
  - `pipeline/tests/unit/test_converter.py`
  - `pipeline/tests/unit/test_assembler.py`
  - `pipeline/tests/unit/test_pipeline.py`
- **How.**
  - `convert_block(block, llm, system_prompt)` rifiuta prima se `len(block.text) > 3000`.
  - Per altri errori usare `LlmError` per un fallimento del singolo blocco e
    `LlmUnavailableError` per arrestare l'intera conversione. Dopo la risposta LLM usare
    `parse_llm_response`, normalizzazione, e i controlli del passo 2 nell'esatto ordine.
    Riusare la struttura del flusso da
    `../latex-assistant/latex-assistant/src/converter.py:35-94`.
  - `run(text, llm, system_prompt)` segmenta, converte in ordine e costruisce `PipelineResult(tex,
    report)`. Un `BlockResult` fallito diventa `ConvertedBlock(block_id, latex=None)`;
    l'assemblatore produce l'avviso esatto e continua. Nessun retry e nessuna chiamata a blocchi
    successivi dopo `LlmUnavailableError`.
  - `assemble(blocks, template)` sostituisce `%%BODY%%` una volta e antepone ogni marker.
    Riusare il contratto di `../latex-assistant/latex-assistant/src/assembler.py:1-28`, ma usare
    l'avviso testo puro esatto della sezione Convenzioni.
  - Il test aggiunge casi combinati per verificare che il primo motivo prevalga sugli altri.
- **Depends on.** 1, 2, 3

### 5. Attivare il fake nella pipeline e nello stato

- **What.** Selezionare il fake dall'ambiente, scrivere il log e riportare il test mode.
- **Where.**
  - `pipeline/latex_pipeline/api.py`
  - `pipeline/tests/unit/test_api.py`
  - `compose.yaml`
- **How.**
  - Aggiungere un factory interno che legge `FAKE_LLM` e costruisce `ProductFakeLlmClient`.
    Poiché m05 non implementa provider reali, un valore falso o assente attiva comunque il
    contratto fake finché il fake mode non è sostituito in m06. Tuttavia `/api/status` usa
    `test_mode` solo conforme alla variabile.
  - All'import o all'avvio dell'applicazione, quando il fake è attivo, stampare
    `FAKE LLM ACTIVE`. Non stampare il testo utente, le risposte complete o altri dati sensibili.
  - Aggiornare `status()` di `pipeline/latex_pipeline/api.py:4-10` perché restituisca
    `status: "ok"` e il booleano `test_mode`.
  - Nel compose aggiungere `FAKE_LLM=true` al servizio `pipeline`, senza aggiungere Ollama né
    esporre porte nuove. Questa configurazione abilita gli end-to-end successivi.
- **Depends on.** 3, 4

### 6. Integrare conversione e pagina dopo m03/m04

- **What.** Sostituire la modalità pass nel flusso dei job esistente e mostrare il badge.
- **Where.**
  - `pipeline/latex_pipeline/api.py`
  - `pipeline/latex_pipeline/jobs.py`
  - `pipeline/latex_pipeline/compiler_client.py`
  - `pipeline/tests/unit/test_api.py`
  - `pipeline/tests/unit/test_jobs.py` se il job implementation esiste
  - `web/src/App.tsx`
  - `web/tests/unit/test_App.tsx`
  - `tests/e2e/system/`
- **How.**
  - Quando m03/m04 sono stati uniti su `main`, prima rileggere i loro `REQUIREMENTS.md` e usare
    esclusivamente i nomi, i dati e gli esiti già presenti. Non riscrivere API, SSE, salvataggio
    dell'ultimo job o i download già implementati.
  - Nel job, passare il testo alla pipeline `run`, ottenere il `.tex` dinamico e conservarlo come
    risultato `.tex`. Mandare lo stesso `.tex` al compilatore via `COMPILER_URL` e restituire il
    PDF fisso del compilatore. I blocchi falliti non impediscono al job di assemblare il `.tex`.
  - La logica di conversione non ricalcola il PDF e non cambia il fixture del compilatore.
  - Nell'header di `App.tsx`, accanto al nome `latex-assistant`, aggiungere il badge visibile con
    il testo `test mode`. L'unit test verifica testo e visibilità.
  - Gli end-to-end usano il compose con `FAKE_LLM=true`, inviano un testo, verificano badge,
    `.tex` dinamico e PDF ancora identico al fixture m01.
- **Depends on.** 5, quando m03/m04 esistono su `main`

## Criteri di accettazione

- [x] AC-1 → step 1: il testo è diviso nei tipi previsti nell'ordine originale; i titoli non
  contengono `#`, liste con `-` e numeri sono riconosciute e gli identificatori restano stabili
  tra chiamate e posizioni.
- [ ] AC-2 → step 3: il LLM finto produce una risposta JSON valida e ripetibile per ogni tipo,
  usa l'identificativo ricevuto e non contatta servizi esterni.
- [ ] AC-3 → step 4: un blocco da 3000 caratteri viene elaborato; uno da 3001 riceve
  `too_long` e non viene inviato al fake.
- [ ] AC-4 → steps 2, 4: ogni controllo LaTeX rifiuta il proprio caso invalido con il motivo
  previsto e il primo controllo nell'ordine prevale sugli altri.
- [ ] AC-5 → step 4: il fallimento genera l'avviso esatto
  `Blocco <id> non convertito: riscrivi questo passaggio in modo più chiaro.`, non reinserisce
  il testo originale, non ritenta e non impedisce i blocchi successivi.
- [ ] AC-6 → step 4: il `.tex` contiene il preambolo fisso, i marker `% BLOCK <id>` e i frammenti
  convertiti; il PDF del compilatore resta identico al fixture di m01.
- [ ] AC-7 → step 5: all'avvio con il fake attivo compare `FAKE LLM ACTIVE`; `GET /api/status`
  risponde `200`, conserva `status: "ok"` e include `test_mode: true`.
- [ ] AC-8 `(manual — leave unticked, report as pending)` → step 6: dopo il completamento di
  m03/m04, l'end-to-end mostra il badge `test mode`, espone il `.tex` dinamico e continua a
  ricevere il PDF fisso.
- [ ] AC-9 → steps 1-6: unit test delle parti Python e web passano con coverage almeno al 90%;
  l'end-to-end manuale sopra passa con il compose e il LLM finto attivo.

## Decisions log

Quando una decisione stabilita devia dal piano o lo estende, aggiungere una riga con la decisione e
il motivo a `DECISIONS.md` accanto a questo piano, nel momento in cui viene stabilita.

## Tasks

### Group 1 — pipeline conversion with fake LLM

- *Depends on* nothing
- *Try it* start `docker compose up --build pipeline web compiler`, call
  `curl http://127.0.0.1:8080/api/status`, and run
  `cd pipeline && uv run python -m pytest` after task 1.4 to exercise conversion from a small
  Python invocation or the unit test suite.

- [x] **1.1 add block models and segmentation** — step 1
  - *Done when* `pipeline/tests/unit/test_models.py` and
    `pipeline/tests/unit/test_segmenter.py` pass; headings, paragraphs, lists and stable IDs are
    verified.
  - *Satisfies* AC-1
  - *Commit* `feat(pipeline): add block models and segmentation`

- [ ] **1.2 add Unicode normalization and LaTeX safety checks** — step 2
  - *Done when* `pipeline/tests/unit/test_safety.py` passes and covers normalization, forbidden
    commands, control characters, braces and math outside math mode.
  - *Satisfies* AC-4
  - *Commit* `feat(pipeline): add LaTeX safety checks`

- [ ] **1.3 add fake LLM client contract** — step 3
  - *Done when* `pipeline/tests/unit/test_llm_client.py` passes and proves deterministic JSON,
    matching `block_id`, flat schema validity and no network access.
  - *Satisfies* AC-2
  - *Commit* `feat(pipeline): add deterministic fake LLM`

- [ ] **1.4 convert blocks and assemble the fixed document** — step 4
  - *Done when* conversion, assembler and pipeline unit tests pass; 3000/3001 characters,
    ordered failures, warnings and continuation after failed blocks are verified.
  - *Satisfies* AC-3, AC-4, AC-5, AC-6
  - *Commit* `feat(pipeline): assemble converted blocks`

- [ ] **1.5 enable fake mode and report test status** — step 5
  - *Done when* `GET /api/status` returns `status: "ok"` and `test_mode: true`; startup prints
    `FAKE LLM ACTIVE`; the pipeline unit suite and Docker compose start pass.
  - *Satisfies* AC-7
  - *Commit* `feat(pipeline): enable fake LLM test mode`

### Group 2 — fake LLM job and page integration

- *Depends on* Group 1 and completion of m03/m04 requirements and implementation

- [ ] **2.1 integrate conversion with jobs and the test-mode badge** — step 6
  - *Done when* unit tests for modified Python and web files pass with coverage at least 90%; the
    compose end-to-end preserves the fixed PDF, exposes the dynamic `.tex` and shows `test mode`.
  - *Satisfies* AC-8 (manual — leave unticked, report as pending), AC-9
  - *Commit* `feat(pipeline): integrate fake conversion with jobs`
