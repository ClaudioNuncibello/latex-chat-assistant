# Componenti Python

Per ora la repo non contiene codice Python: queste regole valgono dal primo file. Test e controlli
sono in `docs/testing.md`.

## Dipendenze con uv

- Solo la forma ufficiale di uv: `pyproject.toml` e `uv.lock`, senza `requirements.txt`.
- **Workspace** (più progetti che condividono un solo file di versioni bloccate): un
  `pyproject.toml` nella radice, più uno per ogni componente con le sue dipendenze. La componente si
  aggiunge a `members` in quello della radice.
- Il `uv.lock` è uno solo, nella radice, e si modifica solo con uv.
- `[dependency-groups].dev` (per esempio `pytest`) sta nel `pyproject.toml` della radice, perché è
  comune a script e componenti.
- Ogni immagine Docker installa solo la sua componente: `uv sync --package <componente>`.

## Comandi

```
uv sync                      # installa il workspace
```

Un comando nuovo si aggiunge qui.
