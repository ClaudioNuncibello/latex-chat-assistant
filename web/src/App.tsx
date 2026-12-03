import { useId } from "react";
import "./App.css";

export function App() {
  const inputId = useId();

  return (
    <main className="app">
      {/* Decorative area: the mascot will be drawn here */}
      <div className="mascot" aria-hidden="true" />
      <section className="terminal" aria-label="Chat">
        <header className="terminal-bar">
          <span className="terminal-dots">● ● ●</span>latex-assistant
          <span className="terminal-subtitle"> — chat</span>
        </header>
        <div className="terminal-log" role="log" aria-live="polite" />
        {/* Sending messages comes later: for now only stop the browser from reloading the page */}
        <form className="terminal-prompt" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={inputId}>❯</label>
          <input
            id={inputId}
            type="text"
            aria-label="Scrivi un messaggio"
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
          />
        </form>
      </section>
    </main>
  );
}
