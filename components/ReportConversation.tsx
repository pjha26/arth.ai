"use client";

import type { UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./report.module.css";

const followUp = "What evidence supports the top recommendation?";
const prompts = ["What should I prioritize first?", followUp, "Which questions still need research?"];
const staffPrompts = ["Summarize the report's findings", "Which sources does the report cite?", ...prompts];

type StaffControls = {
  model: string;
  selectModel: (model: string) => void;
  close?: () => void;
  context: string[];
};

export function ReportConversation({ company, messages, busy, failed, send, staff }: {
  company: string;
  messages: UIMessage[];
  busy: boolean;
  failed: boolean;
  send: (text: string) => void;
  staff?: StaffControls;
}) {
  const [question, setQuestion] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages, busy]);

  function submit() {
    if (busy || !question.trim()) return;
    send(question.trim());
    setQuestion("");
    input.current?.focus();
  }

  function suggest(text: string) {
    if (staff) send(text);
    else {
      setQuestion(text);
      input.current?.focus();
    }
  }

  return (
    <aside className={styles.chat} id="report-chat" tabIndex={-1} aria-labelledby="report-chat-title">
      <header>
        <h2 id="report-chat-title">Report chat</h2>
        {staff?.close && <button type="button" className="ui-text-link" onClick={staff.close}>Close chat</button>}
      </header>
      <div className={styles.thread} ref={thread} role="log" aria-label="Report conversation" tabIndex={0}>
        {!messages.length ? (
          <>
            <p className={styles.note}>Ask about the evidence and next steps for {company}.</p>
            <div className={styles.questions} aria-label="Suggested questions" role="group">
              {(staff ? staffPrompts : prompts).map(prompt => (
                <button key={prompt} type="button" disabled={busy} onClick={() => suggest(prompt)}>{prompt}</button>
              ))}
              {staff && (
                <details>
                  <summary>Company details</summary>
                  {staff.context.map(label => (
                    <button type="button" key={label} disabled={busy}
                      onClick={() => send(`Tell me more about: ${label}`)}>{label}</button>
                  ))}
                </details>
              )}
            </div>
          </>
        ) : messages.map(message => {
          const text = message.parts.filter(part => part.type === "text").map(part => part.text).join("");
          const user = message.role === "user";
          return (
            <article key={message.id} data-role={message.role}>
              <h3>{user ? "You" : "ArthAI"}</h3>
              {user ? <p>{text}</p> : <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>}
            </article>
          );
        })}
        {staff && !busy && messages.at(-1)?.role === "assistant" && (
          <button className="ui-text-link" onClick={() => send(followUp)}>{followUp}</button>
        )}
      </div>
      {busy && <p role="status" className={styles.note}>Checking the report…</p>}
      {failed && <p role="alert" className="ui-error">The response could not be completed. Try sending your question again.</p>}
      <form aria-busy={busy} onSubmit={event => { event.preventDefault(); submit(); }}>
        <label htmlFor="report-question">Your question</label>
        <textarea id="report-question" className="ui-input" rows={3} ref={input}
          placeholder="Ask about a finding or source" value={question} maxLength={staff ? 500 : undefined}
          onChange={event => setQuestion(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }} />
        <div className={styles.actions}>
          {staff && <select aria-label="Chat provider" value={staff.model} onChange={event => staff.selectModel(event.target.value)}>
            <option value="google">Gemini</option>
            <option value="groq">Groq</option>
          </select>}
          {staff && question.length > 400 && <span className={styles.note}>{question.length}/500</span>}
          <button className="ui-button" type="submit" disabled={busy || !question.trim()}>{busy ? "Sending…" : "Send"}</button>
        </div>
      </form>
    </aside>
  );
}
