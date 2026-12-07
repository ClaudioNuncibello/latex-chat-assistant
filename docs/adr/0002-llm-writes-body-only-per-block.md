# L'LLM scrive solo il corpo, un Blocco alla volta, in JSON con schema

Il LaTeX prodotto dall'LLM non è attendibile, e neanche il testo dell'utente. Per questo l'LLM
produce solo il corpo del documento: riceve un **Blocco** alla volta e risponde con un JSON che
segue uno schema e contiene il **Frammento**. Il preambolo è fisso, e l'LLM non lo vede né lo
modifica.

I motivi:

- contro `\write18`, `\input` di file, `\openout` e le ridefinizioni le difese sono due: il
  preambolo fisso, che l'LLM non tocca, e l'elenco dei comandi vietati, controllato sul corpo prima
  di montare il documento;
- il modello vede solo il Blocco, quindi istruzioni nascoste nel testo dell'utente toccano al
  massimo quel Blocco;
- ogni risposta si controlla prima di entrare nel documento (schema, `block_id`, comandi vietati);
  un Blocco che non passa diventa un **Avviso** e il resto del documento si produce lo stesso.
