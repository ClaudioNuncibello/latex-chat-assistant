import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useState,
} from "react";
import { EMPTY_HISTORY, next, previous, record, shown } from "./inputHistory";
import "./PromptBar.css";

export function PromptBar({
  disabled,
  onSend,
  inputRef,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [history, setHistory] = useState(EMPTY_HISTORY);

  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled, inputRef]);

  useLayoutEffect(() => {
    const box = inputRef.current;
    if (box) {
      box.style.height = "auto";
      box.style.height = `${box.scrollHeight}px`;
    }
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) {
      return;
    }
    const text = value.trim();
    if (text === "") {
      return;
    }
    setHistory(record(history, text));
    setValue("");
    onSend(text);
    inputRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "ArrowUp") {
      const recalled = previous(history);
      if (recalled === null) {
        return;
      }
      event.preventDefault();
      setHistory(recalled);
      setValue(shown(recalled));
    } else if (event.key === "ArrowDown") {
      const recalled = next(history);
      event.preventDefault();
      setHistory(recalled);
      setValue(shown(recalled));
    }
  }

  return (
    <form className="prompt-bar" onSubmit={handleSubmit}>
      <div className="prompt-line">
        <label htmlFor={inputId}>❯</label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={1}
          aria-label="Scrivi un messaggio"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          value={value}
          disabled={disabled}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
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
            invia
          </button>
        </div>
      </div>
    </form>
  );
}
