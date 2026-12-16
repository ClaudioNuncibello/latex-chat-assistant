import { useLayoutEffect, useRef } from "react";
import type { ChatLine } from "./chat";
import "./ChatLog.css";

export function ChatLog({ lines, busy }: { lines: readonly ChatLine[]; busy: boolean }) {
  const logRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) {
      log.scrollTop = log.scrollHeight;
    }
  });

  return (
    <div ref={logRef} className="terminal-log" role="log" aria-live="polite" aria-busy={busy}>
      {lines.map((line) => (
        <div key={line.id} className={`chat-line ${line.kind}`}>
          {line.text}
        </div>
      ))}
    </div>
  );
}
