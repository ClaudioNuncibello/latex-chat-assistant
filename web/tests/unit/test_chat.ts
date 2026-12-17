import { cleanup } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { DOCUMENT_READY, GREETING, JOB_FAILED, reply } from "../../src/chat";

afterEach(cleanup);

test("greeting has the three exact lines", () => {
  expect(GREETING).toEqual([
    "latex-assistant v0.1",
    "scrivi le tue espressioni in modo semplice, io le trasformo in LaTeX.",
    'prova: "integrale da 0 a infinito di x al quadrato dx"   (/help per i comandi)',
  ]);
});

test("/help replies with the four exact help lines", () => {
  expect(reply("/help")).toEqual({
    kind: "system",
    lines: [
      "scrivi una formula a parole e te la trasformo in LaTeX.",
      "  /help    mostra questo aiuto",
      "  /clear   pulisce lo schermo",
      "frecce su/giù: messaggi precedenti",
    ],
  });
});

test("/clear replies with clear", () => {
  expect(reply("/clear")).toEqual({ kind: "clear" });
});

test("an unknown command names only its first word", () => {
  expect(reply("/ciao a tutti")).toEqual({
    kind: "system",
    lines: ["comando sconosciuto: /ciao  (prova /help)"],
  });
});

test("an unknown command word also ends at a line break", () => {
  expect(reply("/ciao\nx")).toEqual({
    kind: "system",
    lines: ["comando sconosciuto: /ciao  (prova /help)"],
  });
});

test("commands match exactly, case included", () => {
  expect(reply("/HELP")).toEqual({
    kind: "system",
    lines: ["comando sconosciuto: /HELP  (prova /help)"],
  });
  expect(reply("/help per favore")).toEqual({
    kind: "system",
    lines: ["comando sconosciuto: /help  (prova /help)"],
  });
});

test("any other text asks for a job", () => {
  expect(reply("ciao")).toEqual({ kind: "job" });
  expect(reply("x al quadrato")).toEqual({ kind: "job" });
});

test("the lines that close a job have the exact texts", () => {
  expect(DOCUMENT_READY).toBe("ecco il tuo documento:");
  expect(JOB_FAILED).toBe("non sono riuscito a creare il documento: riprova.");
});
