import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "../../src/App";
import { DOCUMENT_READY, GREETING, HELP, JOB_FAILED } from "../../src/chat";
import { emit, stubPipeline } from "./fakePipeline";

afterEach(cleanup);

test("renders the chat area with its title bar", () => {
  render(<App />);

  const chat = screen.getByRole("region", { name: "Chat" });
  expect(chat.querySelector("header")?.textContent).toContain("latex-assistant — chat");
});

test("renders the mascot area before the chat, hidden from screen readers", () => {
  const { container } = render(<App />);

  const mascot = container.querySelector("main > :first-child");
  expect(mascot?.className).toBe("mascot");
  expect(mascot?.getAttribute("aria-hidden")).toBe("true");
});

test("shows the mascot page in a frame that cannot be reached with the keyboard", () => {
  const { container } = render(<App />);

  const frame = container.querySelector(".mascot iframe");
  expect(frame?.getAttribute("src")).toBe("/animations/mascot.html");
  expect(frame?.getAttribute("title")).toBe("Mascotte");
  expect(frame?.getAttribute("tabindex")).toBe("-1");
});

test("renders an empty message log", () => {
  render(<App />);

  expect(screen.getByRole("log").childElementCount).toBe(0);
});

test("renders the prompt bar inside the chat", () => {
  render(<App />);

  const chat = screen.getByRole("region", { name: "Chat" });
  expect(chat.contains(screen.getByRole("textbox", { name: "Scrivi un messaggio" }))).toBe(true);
});

test("disables the text box until the greeting is written", () => {
  render(<App />);

  const input = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Scrivi un messaggio" });
  expect(input.disabled).toBe(true);
});

