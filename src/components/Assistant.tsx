import { useState } from "react";
import { ChatCircle, PaperPlaneTilt } from "@phosphor-icons/react";
import { useStudio } from "../context";
import { askAssistant, assistantExamples } from "../lib/assistant";

interface Message {
  role: "user" | "assistant";
  text: string;
}

export function Assistant() {
  const { studio, bookings } = useStudio();
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: `Привет! Спросите про услуги, цены или свободное время «${studio.name}».` },
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setMessages((current) => [...current, { role: "user", text }]);
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const { answer, source } = await askAssistant(studio, bookings, text);
      setMessages((current) => [
        ...current,
        { role: "assistant", text: source === "local" ? `${answer}\n\n(демо-ответ по данным студии)` : answer },
      ]);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Не удалось получить ответ";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="assistant panel" aria-labelledby="assistant-title">
      <div className="section-head">
        <span className="eyebrow">Помощник</span>
        <h2 id="assistant-title">Спросите обычными словами</h2>
      </div>
      <div className="assistant-chat" role="log" aria-live="polite">
        {messages.map((message, index) => (
          <div key={`${index}-${message.role}`} className={`bubble ${message.role}`}>
            {message.text}
          </div>
        ))}
      </div>
      <div className="assistant-examples">
        {assistantExamples.map((example) => (
          <button key={example} type="button" className="chip" onClick={() => void send(example)} disabled={busy}>
            {example}
          </button>
        ))}
      </div>
      <form
        className="assistant-form"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <label className="sr-only" htmlFor="assistant-input">Вопрос помощнику</label>
        <input
          id="assistant-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Напишите вопрос…"
        />
        <button type="submit" disabled={busy} aria-label="Отправить вопрос">
          {busy ? <ChatCircle size={20} /> : <PaperPlaneTilt size={20} />}
        </button>
      </form>
      {error && <p className="error-text">{error}</p>}
    </section>
  );
}
