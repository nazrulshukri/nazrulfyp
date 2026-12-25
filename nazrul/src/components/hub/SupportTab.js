import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, BedDouble, CreditCard, Headset, HelpCircle, Loader2, Plane, Plus, Send, TrainFront, UserRound } from "lucide-react";
import { STATUS, TOPICS, supportApi, when } from "../../lib/support";
import "./Support.css";

const ICONS = { flight: Plane, train: TrainFront, hotel: BedDouble, payment: CreditCard, account: UserRound, other: HelpCircle };

/** The messages in one conversation. `mine` is whose side sits on the right. */
export function Thread({ messages, mine, themName }) {
  const end = useRef(null);
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [messages]);
  return (
    <ul className="cs-thread" ref={end}>
      {messages.map((m) => (
        <li key={m.id} className={m.from === mine ? "is-mine" : ""}>
          <p>{m.text}</p>
          <small>
            {m.from === mine ? (m.by ? m.by : "You") : themName} · {when(m.at)}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** Message box shared by travellers and admins. Keeps the text if sending fails. */
export function ReplyBox({ label, onSend }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(text.trim());
      setText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="cs-reply" onSubmit={submit}>
      <textarea rows={3} maxLength={1500} value={text} placeholder={label} aria-label={label} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="hub-btn" disabled={busy || !text.trim()}>
        {busy ? <Loader2 size={16} className="hub-spin" /> : <Send size={16} />} Send
      </button>
      {error && <p className="hub-error">{error}</p>}
    </form>
  );
}

/** Traveller side of customer service. */
export default function SupportTab({ onSeen }) {
  const [params, setParams] = useSearchParams();
  const startTopic = TOPICS[params.get("topic")] ? params.get("topic") : null;
  const [cases, setCases] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const [writing, setWriting] = useState(Boolean(startTopic));
  const [topic, setTopic] = useState(startTopic || "flight");
  const [reference, setReference] = useState(params.get("ref") || "");

  useEffect(() => {
    supportApi("/support")
      .then((d) => setCases(d.cases))
      .catch((e) => setError(e.message));
  }, []);

  const put = (c) => setCases((all) => [c, ...(all || []).filter((x) => x.id !== c.id)]);
  const current = open && (cases || []).find((c) => c.id === open);

  function show(c) {
    setOpen(c.id);
    if (!c.unread) return;
    supportApi(`/support/${c.id}/seen`, {}).then(onSeen).catch(() => {});
    setCases((all) => all.map((x) => (x.id === c.id ? { ...x, unread: false } : x)));
  }
  function stopWriting() {
    setWriting(false);
    setParams({ tab: "support" }, { replace: true });
  }

  if (current) {
    return (
      <section className="hub-card cs">
        <button type="button" className="cs-back" onClick={() => setOpen(null)}>
          <ArrowLeft size={16} /> All questions
        </button>
        <div className="hub-card-head">
          <h2>
            {TOPICS[current.topic]} question {current.reference && <small className="hub-muted">Booking {current.reference}</small>}
          </h2>
          <b className={`cs-status is-${current.status}`}>{STATUS[current.status]}</b>
        </div>
        <Thread messages={current.messages} mine="traveller" themName="BookingFlex team" />
        <ReplyBox
          label={current.status === "closed" ? "Write here to open this question again" : "Write a message"}
          onSend={async (text) => put((await supportApi(`/support/${current.id}/reply`, { text })).case)}
        />
      </section>
    );
  }

  return (
    <div className="cs">
      <section className="hub-card">
        <div className="hub-card-head">
          <h2>
            <Headset size={18} /> Customer service
          </h2>
          {!writing && (
            <button type="button" className="hub-btn" onClick={() => setWriting(true)}>
              <Plus size={16} /> Ask a question
            </button>
          )}
        </div>
        {!writing && <p className="hub-muted">Write to the BookingFlex team here. The answer comes back to this page.</p>}
        {writing && (
          <>
            <strong>What is it about?</strong>
            <div className="cs-topics" role="radiogroup" aria-label="What is it about?">
              {Object.entries(TOPICS).map(([id, label]) => {
                const Icon = ICONS[id];
                return (
                  <button key={id} type="button" role="radio" aria-checked={topic === id} className={topic === id ? "is-on" : ""} onClick={() => setTopic(id)}>
                    <Icon size={20} /> {label}
                  </button>
                );
              })}
            </div>
            <input className="hub-input" value={reference} maxLength={60} placeholder="Booking reference, if you have one" aria-label="Booking reference" onChange={(e) => setReference(e.target.value)} />
            <ReplyBox
              label="Tell us what happened"
              onSend={async (text) => {
                const { case: c } = await supportApi("/support", { topic, reference, text });
                put(c);
                stopWriting();
                setReference("");
                setOpen(c.id);
              }}
            />
            <p className="hub-muted">Never send passwords, card numbers or passport numbers.</p>
            <button type="button" className="cs-back" onClick={stopWriting}>
              Cancel
            </button>
          </>
        )}
      </section>
      <section className="hub-card">
        <div className="hub-card-head">
          <h2>Your questions</h2>
        </div>
        {error && <p className="hub-error">{error}</p>}
        {!cases && !error && <p className="hub-muted">Loading…</p>}
        {cases && cases.length === 0 && <p className="hub-muted">You haven't asked anything yet.</p>}
        <ul className="cs-list">
          {(cases || []).map((c) => {
            const Icon = ICONS[c.topic];
            return (
              <li key={c.id}>
                <button type="button" className={c.unread ? "is-new" : ""} onClick={() => show(c)}>
                  <Icon size={20} />
                  <span>
                    <strong>{c.messages[0].text}</strong>
                    <small>
                      {c.number} · {when(c.updatedAt)}
                    </small>
                  </span>
                  <b className={`cs-status is-${c.status}`}>{c.unread ? "New answer" : STATUS[c.status]}</b>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
