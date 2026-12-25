import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, BedDouble, Check, Clock, ExternalLink, Info, Loader2, Plane, Search, Sparkles, Star, TrainFront } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { authHeaders, useAdminRole } from "../lib/adminAccess";
import { WORLD_AIRPORTS, airportByCode, findAirport } from "../lib/airports";
import { formatMoney } from "../lib/bookingStorage";
import { CABINS, cabinOf } from "../lib/cabins";
import { ECRL_CHECKED, ECRL_FARES, ECRL_TICKETS } from "../lib/ecrl";
import { otherSites, pickHotel, pickTrip } from "../lib/smartPick";
import { STATIONS, planJourneys, stationLabel } from "../lib/trainNetwork";
import { AirlineBadge } from "./flightresults";
import { PlacePicker } from "./searchControls";
import "./hub/Hub.css";
import "./ComparePage.css";

const MODES = [["flight", "Flights", Plane], ["hotel", "Hotels", BedDouble], ["train", "Trains", TrainFront]];
const ECRL_FROM = "Gombak (ECRL)";
const HOTEL_CITIES = ["Kuala Lumpur", "Penang", "Langkawi", "Singapore", "Bangkok", "Bali", "Tokyo", "Seoul", "London", "Paris"];

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const nextDay = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const length = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
const clock = (t) => (/\d{1,2}:\d{2}/.exec(t || "") || [""])[0];
const stopsText = (o) => (o.stops ? `${o.stops} stop${o.stops > 1 ? "s" : ""}${o.via?.length ? ` in ${o.via.join(", ")}` : ""}` : "Direct");

export async function post(path, body) {
  const res = await fetch(`${API_BASE}/compare/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

/** What each booking site charges for one flight or hotel. */
function Sellers({ kind, search, offer }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    post(`${kind}s/sellers`, { ...search, id: offer.id })
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [kind, search, offer.id]);

  if (error) return <p className="hub-error">{error}</p>;
  if (!data) {
    return (
      <p className="hub-muted">
        <Loader2 size={15} className="hub-spin" /> Checking which site is cheapest…
      </p>
    );
  }
  const low = data.sellers[0].price;
  const high = data.sellers[data.sellers.length - 1].price;
  return (
    <div className="cp-sellers">
      <h4>
        {data.sellers.length === 1 ? "1 site sells this" : `${data.sellers.length} sites sell this`}
        {high > low && <small>Choosing the cheapest saves up to {formatMoney(high - low)}</small>}
      </h4>
      <ul className={data.sellers.some((s) => s.link) ? "" : "no-links"}>
        {data.sellers.map((s, i) => (
          <li key={s.name} className={i === 0 ? "is-best" : ""}>
            <span className="cp-site">
              <strong>{s.name}</strong>
              <small>{[s.official && "Official site", s.freeCancel && "Free cancellation", s.note].filter(Boolean).join(" · ")}</small>
            </span>
            <span className="cp-bar" aria-hidden="true">
              <i style={{ width: `${(s.price / high) * 100}%` }} />
            </span>
            <span className="cp-money">
              <strong>{formatMoney(s.price)}</strong>
              <small>{i === 0 ? "Cheapest" : s.price > low ? `+${formatMoney(s.price - low)}` : "Same price"}</small>
            </span>
            {s.link && (
              <a href={s.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.name}`}>
                Open <ExternalLink size={13} />
              </a>
            )}
          </li>
        ))}
      </ul>
      {kind === "flight" && data.link && (
        <a className="hub-btn" href={data.link} target="_blank" rel="noopener noreferrer">
          Book with one of these sites <ExternalLink size={15} />
        </a>
      )}
    </div>
  );
}

