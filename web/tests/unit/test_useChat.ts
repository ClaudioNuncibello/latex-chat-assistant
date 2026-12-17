import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { type ChatLine, DOCUMENT_READY, GREETING, HELP, JOB_FAILED } from "../../src/chat";
import { TYPE_DELAY_MS, useChat } from "../../src/useChat";
import { emit, stubPipeline } from "./fakePipeline";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function reduceMotion(on: boolean): void {
  vi.stubGlobal("matchMedia", () => ({ matches: on }));
}

function finishLoader(): void {
  act(() => {
    window.dispatchEvent(new CustomEvent("asciiloader:done"));
  });
}

function shown(lines: readonly ChatLine[]): [string, string][] {
  return lines.map((line) =>
    line.kind === "attachment" ? ["attachment", line.jobId] : [line.kind, line.text],
  );
}

const greetingLines = GREETING.map((text) => ["sys", text]);

test("starts with no lines and busy", () => {
  const { result } = renderHook(() => useChat());
  expect(result.current.lines).toEqual([]);
  expect(result.current.busy).toBe(true);
});

test("types the greeting letter by letter when the loader is done", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  finishLoader();
  expect(shown(result.current.lines)).toEqual([["sys", "l"]]);
  expect(result.current.busy).toBe(true);

  await act(() => vi.advanceTimersByTimeAsync(TYPE_DELAY_MS));
  expect(shown(result.current.lines)).toEqual([["sys", "la"]]);

  await act(() => vi.runAllTimersAsync());
  expect(shown(result.current.lines)).toEqual(greetingLines);
  expect(result.current.busy).toBe(false);
});

test("a second loader event adds no lines", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  finishLoader();
  await act(() => vi.runAllTimersAsync());
  finishLoader();
  await act(() => vi.runAllTimersAsync());

  expect(shown(result.current.lines)).toEqual(greetingLines);
});

test("greets once under StrictMode", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat(), { wrapper: StrictMode });

  finishLoader();
  await act(() => vi.runAllTimersAsync());

  expect(shown(result.current.lines)).toEqual(greetingLines);
});

test("with reduced motion the greeting appears whole", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  const { result } = renderHook(() => useChat());

  await act(async () => {
    window.dispatchEvent(new CustomEvent("asciiloader:done"));
  });

  expect(shown(result.current.lines)).toEqual(greetingLines);
  expect(result.current.busy).toBe(false);
});

async function sendText(send: (text: string) => Promise<void>, text: string): Promise<void> {
  act(() => {
    void send(text);
  });
  await act(() => vi.runAllTimersAsync());
}

async function endJob(outcome: "succeeded" | "error"): Promise<void> {
  await act(async () => emit(outcome));
}

test("a text waits for the job with only the user line", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const fakeFetch = stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "ciao");

  expect(fakeFetch.mock.calls[0]?.[1]?.body).toBe('{"text":"ciao","backend":"local"}');
  expect(shown(result.current.lines)).toEqual([["user", "ciao"]]);
  expect(result.current.busy).toBe(true);
});

test("types the bot line, then adds the attachment", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "ciao");
  await endJob("succeeded");
  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", "e"],
  ]);
  expect(result.current.busy).toBe(true);

  await act(() => vi.runAllTimersAsync());
  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", DOCUMENT_READY],
    ["attachment", "job-1"],
  ]);
  expect(result.current.busy).toBe(false);
});

test("with reduced motion the bot line and the attachment appear at once", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "ciao");
  await endJob("succeeded");

  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", DOCUMENT_READY],
    ["attachment", "job-1"],
  ]);
  expect(result.current.busy).toBe(false);
});

const failures = [
  { name: "a failed stream", status: 202 },
  { name: "a 502 answer", status: 502 },
];

async function sendFailing(send: (text: string) => Promise<void>, status: number): Promise<void> {
  const fakeFetch = stubPipeline();
  if (status !== 202) {
    fakeFetch.mockResolvedValue(new Response(null, { status }));
  }
  await sendText(send, "ciao");
  if (status === 202) {
    await endJob("error");
  }
}

test.each(failures)("$name types one system line and no attachment", async ({ status }) => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  await sendFailing(result.current.send, status);
  await act(() => vi.runAllTimersAsync());

  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["sys", JOB_FAILED],
  ]);
  expect(result.current.busy).toBe(false);
});

test("types the failure line letter by letter", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "ciao");
  await endJob("error");

  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["sys", "n"],
  ]);
  expect(result.current.busy).toBe(true);
});

test.each(failures)("with reduced motion $name shows the line whole", async ({ status }) => {
  vi.useFakeTimers();
  reduceMotion(true);
  const { result } = renderHook(() => useChat());

  await sendFailing(result.current.send, status);

  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["sys", JOB_FAILED],
  ]);
  expect(result.current.busy).toBe(false);
});

test("a new message succeeds after a failed one", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "uno");
  await endJob("error");
  await sendText(result.current.send, "due");
  await endJob("succeeded");

  expect(shown(result.current.lines).slice(-3)).toEqual([
    ["user", "due"],
    ["bot", DOCUMENT_READY],
    ["attachment", "job-2"],
  ]);
});

test("/clear removes an attachment too", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  stubPipeline();
  const { result } = renderHook(() => useChat());

  await sendText(result.current.send, "ciao");
  await endJob("succeeded");
  await sendText(result.current.send, "/clear");

  expect(result.current.lines).toEqual([]);
});

test("/help types the help lines while busy, with no bot line", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  act(() => {
    void result.current.send("/help");
  });
  expect(shown(result.current.lines)).toEqual([
    ["user", "/help"],
    ["sys", "s"],
  ]);
  expect(result.current.busy).toBe(true);

  await act(() => vi.runAllTimersAsync());
  expect(shown(result.current.lines)).toEqual([
    ["user", "/help"],
    ...HELP.map((text) => ["sys", text]),
  ]);
  expect(result.current.busy).toBe(false);
});

test("an unknown command types its error line while busy, with no bot line", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  act(() => {
    void result.current.send("/ciao a tutti");
  });
  expect(shown(result.current.lines)).toEqual([
    ["user", "/ciao a tutti"],
    ["sys", "c"],
  ]);
  expect(result.current.busy).toBe(true);

  await act(() => vi.runAllTimersAsync());
  expect(shown(result.current.lines)).toEqual([
    ["user", "/ciao a tutti"],
    ["sys", "comando sconosciuto: /ciao  (prova /help)"],
  ]);
  expect(result.current.busy).toBe(false);
});

test("with reduced motion the help lines appear whole", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  const { result } = renderHook(() => useChat());

  await act(() => result.current.send("/help"));

  expect(shown(result.current.lines)).toEqual([
    ["user", "/help"],
    ...HELP.map((text) => ["sys", text]),
  ]);
  expect(result.current.busy).toBe(false);
});

test("/clear empties the log without its own line", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  act(() => {
    void result.current.send("/help");
  });
  await act(() => vi.runAllTimersAsync());
  act(() => {
    void result.current.send("/clear");
  });

  expect(result.current.lines).toEqual([]);
});
