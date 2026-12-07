# Il compilatore è un servizio HTTP sempre acceso

Il `.tex` va compilato in un ambiente isolato, perché né il testo dell'utente né il LaTeX prodotto
dall'LLM sono attendibili. Il compilatore è quindi un servizio HTTP sempre acceso, nel suo container:
la pipeline gli invia il `.tex` e riceve il PDF oppure l'errore di compilazione.

## Opzioni considerate

- **Un container creato a ogni richiesta**: scartato. Per crearlo la pipeline dovrebbe accedere al
  socket Docker, e questo è un rischio maggiore di quello che l'isolamento evita.
