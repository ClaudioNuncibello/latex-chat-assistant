# Idea

## Problema

Scrivere un documento LaTeX senza conoscere LaTeX. Chi scrive deve conoscere l'italiano, non LaTeX:
anche le formule si dettano a parole, per esempio «integrale da zero a infinito di e alla meno x
quadro dx».

## Visione

Una pagina web in forma di chat. L'utente scrive in italiano naturale e ottiene un documento PDF
impaginato in LaTeX. Nella pagina vede l'anteprima del PDF e scarica il PDF e il sorgente `.tex`.

Un modello linguistico (LLM) converte il testo in LaTeX, un blocco alla volta. Il risultato viene
controllato, montato in un documento dal formato fisso e compilato in un ambiente isolato. L'LLM può
essere quello di un gestore, via API, oppure uno locale.

Il progetto rispetta i criteri di un corso universitario (vedi
`qd-starter-pack` sotto «Strumenti e scoperte»).

## Cosa lo rende diverso

- **Basta l'italiano.** Testo e formule si scrivono a parole, senza comandi LaTeX.
- **Il codice prodotto dall'LLM non è considerato attendibile.** L'LLM scrive solo il corpo del
  documento; ogni blocco passa da controlli prima di entrare nel documento; la compilazione avviene
  in un container isolato.
- **Un blocco sbagliato non ferma il documento.** Diventa un avviso nel PDF che chiede di riscrivere
  quel passaggio, e il resto del documento si produce.
- **LLM a scelta.** Lo stesso testo si converte con un modello via API oppure con un modello locale.

## Strumenti e scoperte

- **Criteri del corso**: repo `UNICT-Quality-Development/qd-starter-pack`.
- **Repo di prova (privata)**: contiene una pipeline di conversione già sperimentata. Si porta in
  questa repo un pezzo alla volta, ognuno con i suoi test.
- **Esperimenti nella repo di prova**: Ollama installato direttamente su un Mac con 8 GB di memoria,
  modello `qwen2.5:3b`, temperatura 0, 9 esempi di un dataset. Numeri indicativi, non una
  valutazione:
  - con il prompt `v2`, 8 risposte su 9 sono valide e 5 su 9 identiche al risultato atteso;
  - su un secondo testo di 9 blocchi, con il prompt `v1`, tutto compila su Overleaf ma 4 blocchi
    hanno contenuto sbagliato: **compilare non vuol dire essere corretti**.
- **Client verso Ollama nella repo di prova**: parla il protocollo nativo di Ollama (`/api/chat`, lo
  schema JSON nel campo `format`). Passa per ogni richiesta le opzioni `num_ctx`, `num_gpu`,
  `num_thread` e `keep_alive`, che servono sulle macchine Windows con GPU.

## Ipotesi da verificare

| # | Ipotesi | Come si verifica |
|---|---|---|
| L1 | Basta un solo client, l'SDK `openai`, sia verso OpenAI sia verso Ollama attraverso il suo ingresso compatibile `/v1`; non servono due client (`OllamaClient` nativo e `OpenAIClient`). Un client solo è meno codice; due tengono le opzioni per richiesta e il codice già collaudato. | dopo la prova di L2 |
| L2 | Ollama, chiamato dall'ingresso `/v1`, rispetta lo schema JSON dei blocchi e dà la stessa qualità di oggi con `qwen2.5:3b`. OpenAI accetta lo stesso schema in modalità stretta (limiti numerici di `confidence`, campi obbligatori). Se lo schema non passa, il client unico di L1 non funziona. | prova: container `ollama` con `qwen2.5:3b`, un blocco vero mandato da entrambi gli ingressi, confronto di validità e tempi |
| L4 | `qwen2.5:3b` basta per la demo, senza un modello più grande. Negli esperimenti sbaglia ancora formule difficili (binomiali, simboli). Resta da scegliere anche il modello OpenAI del backend API. | misura sullo stesso dataset con i modelli candidati; scelta del team |
| L6 | Il prompt `v2`, tarato su `qwen2.5:3b`, funziona anche con un modello OpenAI. Ogni modifica a prompt ed esempi va confrontata con una baseline. | confronto sullo stesso dataset quando c'è il client API |
| L7 | Annullare una richiesta in corso interrompe davvero la generazione, su Ollama e su OpenAI, e libera il modello. | nella prova di L2: si chiude la connessione a metà richiesta |

## Fuori scope

- **Login e più utenti.** Uso locale, un utente alla volta, senza login.
- **Chat salvate e lista dei PDF della sessione.** La pipeline conserva solo l'ultimo risultato.

## Domande aperte

- Quali strumenti esistenti risolvono già lo stesso problema, e in cosa questo progetto si distingue
  da loro? Le fonti non fanno il confronto.
