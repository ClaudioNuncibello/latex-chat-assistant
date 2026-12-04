# latex-chat-assistant

Una pagina in forma di chat trasforma un testo scritto in italiano naturale in un documento PDF
LaTeX. Questo è il glossario dei termini del progetto.

## Linguaggio

**Componente**:
Parte del sistema con la sua cartella e il suo container: `web`, `pipeline`, `compiler`. Il modello
linguistico non è una componente: il codice che lo chiama è un modulo della pipeline, e `ollama` è un
container di terzi.
_Evitare_: servizio, modulo

**Blocco**:
Pezzo del testo dell'utente convertito per conto suo, come un paragrafo, un titolo o un elenco.
_Evitare_: segmento, frammento

**Job**:
La conversione di un testo inviato, dall'invio al suo esito.
_Evitare_: richiesta, task

**Backend**:
La fonte del modello scelta dall'utente: l'API di un gestore oppure il modello locale.
_Evitare_: motore; «backend» nel senso di codice lato server

**LLM finto**:
Sostituto del modello che restituisce sempre frammenti fissi, per provare il sistema senza un modello
vero. Quando è acceso, il sistema è in **test mode**.
_Evitare_: mock, modello di test
