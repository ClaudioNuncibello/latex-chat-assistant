# latex-chat-assistant

Una pagina in forma di chat trasforma un testo scritto in italiano naturale, formule dettate a
parole comprese, in un documento PDF LaTeX. Questo è il glossario dei termini del progetto.

## Linguaggio

### Il sistema

**Componente**:
Parte del sistema con la sua cartella e il suo container: `web`, `pipeline`, `compiler`. Il modello
linguistico non è una componente: il codice che lo chiama è un modulo della pipeline, e `ollama` è
un container di terzi.
_Evitare_: servizio, modulo

**Backend**:
La fonte del modello scelta dall'utente: l'API di un gestore oppure il modello locale.
_Evitare_: motore; «backend» nel senso di codice lato server

**Skeleton**:
Il sistema con tutte le **Componenti** collegate ma senza la logica vera: la pipeline è in
**modalità *pass*** e il compilatore restituisce sempre lo stesso PDF. Non è la fase Skeleton del
workflow, che dà il nome alla cartella `docs/skeleton/`.
_Evitare_: scheletro

**Modalità *pass***:
Comportamento provvisorio della pipeline nello **Skeleton**: ignora il testo ricevuto e manda al
compilatore un `.tex` fisso. Non è **test mode**; la sostituisce l'**LLM finto**.

**LLM finto**:
Sostituto del modello che restituisce sempre **Frammenti** fissi, per provare il sistema senza un
modello vero. Quando è acceso, il sistema è in **test mode**.
_Evitare_: mock, modello di test

**Test mode**:
Stato del sistema in cui è acceso l'**LLM finto**, segnalato nella pagina perché non lo si scambi
per un modello vero.
_Evitare_: modalità test

### La conversione

**Job**:
La conversione di un testo inviato, dall'invio al suo **Esito**.
_Evitare_: richiesta, task

**Blocco**:
Pezzo del testo dell'utente convertito per conto suo, come un paragrafo, un titolo o un elenco.
_Evitare_: segmento, frammento

**Frammento**:
Il LaTeX prodotto per un **Blocco**; i Frammenti, montati nel preambolo fisso, formano il
documento.

**Avviso**:
Testo messo nel documento al posto di un **Blocco** non convertito, che chiede all'utente di
riscrivere quel passaggio.
_Evitare_: errore

**Esito**:
Come finisce un **Job**: *riuscito*; *riuscito con avvisi*, cioè con il PDF prodotto e almeno un
**Avviso**; *fallito*, con una causa, per esempio compilazione fallita o modello non disponibile.
_Evitare_: risultato, stato
