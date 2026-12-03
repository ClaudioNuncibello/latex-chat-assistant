import { useId } from "react";
import "./PromptBar.css";

// The buttons are static for now: only their look is in place
export function PromptBar() {
  const inputId = useId();

  return (
    // Sending messages comes later: for now only stop the browser from reloading the page
    <form className="prompt-bar" onSubmit={(event) => event.preventDefault()}>
      <div className="prompt-line">
        <label htmlFor={inputId}>❯</label>
        <input
          id={inputId}
          type="text"
          aria-label="Scrivi un messaggio"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="prompt-actions">
        <button type="button">
          <span aria-hidden="true">● </span>stato
        </button>
        <button type="button">modello: locale</button>
        <div className="prompt-actions-end">
          <button type="button">anteprima</button>
          <button type="submit" className="prompt-send">
            invia<span aria-hidden="true"> ↵</span>
          </button>
        </div>
      </div>
    </form>
  );
}
