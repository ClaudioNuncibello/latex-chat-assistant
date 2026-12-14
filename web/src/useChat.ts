import { useCallback, useEffect, useRef, useState } from "react";
import { type ChatLine, GREETING, type LineKind, reply } from "./chat";

export const TYPE_DELAY_MS = 9;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function useChat(): {
  lines: readonly ChatLine[];
  busy: boolean;
  send: (text: string) => Promise<void>;
} {
  const [lines, setLines] = useState<readonly ChatLine[]>([]);
  const [busy, setBusy] = useState(true);
  const nextId = useRef(0);

  const append = useCallback((kind: LineKind, text: string): number => {
    const id = nextId.current++;
    setLines((prev) => [...prev, { id, kind, text }]);
    return id;
  }, []);

  const typeLine = useCallback(
    async (kind: LineKind, text: string): Promise<void> => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        append(kind, text);
        return;
      }
      const id = append(kind, "");
      let typed = "";
      for (const char of text) {
        typed += char;
        const current = typed;
        setLines((prev) =>
          prev.map((line) => (line.id === id ? { ...line, text: current } : line)),
        );
        if (char !== " ") {
          await wait(TYPE_DELAY_MS);
        }
      }
    },
    [append],
  );

  useEffect(() => {
    const greet = async () => {
      for (const line of GREETING) {
        await typeLine("sys", line);
      }
      setBusy(false);
    };
    window.addEventListener("asciiloader:done", greet, { once: true });
    return () => window.removeEventListener("asciiloader:done", greet);
  }, [typeLine]);

  async function send(text: string): Promise<void> {
    const answer = reply(text);
    if (answer.kind === "clear") {
      setLines([]);
      return;
    }
    append("user", text);
    setBusy(true);
    if (answer.kind === "system") {
      for (const line of answer.lines) {
        await typeLine("sys", line);
      }
    } else {
      await typeLine("bot", answer.text);
    }
    setBusy(false);
  }

  return { lines, busy, send };
}
