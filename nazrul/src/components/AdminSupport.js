import React, { useCallback, useEffect, useState } from "react";
import { CheckCheck, Inbox, RefreshCw } from "lucide-react";
import { ReplyBox, Thread } from "./hub/SupportTab";
import { TOPICS, supportApi, when } from "../lib/support";
import "./hub/Hub.css";
import "./hub/Support.css";

const LABEL = { open: "Needs a reply", answered: "Answered", closed: "Closed" };
const FILTERS = [["open", "Needs a reply"], ["answered", "Answered"], ["closed", "Closed"], ["all", "All"]];

/** Customer service inbox for admins. */
export default function AdminSupport() {
  const [cases, setCases] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("open");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    setError(null);
    supportApi("/admin/support")
      .then((d) => setCases(d.cases))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => !document.hidden && load(), 60000);
    return () => clearInterval(id);
  }, [load]);

  const put = (c) => setCases((all) => all.map((x) => (x.id === c.id ? c : x)));
  const shown = (cases || []).filter((c) => filter === "all" || c.status === filter);
  const current = (cases || []).find((c) => c.id === openId);

  async function setStatus(status) {
    try {
      put((await supportApi(`/admin/support/${current.id}/status`, { status })).case);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <div className="cs-filter">
        <div className="ad-tabs ad-tabs-sm" role="tablist" aria-label="Questions">
          {FILTERS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? "is-on" : ""} onClick={() => setFilter(id)}>
              {label} {cases && <b>{id === "all" ? cases.length : cases.filter((c) => c.status === id).length}</b>}
            </button>
          ))}
          <button type="button" onClick={load} aria-label="Refresh">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>
      {error && <p className="ad-error">{error}</p>}
      <div className="cs-admin">
        <section className="ad-card">
          {!cases && !error && <p className="ad-muted">Loading…</p>}
          {cases && shown.length === 0 && (
            <p className="ad-muted">
              <Inbox size={16} /> {filter === "open" ? "No one is waiting for a reply." : "Nothing here."}
            </p>
          )}
          <ul className="cs-list">
            {shown.map((c) => (
              <li key={c.id}>
                <button type="button" className={c.id === openId ? "is-on" : ""} onClick={() => setOpenId(c.id)}>
                  <span>
                    <strong>{c.name || c.email}</strong>
                    <small>{c.messages[c.messages.length - 1].text}</small>
                    <small>
                      {TOPICS[c.topic]} · {when(c.updatedAt)}
                    </small>
                  </span>
                  <b className={`cs-status is-${c.status}`}>{LABEL[c.status]}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="ad-card">
          {!current && <p className="ad-muted">Choose a question to read and answer it.</p>}
          {current && (
            <>
              <div className="cs-admin-head">
                <div>
                  <h2>{current.name || current.email}</h2>
                  <small>
                    {current.email} · {current.number}
                    {current.reference ? ` · Booking ${current.reference}` : ""}
                  </small>
                </div>
                {current.status !== "closed" ? (
                  <button type="button" className="hub-btn hub-btn-ghost" onClick={() => setStatus("closed")}>
                    <CheckCheck size={15} /> Close
                  </button>
                ) : (
                  <button type="button" className="hub-btn hub-btn-ghost" onClick={() => setStatus("open")}>
                    Open again
                  </button>
                )}
              </div>
              <Thread messages={current.messages} mine="team" themName={current.name || "Traveller"} />
              <ReplyBox key={current.id} label="Write your reply" onSend={async (text) => put((await supportApi(`/admin/support/${current.id}/reply`, { text })).case)} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
