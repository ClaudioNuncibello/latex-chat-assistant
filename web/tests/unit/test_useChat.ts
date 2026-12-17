import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { type ChatLine, DEMO_REPLY, GREETING, HELP } from "../../src/chat";
import { TYPE_DELAY_MS, useChat } from "../../src/useChat";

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

test("with reduced motion the bot line appears whole", async () => {
  vi.useFakeTimers();
  reduceMotion(true);
  const { result } = renderHook(() => useChat());

  await act(() => result.current.send("ciao"));

  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", DEMO_REPLY],
  ]);
  expect(result.current.busy).toBe(false);
});

test("a text gets the demo reply, typed while busy", async () => {
  vi.useFakeTimers();
  reduceMotion(false);
  const { result } = renderHook(() => useChat());

  act(() => {
    void result.current.send("ciao");
  });
  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", "p"],
  ]);
  expect(result.current.busy).toBe(true);

  await act(() => vi.runAllTimersAsync());
  expect(shown(result.current.lines)).toEqual([
    ["user", "ciao"],
    ["bot", DEMO_REPLY],
  ]);
  expect(result.current.busy).toBe(false);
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
