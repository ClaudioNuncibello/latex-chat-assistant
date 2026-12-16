export interface InputHistory {
  readonly entries: readonly string[];
  readonly index: number; // entries.length means past the last entry: nothing recalled
}

export const EMPTY_HISTORY: InputHistory = { entries: [], index: 0 };

export function record(history: InputHistory, text: string): InputHistory {
  const entries = [...history.entries, text];
  return { entries, index: entries.length };
}

export function previous(history: InputHistory): InputHistory | null {
  if (history.index === 0) {
    return null;
  }
  return { entries: history.entries, index: history.index - 1 };
}

export function next(history: InputHistory): InputHistory | null {
  if (history.index === history.entries.length) {
    return null;
  }
  return { entries: history.entries, index: history.index + 1 };
}

export function shown(history: InputHistory): string {
  return history.entries[history.index] ?? "";
}
