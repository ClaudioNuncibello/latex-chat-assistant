import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "../../src/App";
import { DEMO_REPLY, GREETING, HELP } from "../../src/chat";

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

  test("answers a message sent with the send button", async () => {
    await renderGreeted();

    type("ciao");
    clickSend();

    expect(textBox().value).toBe("");
    expect(textBox().disabled).toBe(true);
    type("altro");
    clickSend();
    expect(screen.getByRole("log").childElementCount).toBe(GREETING.length + 2);

    await act(() => vi.runAllTimersAsync());

    expect(lineTexts().slice(-2)).toEqual([
      ["chat-line user", "ciao"],
      ["chat-line bot", DEMO_REPLY],
    ]);
    expect(textBox().disabled).toBe(false);
    expect(document.activeElement).toBe(textBox());
  });

  test("does not reload the page on submit", async () => {
    const { container } = await renderGreeted();

    const form = container.querySelector("form") as HTMLFormElement;
    expect(fireEvent.submit(form)).toBe(false);
  });

  test("keeps a line break inside a sent message", async () => {
    await renderGreeted();

    await send("uno\ndue");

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
    await renderGreeted();
    await send("ciao");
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

  test("makes no network request", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await renderGreeted();

    await send("ciao");
    await send("/help");
    await send("/clear");
    fireEvent.keyDown(textBox(), { key: "ArrowUp" });
    fireEvent.keyDown(textBox(), { key: "ArrowDown" });

    expect(fetch).not.toHaveBeenCalled();
  });
});
