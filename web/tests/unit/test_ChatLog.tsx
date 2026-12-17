import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ChatLog } from "../../src/ChatLog";
import type { ChatLine } from "../../src/chat";

afterEach(cleanup);

const lines: ChatLine[] = [
  { id: 1, kind: "sys", text: "latex-assistant v0.1" },
  { id: 2, kind: "user", text: "ciao" },
  { id: 3, kind: "bot", text: "per ora è solo una demo" },
];

function withHeight(log: HTMLElement, height: number): void {
  Object.defineProperty(log, "scrollHeight", { configurable: true, value: height });
}

test("renders one line per entry with its kind as class and its exact text", () => {
  render(<ChatLog lines={lines} busy={false} />);

  const rendered = Array.from(screen.getByRole("log").children).map((line) => [
    line.className,
    line.textContent,
  ]);

  expect(rendered).toEqual([
    ["chat-line sys", "latex-assistant v0.1"],
    ["chat-line user", "ciao"],
    ["chat-line bot", "per ora è solo una demo"],
  ]);
});

test("keeps leading and inner spaces of a line", () => {
  render(<ChatLog lines={[{ id: 1, kind: "sys", text: "  /help    mostra questo aiuto" }]} busy />);

  expect(screen.getByRole("log").firstElementChild?.textContent).toBe(
    "  /help    mostra questo aiuto",
  );
});

test("scrolls to the bottom when a line is added", () => {
  const { rerender } = render(<ChatLog lines={lines.slice(0, 2)} busy={false} />);
  const log = screen.getByRole("log");
  withHeight(log, 300);

  rerender(<ChatLog lines={lines} busy={false} />);

  expect(log.scrollTop).toBe(300);
});

test("scrolls to the bottom when the last line grows", () => {
  const typing: ChatLine[] = [...lines.slice(0, 2), { id: 3, kind: "bot", text: "p" }];
  const { rerender } = render(<ChatLog lines={typing} busy />);
  const log = screen.getByRole("log");
  withHeight(log, 300);

  rerender(<ChatLog lines={[...lines.slice(0, 2), { id: 3, kind: "bot", text: "pe" }]} busy />);

  expect(log.scrollTop).toBe(300);
});

test("marks the log busy only while the chat is busy", () => {
  const { rerender } = render(<ChatLog lines={lines} busy />);
  expect(screen.getByRole("log").getAttribute("aria-busy")).toBe("true");

  rerender(<ChatLog lines={lines} busy={false} />);
  expect(screen.getByRole("log").getAttribute("aria-busy")).toBe("false");
});

function attachmentLinks(log: HTMLElement): string[][] {
  return Array.from(log.querySelectorAll(".attachment")).map((attachment) =>
    within(attachment as HTMLElement)
      .queryAllByRole("link")
      .map((link) => link.getAttribute("href") ?? ""),
  );
}

test("only the last attachment has its actions", () => {
  render(
    <ChatLog
      lines={[
        { id: 1, kind: "attachment", jobId: "first" },
        { id: 2, kind: "attachment", jobId: "second" },
      ]}
      busy={false}
    />,
  );

  expect(attachmentLinks(screen.getByRole("log"))).toEqual([
    [],
    ["/api/jobs/second/pdf", "/api/jobs/second/pdf", "/api/jobs/second/tex"],
  ]);
});

test("text lines after the last attachment leave its actions", () => {
  render(
    <ChatLog
      lines={[
        { id: 1, kind: "attachment", jobId: "first" },
        { id: 2, kind: "user", text: "ciao" },
        { id: 3, kind: "sys", text: "non sono riuscito a creare il documento: riprova." },
      ]}
      busy={false}
    />,
  );

  expect(attachmentLinks(screen.getByRole("log"))).toEqual([
    ["/api/jobs/first/pdf", "/api/jobs/first/pdf", "/api/jobs/first/tex"],
  ]);
});

test("scrolls to the bottom when an attachment is added", () => {
  const { rerender } = render(<ChatLog lines={lines} busy={false} />);
  const log = screen.getByRole("log");
  withHeight(log, 300);

  rerender(
    <ChatLog lines={[...lines, { id: 4, kind: "attachment", jobId: "abc" }]} busy={false} />,
  );

  expect(log.scrollTop).toBe(300);
});
