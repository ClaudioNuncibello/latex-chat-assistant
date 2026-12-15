import { type MouseEvent, useRef } from "react";
import "./App.css";
import { ChatLog } from "./ChatLog";
import { PromptBar } from "./PromptBar";
import { useChat } from "./useChat";

export function App() {
  const { lines, busy, send } = useChat();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function focusTextBox(event: MouseEvent<HTMLElement>) {
    if (busy) {
      return;
    }
    if (event.target instanceof Element && event.target.closest("button")) {
      return;
    }
    if (window.getSelection()?.toString()) {
      return;
    }
    inputRef.current?.focus();
  }

  return (
    <main className="app">
      {/* Decorative area: the mascot is a separate page in public/animations */}
      <div className="mascot" aria-hidden="true">
        <iframe src="/animations/mascot.html" title="Mascotte" tabIndex={-1} />
      </div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: mouse-only shortcut, keyboard users reach the text box with Tab */}
      <section className="terminal" aria-label="Chat" onClick={focusTextBox}>
        <header className="terminal-bar">
          <span className="terminal-dots">● ● ●</span>latex-assistant
          <span className="terminal-subtitle"> — chat</span>
        </header>
        <ChatLog lines={lines} busy={busy} />
        <PromptBar disabled={busy} onSend={send} inputRef={inputRef} />
      </section>
    </main>
  );
}
