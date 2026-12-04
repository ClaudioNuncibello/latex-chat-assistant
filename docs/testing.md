# Test e controlli

Vale per tutte le componenti.

## Cosa si testa

- Ogni script e ogni file di codice ha i suoi **unit test**, scritti nello stesso task.
- La **coverage** (la percentuale di codice eseguita dai test) resta almeno al 90%: sotto, il
  controllo fallisce.
- Unica eccezione: `web/public/animations/`, codice solo decorativo, senza unit test, coverage e
  controllo dei tipi. Lint e formattazione di Biome valgono anche lì. Ogni modifica si prova a mano
  nel browser (`docs/web.md`, sezione Animazioni). La logica dell'applicazione sta fuori da quella
  cartella.

## Dove stanno

Ogni componente tiene i suoi test nella sua cartella.

```
<componente>/
  ...                     # codice e configurazione
  tests/
    unit/                 # un file di test per ogni file testato: test_<file>
    e2e/                  # solo se la componente ha end-to-end
tests/
  unit/scripts/           # i test di scripts/
  e2e/system/             # percorsi che attraversano più componenti
```

- In `web` il codice sta in `web/src/<file>.tsx` e il suo test in `web/tests/unit/test_<file>.tsx`.
- Componenti Python: con il primo test, la cartella `<componente>/tests/unit` si aggiunge a
  `testpaths` nel `pyproject.toml` della radice, altrimenti pytest non lo esegue.
- Le immagini Docker finali non contengono i test.

## Controlli prima di pubblicare un branch

Si lanciano quelli delle parti toccate.

Python, dalla radice (soglia di coverage: `fail_under` in `pyproject.toml`):

```
uv run pytest                # unit test con coverage
uv run ruff check .          # lint
uv run ruff format .         # formattazione (--check per solo verificare)
uv run ty check              # controllo dei tipi
```

`web`, dalla cartella `web/` (serve Node 24; soglia di coverage in `web/vite.config.ts`):

```
npm run check                # lint e formattazione con Biome, senza modificare i file
npm run test                 # unit test con Vitest e coverage
npm run typecheck            # controllo dei tipi
npm run build                # build dei file statici
```

`npm run fix` applica la formattazione e le correzioni sicure di Biome.

## Sulla PR

Le GitHub Action eseguono questi controlli, e se uno fallisce il merge è impedito:

| File in `.github/workflows/` | Cosa esegue |
|---|---|
| `test.yml` | pytest su Linux, Windows e macOS; salta i test finché la repo non ha file `.py` |
| `lint.yml` | `ruff check`, `ruff format --check`, `ty check` |
| `web.yml` | Biome, Vitest con coverage, controllo dei tipi |

Per ora non eseguono gli end-to-end né la build Docker.

## End-to-end

Un test **end-to-end** prova il sistema avviato, come lo userebbe una persona. Si lanciano a mano
quando una modifica tocca i punti che coprono, e l'esito si riporta nella PR.
