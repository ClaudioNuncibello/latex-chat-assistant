import "./App.css";
import { PromptBar } from "./PromptBar";

export function App() {
  return (
    <main className="app">
      {/* Decorative area: the mascot is a separate page in public/animations */}
      <div className="mascot" aria-hidden="true">
        <iframe src="/animations/mascot.html" title="Mascotte" tabIndex={-1} />
      </div>
      <section className="terminal" aria-label="Chat">
        <header className="terminal-bar">
          <span className="terminal-dots">● ● ●</span>latex-assistant
          <span className="terminal-subtitle"> — chat</span>
        </header>
        <div className="terminal-log" role="log" aria-live="polite" />
        <PromptBar />
      </section>
    </main>
  );
}