function FlightLine({ o }) {
  return (
    <div className="cp-flight">
      <AirlineBadge name={o.airlines[0]} size={42} />
      <span className="cp-main">
        <strong>
          {clock(o.departs)} {o.from} <ArrowRight size={15} /> {clock(o.arrives)} {o.to}
        </strong>
        <small>
          {o.airlines.join(" + ")} · {o.minutes ? `${length(o.minutes)} · ` : ""}
          {stopsText(o)}
        </small>
      </span>
    </div>
  );
}
function HotelLine({ o }) {
  return (
    <div className="cp-flight">
      {o.image ? <img src={o.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="cp-noimg"><BedDouble size={22} /></span>}
      <span className="cp-main">
        <strong>{o.name}</strong>
        <small>
          {o.rating && (
            <>
              <Star size={13} /> {o.rating} ({o.reviews.toLocaleString("en")}) ·{" "}
            </>
          )}
          {formatMoney(o.perNight)} a night
        </small>
      </span>
    </div>
  );
}
function TrainLine({ o }) {
  return (
    <div className="cp-flight">
      <span className="cp-noimg"><TrainFront size={22} /></span>
      <span className="cp-main">
        <strong>{o.departs ? `${o.departs} → ${o.arrives}` : o.name}</strong>
        <small>{[o.departs && o.name, o.minutes && length(o.minutes), o.minutes && (o.stops ? `${o.stops} change` : "Direct")].filter(Boolean).join(" · ") || "Economy, one way"}</small>
      </span>
    </div>
  );
}
const LINES = { flight: FlightLine, hotel: HotelLine, train: TrainLine };

function SmartPick({ kind, best, search, count, lazy }) {
  const [open, setOpen] = useState(!lazy);
  const Line = LINES[kind];
  const o = best.pick;
  return (
    <section className="hub-card cp-smart">
      <header>
        <span>
          <Sparkles size={16} /> BookingFlex smart pick
        </span>
        <small>
          Best of {count} {kind === "hotel" ? "hotels" : kind === "train" ? "trains" : "flights"}
        </small>
      </header>
      <div className="cp-smart-top">
        <Line o={o} />
        <span className="cp-price">
          <strong>{formatMoney(o.price)}</strong>
          <small>{kind === "hotel" ? "whole stay" : "1 adult, one way"}</small>
        </span>
      </div>
      <ul className="cp-why" aria-label="Why we chose it">
        {best.reasons.map((r) => (
          <li key={r}>
            <Check size={14} /> {r}
          </li>
        ))}
        {best.below > 1 && (
          <li>
            <Check size={14} /> {formatMoney(best.below)} below the middle price
          </li>
        )}
      </ul>
      {best.extra > 0 && best.but.length > 0 && (
        <p className="hub-muted">
          The cheapest one is {formatMoney(best.extra)} less, but {kind === "hotel" ? "" : "it "}
          {best.but.length > 1 ? `${best.but.slice(0, -1).join(", ")} and ${best.but[best.but.length - 1]}` : best.but[0]}.
        </p>
      )}
      {o.sellers &&
        (open ? (
          <Sellers kind={kind} search={search} offer={o} />
        ) : (
          <button type="button" className="hub-btn" onClick={() => setOpen(true)}>
            See which sites sell it <ArrowRight size={16} />
          </button>
        ))}
    </section>
  );
}

function OfferRow({ kind, o, best, search }) {
  const [open, setOpen] = useState(false);
  const Line = LINES[kind];
  const tags = [
    o.id === best.pick.id && "Smart pick",
    o.id === best.cheapest.id && "Cheapest",
    best.fastest && o.id === best.fastest.id && "Fastest",
    best.top && o.id === best.top.id && "Best rated",
  ].filter(Boolean);
  return (
    <li className="cp-row">
      <div className="cp-row-top">
        <Line o={o} />
        <span className="cp-tags">
          {tags.map((t) => (
            <b key={t}>{t}</b>
          ))}
        </span>
        <span className="cp-price">
          <strong>{formatMoney(o.price)}</strong>
          {o.sellers && o.id !== best.pick.id && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? "Hide sites" : "Compare sites"}
            </button>
          )}
        </span>
      </div>
      {open && <Sellers kind={kind} search={search} offer={o} />}
    </li>
  );
}

