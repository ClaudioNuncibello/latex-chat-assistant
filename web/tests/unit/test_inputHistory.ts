import { cleanup } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  EMPTY_HISTORY,
  type InputHistory,
  next,
  previous,
  record,
  shown,
} from "../../src/inputHistory";

afterEach(cleanup);

function recorded(...texts: string[]): InputHistory {
  return texts.reduce(record, EMPTY_HISTORY);
}

function up(history: InputHistory): InputHistory {
  const result = previous(history);
  if (result === null) {
    throw new Error("expected an earlier entry");
  }
  return result;
}

test("record appends the text and moves to the end", () => {
  expect(recorded("uno", "/help", "due")).toEqual({
    entries: ["uno", "/help", "due"],
    index: 3,
  });
});

test("previous walks back to the first entry, then returns null", () => {
  let history = recorded("uno", "/help", "due");
  history = up(history);
  expect(shown(history)).toBe("due");
  history = up(history);
  expect(shown(history)).toBe("/help");
  history = up(history);
  expect(shown(history)).toBe("uno");
  expect(previous(history)).toBeNull();
});

test("next walks forward to the end, which shows an empty text", () => {
  let history = up(up(up(recorded("uno", "/help", "due"))));
  history = next(history);
  expect(shown(history)).toBe("/help");
  history = next(history);
  expect(shown(history)).toBe("due");
  history = next(history);
  expect(shown(history)).toBe("");
});

test("next at the end stays at the end", () => {
  const history = next(recorded("uno", "/help", "due"));
  expect(history.index).toBe(3);
  expect(shown(history)).toBe("");
});

test("the empty history has nothing to recall", () => {
  expect(previous(EMPTY_HISTORY)).toBeNull();
  expect(shown(next(EMPTY_HISTORY))).toBe("");
});

test("record from the middle moves to the end, after the new text", () => {
  const middle = up(up(recorded("uno", "/help", "due")));
  const history = record(middle, "tre");
  expect(shown(up(history))).toBe("tre");
});

test("functions leave the given history unchanged", () => {
  const history = recorded("uno");
  record(history, "due");
  up(history);
  next(history);
  expect(history).toEqual({ entries: ["uno"], index: 1 });
});
