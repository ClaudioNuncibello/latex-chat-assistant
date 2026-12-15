import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { PromptBar } from "../../src/PromptBar";

afterEach(cleanup);

function renderBar({ disabled = false, onSend = vi.fn() } = {}) {
  const inputRef = createRef<HTMLTextAreaElement>();
  const view = render(<PromptBar disabled={disabled} onSend={onSend} inputRef={inputRef} />);
  const input = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Scrivi un messaggio" });
  const form = input.closest("form") as HTMLFormElement;
  return { ...view, input, form, onSend, inputRef };
}

function sendText(input: HTMLTextAreaElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "invia" }));
}

function press(input: HTMLTextAreaElement, key: "ArrowUp" | "ArrowDown") {
  fireEvent.keyDown(input, { key });
  return input.value;
}

test("renders a text box that accepts typing", () => {
  const { input } = renderBar();

  fireEvent.change(input, { target: { value: "x al quadrato" } });

  expect(input.value).toBe("x al quadrato");
});

test("renders a text box one line high", () => {
  const { input } = renderBar();

  expect(input.tagName).toBe("TEXTAREA");
  expect(input.rows).toBe(1);
});

test("renders the status, model, preview and send buttons", () => {
  renderBar();

  for (const name of ["stato", "modello: locale", "anteprima", "invia"]) {
    expect(screen.getByRole("button", { name })).toBeDefined();
  }
});

test("only the send button submits the form", () => {
  renderBar();

  const types = screen
    .getAllByRole<HTMLButtonElement>("button")
    .map((button) => [button.textContent, button.type]);

  expect(types.filter(([, type]) => type === "submit")).toEqual([["invia", "submit"]]);
});

test("does not reload the page when the form is submitted", () => {
  const { form } = renderBar();

  // fireEvent returns false when the default browser action was prevented
  expect(fireEvent.submit(form)).toBe(false);
});

test("sends the text and empties the box when the send button is clicked", () => {
  const { input, onSend } = renderBar();

  fireEvent.change(input, { target: { value: "ciao" } });
  fireEvent.click(screen.getByRole("button", { name: "invia" }));

  expect(onSend).toHaveBeenCalledExactlyOnceWith("ciao");
  expect(input.value).toBe("");
});

test("trims the spaces around the text before sending it", () => {
  const { input, onSend } = renderBar();

  sendText(input, "  ciao  ");

  expect(onSend).toHaveBeenCalledExactlyOnceWith("ciao");
});

test("does not send an empty text or one made only of spaces", () => {
  const { input, onSend } = renderBar();

  sendText(input, "");
  sendText(input, "   ");

  expect(onSend).not.toHaveBeenCalled();
  expect(input.value).toBe("   ");
});

test("does not send on Enter and leaves the key to the browser", () => {
  const { input, onSend } = renderBar();
  fireEvent.change(input, { target: { value: "ciao" } });

  expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
  expect(onSend).not.toHaveBeenCalled();
});

test("keeps the line breaks inside the text and trims those around it", () => {
  const { input, onSend } = renderBar();

  sendText(input, "uno\ndue");
  sendText(input, "\n ciao \n");
  sendText(input, "\n  \n");

  expect(onSend.mock.calls).toEqual([["uno\ndue"], ["ciao"]]);
});

test("disables the text box and sends nothing while disabled", () => {
  const { input, onSend } = renderBar({ disabled: true });

  fireEvent.change(input, { target: { value: "ciao" } });
  fireEvent.click(screen.getByRole("button", { name: "invia" }));

  expect(input.disabled).toBe(true);
  expect(onSend).not.toHaveBeenCalled();
});

test("puts the cursor in the text box when it is enabled again", () => {
  const onSend = vi.fn();
  const { input, rerender, inputRef } = renderBar({ disabled: true, onSend });
  expect(document.activeElement).not.toBe(input);

  rerender(<PromptBar disabled={false} onSend={onSend} inputRef={inputRef} />);

  expect(document.activeElement).toBe(input);
});

test("puts the cursor back in the text box after sending with the send button", () => {
  const { input } = renderBar();
  const send = screen.getByRole("button", { name: "invia" });

  fireEvent.change(input, { target: { value: "ciao" } });
  send.focus();
  fireEvent.click(send);

  expect(document.activeElement).toBe(input);
});

