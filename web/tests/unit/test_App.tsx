import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

test("renders a text box that accepts typing", () => {
  render(<App />);

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Scrivi un messaggio" });
  fireEvent.change(input, { target: { value: "x al quadrato" } });

  expect(input.value).toBe("x al quadrato");
});

test("does not reload the page when the form is submitted", () => {
  render(<App />);

  const form = screen.getByRole("textbox").closest("form") as HTMLFormElement;

  // fireEvent returns false when the default browser action was prevented
  expect(fireEvent.submit(form)).toBe(false);
});
