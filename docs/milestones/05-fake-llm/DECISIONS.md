# m05 Conversione con LLM finto: decisioni

- Il filtro LaTeX rifiuta `\csname`, `\makeatletter` e `^^`, perché la revisione ha mostrato che
  queste forme possono aggirare i controlli esistenti e leggere file tramite espansione TeX.
- La pipeline dichiara Pydantic come dipendenza diretta, perché `models.py` lo importa e non deve
  dipendere dal fatto che FastAPI lo installi indirettamente.
