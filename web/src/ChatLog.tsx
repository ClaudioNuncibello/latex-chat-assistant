import { useLayoutEffect, useRef } from "react";
import { Attachment } from "./Attachment";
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

  const lastAttachment = lines.findLast((line) => line.kind === "attachment");

  return (
    <div ref={logRef} className="terminal-log" role="log" aria-live="polite" aria-busy={busy}>
      {lines.map((line) =>
        line.kind === "attachment" ? (
          <Attachment key={line.id} jobId={line.jobId} active={line === lastAttachment} />
        ) : (
          <div key={line.id} className={`chat-line ${line.kind}`}>
            {line.text}
          </div>
        ),
      )}
    </div>
  );
}
