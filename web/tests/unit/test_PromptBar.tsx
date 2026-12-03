import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { PromptBar } from "../../src/PromptBar";

afterEach(cleanup);

test("renders a text box that accepts typing", () => {
  render(<PromptBar />);

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Scrivi un messaggio" });
  fireEvent.change(input, { target: { value: "x al quadrato" } });

  expect(input.value).toBe("x al quadrato");
});

test("renders the status, model, preview and send buttons", () => {
  render(<PromptBar />);

  for (const name of ["stato", "modello: locale", "anteprima", "invia"]) {
    expect(screen.getByRole("button", { name })).toBeDefined();
  }
});

test("only the send button submits the form", () => {
  render(<PromptBar />);

  const types = screen
    .getAllByRole<HTMLButtonElement>("button")
    .map((button) => [button.textContent, button.type]);

  expect(types.filter(([, type]) => type === "submit")).toEqual([["invia ↵", "submit"]]);
});

test("does not reload the page when the form is submitted", () => {
  render(<PromptBar />);

  const form = screen.getByRole("textbox").closest("form") as HTMLFormElement;

  // fireEvent returns false when the default browser action was prevented
  expect(fireEvent.submit(form)).toBe(false);
});
