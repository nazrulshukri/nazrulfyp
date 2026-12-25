import React, { useCallback, useEffect, useState } from "react";
import { BedDouble, ExternalLink, Loader2, Plane, Plus, RefreshCw, Trash2, TrainFront, TrendingDown, TrendingUp } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { authHeaders } from "../lib/adminAccess";
import { formatPrice } from "../lib/currency";
import { WORLD_AIRPORTS, airportByCode, findAirport } from "../lib/airports";
import { ECRL_CHECKED, ECRL_FARES, ECRL_TICKETS } from "../lib/ecrl";
import { PlacePicker } from "./searchControls";

const KIND = { flight: ["Flights", Plane], hotel: ["Hotels", BedDouble], train: ["Trains", TrainFront] };
const money = (v) => formatPrice(v, { whole: true });
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

async function call(path = "", method = "GET", body) {
  const res = await fetch(`${API_BASE}/admin/prices${path}`, {
    method,
    headers: { ...authHeaders(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

/** Small line of the lowest price over time. */
function Spark({ history, name }) {
  if (history.length < 2) return <span className="ap-spark ad-muted">Needs 2 checks</span>;
  const lows = history.map((h) => h.low);
  const min = Math.min(...lows);
  const span = Math.max(1, Math.max(...lows) - min);
  const points = lows.map((v, i) => [4 + (i / (lows.length - 1)) * 112, 30 - ((v - min) / span) * 24]);
  const last = points[points.length - 1];
  return (
    <svg className="ap-spark" viewBox="0 0 120 34" role="img" aria-label={`${name}: from ${money(lows[0])} to ${money(lows[lows.length - 1])}`}>
      <polyline points={points.map((p) => p.join(",")).join(" ")} />
      <circle cx={last[0]} cy={last[1]} r="4" />
    </svg>
  );
}

function WatchRow({ w, live, act, busy }) {
  const [adding, setAdding] = useState(false);
  const [price, setPrice] = useState("");
  const last = w.history[w.history.length - 1];
  const prev = w.history[w.history.length - 2];
  const change = last && prev ? last.low - prev.low : 0;
  const name = w.label || (w.kind === "hotel" ? `Hotels in ${w.to}` : `${w.from} → ${w.to}`);
  return (
    <li>
      <span className="ap-name">
        <strong>{name}</strong>
        <small>{last ? [last.detail, last.travelDate && `for ${day(last.travelDate)}`, `checked ${day(last.at)}`, last.source].filter(Boolean).join(" · ") : "No price yet"}</small>
        {w.error && <small className="ap-bad">{w.error}</small>}
      </span>
      <Spark history={w.history} name={name} />
      <span className="ap-price">
        <strong>{last ? money(last.low) : "—"}</strong>
        {change !== 0 && (
          <small className={change < 0 ? "is-down" : "is-up"}>
            {change < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />} {money(Math.abs(change))} {change < 0 ? "cheaper" : "more"}
          </small>
        )}
      </span>
      <span className="ap-actions">
        {w.kind !== "train" && (
          <button type="button" disabled={!live || busy} onClick={() => act(() => call(`/check/${w.id}`, "POST", {}), `Checked ${name}.`)}>
            <RefreshCw size={14} /> Check now
          </button>
        )}
        {w.kind === "train" && !adding && (
          <button type="button" onClick={() => setAdding(true)}>
            <Plus size={14} /> Add price
          </button>
        )}
        {adding && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act(() => call(`/note/${w.id}`, "POST", { price }), "Price saved.")) {
                setAdding(false);
                setPrice("");
              }
            }}
          >
            <input inputMode="decimal" autoFocus value={price} placeholder="RM" aria-label="Price in RM" onChange={(e) => setPrice(e.target.value)} />
            <button type="submit" disabled={busy}>Save</button>
          </form>
        )}
        <button type="button" aria-label={`Stop watching ${name}`} disabled={busy} onClick={() => window.confirm(`Stop watching ${name}? Its price history is deleted too.`) && act(() => call(`/watch/${w.id}`, "DELETE"), "Removed.")}>
          <Trash2 size={14} />
        </button>
      </span>
    </li>
  );
}

/** Real prices for the routes and stays the admin chooses to follow. */
export default function AdminLivePrices() {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("flight");
  const [from, setFrom] = useState(airportByCode("KUL").value);
  const [to, setTo] = useState("");
  const [city, setCity] = useState("");
  const [station, setStation] = useState("Kota Bharu");

  const load = useCallback(() => call().then(setData), []);
  useEffect(() => {
    load().catch((e) => setMsg({ bad: true, text: e.message }));
  }, [load]);

  async function act(fn, done) {
    setBusy(true);
    setMsg(null);
    let ok = true;
    try {
      await fn();
      setMsg({ text: done });
    } catch (e) {
      ok = false;
      setMsg({ bad: true, text: e.message });
    }
    await load().catch(() => {});
    setBusy(false);
    return ok;
  }

  function add(e) {
    e.preventDefault();
    let body;
    if (kind === "flight") {
      const a = findAirport(from);
      const b = findAirport(to);
      if (!a || !b) return setMsg({ bad: true, text: "Choose both airports from the list." });
      body = { kind, from: a.code, to: b.code, label: `${a.code} → ${b.code} · ${b.city}` };
    } else if (kind === "hotel") {
      if (!city.trim()) return setMsg({ bad: true, text: "Type a city first." });
      body = { kind, to: city.trim() };
    } else body = { kind, from: "Gombak", to: station, label: `ECRL Gombak → ${station}` };
    return act(() => call("/watch", "POST", body), "Added to your price monitor.").then((ok) => ok && (setTo(""), setCity("")));
  }

  const rows = (data?.watches || []).filter((w) => w.kind === kind);
  return (
    <section className="ad-card">
      <div className="ad-card-head">
        <h2>Real price monitor</h2>
        {data && <small>{data.live ? `${data.usage.used} of ${data.usage.limit} free searches used this month` : "Not switched on yet"}</small>}
      </div>
      {data && !data.live && (
        <ol className="ap-setup">
          <li>
            Make a free account at{" "}
            <a href="https://serpapi.com/users/sign_up" target="_blank" rel="noreferrer">
              serpapi.com <ExternalLink size={12} />
            </a>{" "}
            (250 searches a month).
          </li>
          <li>Copy your API key from its dashboard.</li>
          <li>
            In Vercel, add it as <code>SERPAPI_KEY</code>, then redeploy.
          </li>
        </ol>
      )}
      <div className="ad-tabs ad-tabs-sm" role="tablist" aria-label="Monitor type">
        {Object.entries(KIND).map(([id, [label, Icon]]) => (
          <button key={id} type="button" role="tab" aria-selected={kind === id} className={kind === id ? "is-on" : ""} onClick={() => setKind(id)}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      <form className="ap-add" onSubmit={add}>
        {kind === "flight" && (
          <>
            <PlacePicker label="From" value={from} onChange={setFrom} options={WORLD_AIRPORTS} placeholder="Choose an airport" hint="Any airport" />
            <PlacePicker label="To" value={to} onChange={setTo} options={WORLD_AIRPORTS} placeholder="Choose an airport" hint="Any airport" />
          </>
        )}
        {kind === "hotel" && <input className="hub-input" value={city} maxLength={60} placeholder="City, for example Penang" aria-label="City" onChange={(e) => setCity(e.target.value)} />}
        {kind === "train" && (
          <select className="hub-input" value={station} aria-label="ECRL station" onChange={(e) => setStation(e.target.value)}>
            {ECRL_FARES.map((f) => (
              <option key={f.to} value={f.to}>{`ECRL: Gombak → ${f.to}`}</option>
            ))}
          </select>
        )}
        <button type="submit" className="hub-btn" disabled={busy || !data}>
          {busy ? <Loader2 size={16} className="hub-spin" /> : <Plus size={16} />} Watch price
        </button>
      </form>
      {msg && <p className={msg.bad ? "ad-error" : "ap-ok"} role="status">{msg.text}</p>}
      {!data && !msg && <p className="ad-muted">Loading…</p>}
      {data && rows.length === 0 && <p className="ad-muted">Nothing watched here yet. Add one above.</p>}
      <ul className="ap-list">
        {rows.map((w) => (
          <WatchRow key={w.id} w={w} live={data.live} act={act} busy={busy} />
        ))}
      </ul>
      {kind !== "train" && data?.live && <p className="ad-muted ap-note">Prices are for travel 30 days ahead. Each day the 3 oldest ones are checked for you. Travellers comparing prices use the same monthly searches.</p>}
      {kind === "train" && (
        <>
          <p className="ad-muted ap-note">
            ECRL and KTM have no public price API, so BookingFlex can't look train fares up by itself. When you see a fare on{" "}
            <a href={ECRL_TICKETS} target="_blank" rel="noreferrer">
              ticket.ecrl.com.my
            </a>
            , save it with Add price and the change shows here.
          </p>
          <h3 className="ap-sub">ECRL starting fares from Gombak</h3>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>To</th>
                  <th className="ad-num">Transit</th>
                  <th className="ad-num">Express</th>
                </tr>
              </thead>
              <tbody>
                {ECRL_FARES.map((f) => (
                  <tr key={f.to}>
                    <td>{f.to}</td>
                    <td className="ad-num">{money(f.transit)}</td>
                    <td className="ad-num">{f.express ? money(f.express) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ad-muted ap-note">Economy, one way, as reported in the news. Read {ECRL_CHECKED}; the real fare changes with demand. "–" means the Express doesn't stop there.</p>
        </>
      )}
    </section>
  );
}