describe("full chat paths", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function textBox() {
    return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Scrivi un messaggio" });
  }

  function lineTexts() {
    return Array.from(screen.getByRole("log").children).map((line) => [
      line.className,
      line.textContent,
    ]);
  }

  async function renderGreeted() {
    const view = render(<App />);
    act(() => {
      window.dispatchEvent(new CustomEvent("asciiloader:done"));
    });
    await act(() => vi.runAllTimersAsync());
    return view;
  }

  function type(text: string) {
    fireEvent.change(textBox(), { target: { value: text } });
  }

  function clickSend() {
    fireEvent.click(screen.getByRole("button", { name: "invia" }));
  }

  async function send(text: string) {
    type(text);
    clickSend();
    await act(() => vi.runAllTimersAsync());
  }

  test("writes the greeting when the loader ends, then focuses the text box", async () => {
    await renderGreeted();

    expect(lineTexts()).toEqual(GREETING.map((line) => ["chat-line sys", line]));
    expect(textBox().disabled).toBe(false);
    expect(document.activeElement).toBe(textBox());
  });

  async function endJob(outcome: "succeeded" | "error") {
    act(() => emit(outcome));
    await act(() => vi.runAllTimersAsync());
  }

  async function sendJob(text: string, outcome: "succeeded" | "error" = "succeeded") {
    await send(text);
    await endJob(outcome);
  }

  function attachmentLinks() {
    return Array.from(screen.getByRole("log").querySelectorAll(".attachment")).map(
      (attachment) => attachment.querySelectorAll("a").length,
    );
  }

  test("answers a message sent with the send button", async () => {
    const fakeFetch = stubPipeline();
    await renderGreeted();

    type("ciao");
    clickSend();

    expect(textBox().value).toBe("");
    expect(textBox().disabled).toBe(true);
    type("altro");
    clickSend();
    await act(() => vi.runAllTimersAsync());
    expect(screen.getByRole("log").childElementCount).toBe(GREETING.length + 1);
    expect(fakeFetch).toHaveBeenCalledTimes(1);

    await endJob("succeeded");

    expect(lineTexts().slice(GREETING.length)).toEqual([
      ["chat-line user", "ciao"],
      ["chat-line bot", DOCUMENT_READY],
      ["attachment", "documento.pdfapriscarica PDFscarica .tex"],
    ]);
    expect(textBox().disabled).toBe(false);
    expect(document.activeElement).toBe(textBox());
  });

  test("leaves the actions only on the newest document", async () => {
    stubPipeline();
    await renderGreeted();

    await sendJob("uno");
    await sendJob("due");

    expect(attachmentLinks()).toEqual([0, 3]);
  });

  test("keeps the actions of the last document when the next message fails", async () => {
    stubPipeline();
    await renderGreeted();

    await sendJob("uno");
    await sendJob("due", "error");

    expect(attachmentLinks()).toEqual([3]);
    expect(lineTexts().at(-1)).toEqual(["chat-line sys", JOB_FAILED]);
  });

  test("leaves the focus on an attachment link when it is clicked", async () => {
    stubPipeline();
    await renderGreeted();
    await sendJob("ciao");
    const open = screen.getByRole("link", { name: "apri" });
    // jsdom cannot follow links
    open.addEventListener("click", (event) => event.preventDefault());
    open.focus();

    fireEvent.click(open);

    expect(document.activeElement).toBe(open);
  });

  test.each(["stato", "modello: locale", "anteprima"])(
    "%s changes neither the log nor the text box",
    async (name) => {
      await renderGreeted();
      type("bozza");
      const before = lineTexts();

      fireEvent.click(screen.getByRole("button", { name }));
      await act(() => vi.runAllTimersAsync());

      expect(lineTexts()).toEqual(before);
      expect(textBox().value).toBe("bozza");
      expect(textBox().disabled).toBe(false);
    },
  );

  test("does not reload the page on submit", async () => {
    const { container } = await renderGreeted();

    const form = container.querySelector("form") as HTMLFormElement;
    expect(fireEvent.submit(form)).toBe(false);
  });

  test("keeps a line break inside a sent message", async () => {
    stubPipeline();
    await renderGreeted();

    await sendJob("uno\ndue");

    expect(lineTexts()[GREETING.length]).toEqual(["chat-line user", "uno\ndue"]);
  });

  test("shows the help lines for /help", async () => {
    await renderGreeted();

    await send("/help");

    expect(lineTexts().slice(GREETING.length)).toEqual([
      ["chat-line user", "/help"],
      ...HELP.map((line) => ["chat-line sys", line]),
    ]);
  });

  test("shows an error line for an unknown command", async () => {
    await renderGreeted();

    await send("/ciao a tutti");

    expect(lineTexts().slice(GREETING.length)).toEqual([
      ["chat-line user", "/ciao a tutti"],
      ["chat-line sys", "comando sconosciuto: /ciao  (prova /help)"],
    ]);
  });

  test("empties the log on /clear and keeps the sent messages for the arrow keys", async () => {
    stubPipeline();
    await renderGreeted();
    await sendJob("ciao");
    await send("/help");

    await send("/clear");

    expect(screen.getByRole("log").childElementCount).toBe(0);
    fireEvent.keyDown(textBox(), { key: "ArrowUp" });
    expect(textBox().value).toBe("/clear");
    fireEvent.keyDown(textBox(), { key: "ArrowUp" });
    expect(textBox().value).toBe("/help");
    fireEvent.keyDown(textBox(), { key: "ArrowUp" });
    expect(textBox().value).toBe("ciao");
  });

  test("focuses the text box on a click on an empty spot of the log", async () => {
    await renderGreeted();
    textBox().blur();

    fireEvent.click(screen.getByRole("log"));

    expect(document.activeElement).toBe(textBox());
  });

  test("leaves the focus alone when a click ends a text selection", async () => {
    await renderGreeted();
    textBox().blur();
    vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "abc" } as Selection);

    fireEvent.click(screen.getByRole("log"));

    expect(document.activeElement).not.toBe(textBox());
  });

  test("does not focus the text box on a click while it is disabled", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("log"));

    expect(document.activeElement).not.toBe(textBox());
  });

  test("leaves the focus on a button when it is clicked", async () => {
    await renderGreeted();
    const status = screen.getByRole("button", { name: "stato" });
    status.focus();

    fireEvent.click(status);

    expect(document.activeElement).toBe(status);
  });

  test("makes no network request for the greeting, the commands and the arrows", async () => {
    const fetch = vi.fn();
    const eventSource = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("EventSource", eventSource);
    await renderGreeted();

    await send("/help");
    await send("/ciao");
    await send("/clear");
    fireEvent.keyDown(textBox(), { key: "ArrowUp" });
    fireEvent.keyDown(textBox(), { key: "ArrowDown" });

    expect(fetch).not.toHaveBeenCalled();
    expect(eventSource).not.toHaveBeenCalled();
  });
});