const SORTS = [
  ["price", "Cheapest", (a, b) => a.price - b.price],
  ["time", "Fastest", (a, b) => (a.minutes || 1e9) - (b.minutes || 1e9)],
  ["rating", "Best rated", (a, b) => (b.rating || 0) - (a.rating || 0)],
];

/** The smart pick and every option. `lazy`: only look up sites when asked, to save searches. */
export function Results({ kind, data, search, lazy = false }) {
  const [sort, setSort] = useState("price");
  const [count, setCount] = useState(10);
  const best = useMemo(() => (kind === "hotel" ? pickHotel(data.offers) : pickTrip(data.offers, search?.cabin)), [kind, data, search]);
  const sorts = SORTS.filter(([id]) => (kind === "hotel" ? id !== "time" : id !== "rating") && (id !== "time" || data.offers.some((o) => o.minutes)));
  const rows = useMemo(() => [...data.offers].sort((SORTS.find(([id]) => id === sort) || SORTS[0])[2]), [data, sort]);
  if (!best) return null;
  return (
    <>
      <SmartPick key={best.pick.id} kind={kind} best={best} search={search} count={data.offers.length} lazy={lazy} />
      <section className="hub-card">
        <div className="hub-card-head">
          <h2>All {data.offers.length} options</h2>
          <div className="cp-sort" role="group" aria-label="Order">
            {sorts.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={sort === id} className={sort === id ? "is-on" : ""} onClick={() => setSort(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <ul className="cp-list">
          {rows.slice(0, count).map((o) => (
            <OfferRow key={o.id} kind={kind} o={o} best={best} search={search} />
          ))}
        </ul>
        {rows.length > count && (
          <button type="button" className="hub-btn hub-btn-ghost" onClick={() => setCount((c) => c + 15)}>
            Show more
          </button>
        )}
      </section>
    </>
  );
}

/** KTM and airport trains use our guide timetable; ECRL uses reported fares. */
function trainOffers(from, to) {
  if (from === ECRL_FROM) {
    const f = ECRL_FARES.find((x) => x.to === to);
    if (!f) return [];
    return [["Transit", f.transit], ["Express", f.express]].filter(([, p]) => p).map(([name, price]) => ({ id: name, name: `ECRL ${name}`, price }));
  }
  return (planJourneys(from, to).journeys || []).map((j) => ({
    id: j.id, name: j.brand, price: j.fare, minutes: j.minutes, stops: j.changes, departs: j.departureTime, arrives: j.arrivalTime,
  }));
}

function TrainCompare() {
  const [from, setFrom] = useState("KL Sentral");
  const [to, setTo] = useState("Ipoh");
  const ecrl = from === ECRL_FROM;
  const targets = ecrl ? ECRL_FARES.map((f) => f.to) : Object.keys(STATIONS).filter((s) => s !== from);
  const target = targets.includes(to) ? to : targets[targets.length - 1];
  const offers = useMemo(() => trainOffers(from, target), [from, target]);
  return (
    <>
      <section className="hub-card">
        <div className="cp-form">
          <label>
            From
            <select className="hub-input" value={from} onChange={(e) => setFrom(e.target.value)}>
              {[...Object.keys(STATIONS), ECRL_FROM].map((s) => (
                <option key={s} value={s}>{stationLabel(s)}</option>
              ))}
            </select>
          </label>
          <label>
            To
            <select className="hub-input" value={target} onChange={(e) => setTo(e.target.value)}>
              {targets.map((s) => (
                <option key={s} value={s}>{stationLabel(s)}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="cp-note">
          <Info size={15} />
          <span>
            <strong>Not live prices.</strong>{" "}
            {ecrl
              ? `These are ECRL starting fares reported in the news, read on ${ECRL_CHECKED}. The real fare changes with demand.`
              : "Train companies don't share live prices, so these times and fares are a guide only."}{" "}
            Check the official site before you travel:{" "}
            <a href={ecrl ? ECRL_TICKETS : "https://online.ktmb.com.my"} target="_blank" rel="noopener noreferrer">
              {ecrl ? "ticket.ecrl.com.my" : "online.ktmb.com.my"}
            </a>
          </span>
        </p>
      </section>
      {offers.length > 0 && <Results key={`${from}-${target}`} kind="train" data={{ offers }} search={null} />}
    </>
  );
}

function LiveCompare({ kind, live }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const signedIn = Boolean(localStorage.getItem("token"));
  const airport = (code, other) => (airportByCode(String(params.get(code) || "").toUpperCase()) || airportByCode(other))?.value || "";
  const [from, setFrom] = useState(() => airport("from", "KUL"));
  const [to, setTo] = useState(() => airport("to", ""));
  const [date, setDate] = useState(params.get("date") || day(30));
  const [cabin, setCabin] = useState(cabinOf(params.get("cabin")).id);
  const [city, setCity] = useState(params.get("city") || "");
  const [checkIn, setCheckIn] = useState(params.get("in") || day(30));
  const [checkOut, setCheckOut] = useState(params.get("out") || day(32));
  const [adults, setAdults] = useState(Math.min(6, Math.max(1, Number(params.get("adults")) || 2)));
  const admin = useAdminRole("compare");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const search = useMemo(
    () =>
      kind === "flight"
        ? { mode: kind, from: findAirport(from)?.code, to: findAirport(to)?.code, date, cabin }
        : { mode: kind, city: city.trim(), checkIn, checkOut, adults },
    [kind, from, to, date, cabin, city, checkIn, checkOut, adults],
  );
  const complete = kind === "flight" ? search.from && search.to && search.date : search.city && checkIn && checkOut;

  const run = useCallback(async () => {
    if (!complete) return setError(kind === "flight" ? "Choose both airports and a date." : "Type a city and choose your dates.");
    const mine = ++latest.current;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await post(`${kind}s`, search);
      if (mine === latest.current) setResult({ data, search });
    } catch (e) {
      if (mine === latest.current) setError(e.message);
    }
    if (mine === latest.current) setBusy(false);
    return undefined;
  }, [complete, kind, search]);

  // Coming from the flight or hotel results: search straight away, once.
  const auto = useRef(params.get("go") === "1");
  useEffect(() => {
    if (!auto.current || !live || !signedIn) return;
    auto.current = false;
    const next = new URLSearchParams(params);
    next.delete("go");
    setParams(next, { replace: true });
    run();
  }, [live, signedIn, params, setParams, run]);

  const submit = (e) => {
    e.preventDefault();
    if (!signedIn) {
      const back = new URLSearchParams({ mode: kind, go: "1", ...(kind === "flight" ? { from: search.from || "", to: search.to || "", date, cabin } : { city, in: checkIn, out: checkOut, adults: String(adults) }) });
      navigate("/signin", { state: { from: `/compare?${back}` } });
      return;
    }
    run();
  };

  return (
    <>
      <form className="hub-card" onSubmit={submit}>
        <div className="cp-form">
          {kind === "flight" ? (
            <>
              <PlacePicker label="From" value={from} onChange={setFrom} options={WORLD_AIRPORTS} placeholder="Choose an airport" hint="Any airport" />
              <PlacePicker label="To" value={to} onChange={setTo} options={WORLD_AIRPORTS} placeholder="Where to?" hint="Any airport" />
              <label>
                Date
                <input className="hub-input" type="date" min={day(0)} max={day(325)} value={date} required onChange={(e) => setDate(e.target.value)} />
              </label>
              <label>
                Cabin
                <select className="hub-input" value={cabin} onChange={(e) => setCabin(e.target.value)}>
                  {CABINS.map((c) => (
                    <option key={c.id}>{c.id}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                City
                <input className="hub-input" list="cp-cities" value={city} maxLength={60} placeholder="For example Penang" onChange={(e) => setCity(e.target.value)} />
                <datalist id="cp-cities">
                  {HOTEL_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label>
                Check-in
                <input
                  className="hub-input"
                  type="date"
                  min={day(0)}
                  max={day(320)}
                  value={checkIn}
                  required
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (e.target.value && checkOut <= e.target.value) setCheckOut(nextDay(e.target.value));
                  }}
                />
              </label>
              <label>
                Check-out
                <input className="hub-input" type="date" min={checkIn ? nextDay(checkIn) : day(1)} max={day(325)} value={checkOut} required onChange={(e) => setCheckOut(e.target.value)} />
              </label>
              <label>
                Adults
                <select className="hub-input" value={adults} onChange={(e) => setAdults(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {live !== false && (
            <button type="submit" className="hub-btn" disabled={busy || live !== true}>
              {busy ? <Loader2 size={17} className="hub-spin" /> : <Search size={17} />} {signedIn || !live ? "Compare prices" : "Sign in to compare"}
            </button>
          )}
        </div>
        {live === false && (
          <p className="cp-note" role="status">
            <Info size={15} />
            <span>
              <strong>Live price comparison opens soon.</strong>{" "}
              {complete ? "For now, open the same search on these sites:" : `${kind === "flight" ? "Choose where you want to go" : "Type a city"}, and links to the same search on other sites appear here.`}
              {admin && (
                <span className="cp-admin">
                  Only admins see this: the price key isn't set up yet. <Link to="/admin?tab=prices">See the steps</Link>
                </span>
              )}
            </span>
          </p>
        )}
        {error && <p className="hub-error" role="alert">{error}</p>}
        {complete && (
          <p className={`cp-others${live === false ? " is-main" : ""}`}>
            {live !== false && "Same search on:"}
            {otherSites(search).map(([name, url]) => (
              <a key={name} href={url} target="_blank" rel="noopener noreferrer">
                {name} <ExternalLink size={13} />
              </a>
            ))}
          </p>
        )}
      </form>
      {busy && (
        <p className="hub-muted cp-wait" role="status">
          <Loader2 size={17} className="hub-spin" /> Looking for real prices. This can take up to 20 seconds.
        </p>
      )}
      {result && (
        <>
          <Results key={JSON.stringify(result.search)} kind={kind} data={result.data} search={result.search} />
          <p className="hub-muted cp-foot">
            <Clock size={14} /> Prices from {kind === "flight" ? "Google Flights" : "Google Hotels"}, checked{" "}
            {new Date(result.data.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. The site you book with sets the final price.
            {kind === "flight" && " For a return trip, compare each way on its own."}
          </p>
        </>
      )}
    </>
  );
}

/** Real prices from many booking sites, and the one worth choosing. */
export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const mode = MODES.some(([id]) => id === params.get("mode")) ? params.get("mode") : "flight";
  const [live, setLive] = useState(null);
  useEffect(() => {
    let on = true;
    fetch(`${API_BASE}/compare/status`)
      .then((r) => r.json())
      .then((d) => on && setLive(Boolean(d.live)))
      .catch(() => on && setLive(false));
    return () => {
      on = false;
    };
  }, []);
  return (
    <div className="cp">
      <header className="cp-head">
        <h1>Compare prices, pick the best</h1>
        <p>See what each booking site charges. BookingFlex picks the best one and tells you why.</p>
      </header>
      <div className="cp-tabs" role="tablist" aria-label="What to compare">
        {MODES.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? "is-on" : ""} onClick={() => setParams({ mode: id }, { replace: true })}>
            <Icon size={17} /> {label}
          </button>
        ))}
      </div>
      {mode === "train" ? <TrainCompare /> : <LiveCompare key={mode} kind={mode} live={live} />}
      <p className="hub-muted cp-foot">
        BookingFlex's own fares are samples, so they aren't part of this comparison. <Link to="/contact">Need help?</Link>
      </p>
    </div>
  );
}
