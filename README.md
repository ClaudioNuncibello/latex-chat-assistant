# latex-chat-assistant

Una pagina web in forma di chat che trasforma un testo scritto in italiano naturale in un documento
PDF LaTeX. Le formule si dettano a parole, per esempio «integrale da zero a infinito di e alla meno
x quadro dx»: chi scrive deve conoscere l'italiano, non LaTeX.

## Stato

Il progetto è in sviluppo e **non converte ancora il testo**.

- **C'è:** la componente `web`, in un container, con la disposizione della pagina (mascotte animata e
  area chat), l'animazione di caricamento, la casella di testo e i pulsanti, per ora senza effetto.
- **Manca:** l'invio dei messaggi, l'anteprima e i download, e le componenti `pipeline` e `compiler`.

I prossimi passi di `web` sono in [docs/web-piano.md](docs/web-piano.md).

## Provare la pagina

Serve Docker. Dalla radice della repo:

```
docker build -t latex-chat-web web
docker run --rm -p 127.0.0.1:8080:8080 latex-chat-web
```

La pagina risponde su http://127.0.0.1:8080.

## Cosa farà

- **Chat:** si scrive il testo e si vede lo storico dei messaggi della sessione.
- **Controllo del modello:** si sceglie il backend (l'API di un gestore oppure Ollama in locale), si
  vede se il modello è occupato (in quel caso l'invio è bloccato), si annulla la richiesta in corso e
  si rigenera l'ultima.
- **Documento:** anteprima del PDF, download del PDF, vista e download del sorgente `.tex`.

La pagina è pensata per l'uso locale, un utente alla volta, senza login.

## Come funzionerà

```
browser ──► web ──► pipeline ──► compiler
                       │
                       └──► modello linguistico (API oppure Ollama)
```

La pipeline restituisce il PDF a `web`, che lo mostra nella pagina. Ogni componente ha la sua
cartella e il suo container Docker:

| Componente | Cosa fa |
|---|---|
| `web` | serve la pagina chat e inoltra richieste e risposte tra il browser e la pipeline |
| `pipeline` | divide il testo in blocchi, chiede al modello di convertirli, controlla il risultato e assembla il documento |
| `compiler` | compila il LaTeX in un ambiente isolato e restituisce il PDF |

Il modello linguistico non è una componente: lo chiama un modulo della pipeline e, in locale, gira in
un container di Ollama.

Il LaTeX prodotto da un modello è trattato come non attendibile: il preambolo del documento è un
modello fisso e la compilazione avviene solo in un ambiente isolato, senza rete.

## Documentazione

| Documento | Cosa contiene |
|---|---|
| [docs/architettura-generale.md](docs/architettura-generale.md) | requisiti, componenti, decisioni prese e domande aperte |
| [docs/web.md](docs/web.md) | la componente `web`: scelte, file e comandi |
| [docs/testing.md](docs/testing.md) | test e controlli |
| [docs/python.md](docs/python.md) | regole per il codice Python |
| [CONTEXT.md](CONTEXT.md) | glossario dei termini del progetto |

## Come si lavora

Un branch per ogni task e una pull request per ogni branch, rivista dal collega prima del merge. Il
percorso completo e le convenzioni sui nomi sono in [AGENTS.md](AGENTS.md), che guida anche gli
agenti di programmazione usati nel progetto, Claude Code e Antigravity. I ticket sono le issue di
GitHub ([come si scrivono](docs/agents/issue-tracker.md)).
