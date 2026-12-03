import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "../../src/App";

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

test("renders an empty message log", () => {
  render(<App />);

  expect(screen.getByRole("log").childElementCount).toBe(0);
});

test("renders the prompt bar inside the chat", () => {
  render(<App />);

  const chat = screen.getByRole("region", { name: "Chat" });
  expect(chat.contains(screen.getByRole("textbox", { name: "Scrivi un messaggio" }))).toBe(true);
});
