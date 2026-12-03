import "./App.css";

export function App() {
  return (
    <main className="app">
      {/* Decorative area: the mascot will be drawn here */}
      <div className="mascot" aria-hidden="true" />
      <section className="terminal" aria-label="Chat">
        <header className="terminal-bar">
          <span className="terminal-dots">● ● ●</span>latex-assistant
          <span className="terminal-subtitle"> — chat</span>
        </header>
      </section>
    </main>
  );
}
