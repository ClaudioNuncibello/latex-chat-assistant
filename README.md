# latex-chat-assistant

Scrivere un documento LaTeX senza conoscere LaTeX.

L'idea è una pagina web in forma di chat: si scrive in italiano naturale e si ottiene un PDF
impaginato in LaTeX. Anche le formule si dettano a parole, per esempio «integrale da zero a infinito
di e alla meno x quadro dx».

## L'idea di fondo

Un modello linguistico converte il testo in LaTeX, un blocco alla volta; il risultato viene
controllato, montato in un documento dal formato fisso e compilato in un ambiente isolato, perché il
codice prodotto da un modello non è considerato attendibile. Nella pagina si vede l'anteprima del PDF
e si scaricano il PDF e il sorgente `.tex`. Il modello può essere quello di un gestore, via API,
oppure uno locale.

Il progetto è in sviluppo.

## Documentazione

- [Architettura](docs/skeleton/ARCHITECTURE.md): componenti, come parlano tra loro, cosa esiste oggi.
- [Roadmap](docs/skeleton/ROADMAP.md): le milestone in ordine di costruzione.
- [AGENTS.md](AGENTS.md): come si lavora, e la mappa degli altri documenti.
