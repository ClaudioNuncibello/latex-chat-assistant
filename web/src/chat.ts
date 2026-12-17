export type LineKind = "user" | "bot" | "sys";

export interface TextLine {
  id: number;
  kind: LineKind;
  text: string;
}

export interface AttachmentLine {
  id: number;
  kind: "attachment";
  jobId: string;
}

export type ChatLine = TextLine | AttachmentLine;

export type Reply =
  | { kind: "clear" }
  | { kind: "system"; lines: readonly string[] } // typed letter by letter, as system lines
  | { kind: "job" };

export const GREETING: readonly string[] = [
  "latex-assistant v0.1",
  "scrivi le tue espressioni in modo semplice, io le trasformo in LaTeX.",
  'prova: "integrale da 0 a infinito di x al quadrato dx"   (/help per i comandi)',
];

export const HELP: readonly string[] = [
  "scrivi una formula a parole e te la trasformo in LaTeX.",
  "  /help    mostra questo aiuto",
  "  /clear   pulisce lo schermo",
  "frecce su/giù: messaggi precedenti",
];

export const DOCUMENT_READY = "ecco il tuo documento:";

export const JOB_FAILED = "non sono riuscito a creare il documento: riprova.";

export function reply(text: string): Reply {
  if (text === "/help") {
    return { kind: "system", lines: HELP };
  }
  if (text === "/clear") {
    return { kind: "clear" };
  }
  if (text.startsWith("/")) {
    return {
      kind: "system",
      lines: [`comando sconosciuto: ${text.split(/\s/)[0]}  (prova /help)`],
    };
  }
  return { kind: "job" };
}