test("recalls the sent texts with the up and down arrows", () => {
  const { input } = renderBar();
  for (const text of ["uno", "/help", "due"]) {
    sendText(input, text);
  }

  const up = [1, 2, 3, 4].map(() => press(input, "ArrowUp"));
  const down = [1, 2, 3].map(() => press(input, "ArrowDown"));

  expect(up).toEqual(["due", "/help", "uno", "uno"]);
  expect(down).toEqual(["/help", "due", ""]);
});

test("keeps the typed text on arrow up when nothing was sent", () => {
  const { input } = renderBar();

  fireEvent.change(input, { target: { value: "bozza" } });

  expect(press(input, "ArrowUp")).toBe("bozza");
});

test("keeps the typed text on arrow down when nothing was sent", () => {
  const { input } = renderBar();
  fireEvent.change(input, { target: { value: "bozza" } });

  expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(true);
  expect(input.value).toBe("bozza");
});

test("keeps the typed text on arrow down when nothing is recalled", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  fireEvent.change(input, { target: { value: "bozza" } });

  expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(true);
  expect(input.value).toBe("bozza");
});

test("replaces the typed text with the last sent one on arrow up", () => {
  const { input } = renderBar();
  sendText(input, "uno");

  fireEvent.change(input, { target: { value: "bozza" } });

  expect(press(input, "ArrowUp")).toBe("uno");
});

test("keeps a text of several lines on arrow up when the caret is not on the first line", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  fireEvent.change(input, { target: { value: "riga 1\nriga 2" } });
  input.setSelectionRange(8, 8);

  expect(fireEvent.keyDown(input, { key: "ArrowUp" })).toBe(true);
  expect(input.value).toBe("riga 1\nriga 2");
});

test("recalls the previous text on arrow up when the caret is on the first line", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  fireEvent.change(input, { target: { value: "riga 1\nriga 2" } });
  input.setSelectionRange(3, 3);

  expect(fireEvent.keyDown(input, { key: "ArrowUp" })).toBe(false);
  expect(input.value).toBe("uno");
});

test("walks a recalled text of several lines before moving to the next message", () => {
  const { input } = renderBar();
  sendText(input, "riga 1\nriga 2");
  press(input, "ArrowUp");

  input.setSelectionRange(2, 2);
  expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(true);
  expect(input.value).toBe("riga 1\nriga 2");

  input.setSelectionRange(9, 9);
  expect(fireEvent.keyDown(input, { key: "ArrowDown" })).toBe(false);
  expect(input.value).toBe("");
});

test("recalls nothing with the arrows during IME composition", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  press(input, "ArrowUp");

  expect(fireEvent.keyDown(input, { key: "ArrowDown", isComposing: true })).toBe(true);
  expect(input.value).toBe("uno");

  fireEvent.change(input, { target: { value: "bozza" } });
  expect(fireEvent.keyDown(input, { key: "ArrowUp", isComposing: true })).toBe(true);
  expect(input.value).toBe("bozza");
});

test("recalls the last sent text after sending a recalled one", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  sendText(input, "due");
  press(input, "ArrowUp");
  press(input, "ArrowUp");

  sendText(input, "tre");

  expect(press(input, "ArrowUp")).toBe("tre");
});

test("leaves other keys alone", () => {
  const { input } = renderBar();
  sendText(input, "uno");
  fireEvent.change(input, { target: { value: "bozza" } });

  expect(fireEvent.keyDown(input, { key: "ArrowLeft" })).toBe(true);
  expect(input.value).toBe("bozza");
});

test("the status, model and preview buttons neither send nor change the text box", () => {
  const { input, onSend } = renderBar();
  fireEvent.change(input, { target: { value: "ciao" } });

  for (const name of ["stato", "modello: locale", "anteprima"]) {
    fireEvent.click(screen.getByRole("button", { name }));
  }

  expect(onSend).not.toHaveBeenCalled();
  expect(input.value).toBe("ciao");
});

test("grows the text box to the height of its text", () => {
  const { input } = renderBar();
  Object.defineProperty(input, "scrollHeight", { configurable: true, value: 120 });

  fireEvent.change(input, { target: { value: "riga 1\nriga 2\nriga 3" } });

  expect(input.style.height).toBe("120px");
});
