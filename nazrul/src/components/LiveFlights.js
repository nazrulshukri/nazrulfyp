import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgeDollarSign, Check, ChevronDown, Clock, Leaf, Loader2, Luggage, Moon, Plane, SlidersHorizontal, Sparkles, Sun, Sunrise, Sunset, X, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { API_BASE } from "../lib/apiConfig";
import { formatMoney } from "../lib/bookingStorage";
import { t } from "../lib/i18n";
import { clock, daysLater, filterFlights, lowestBy, stopGroup } from "../lib/liveFlights";
import { pickTrip } from "../lib/smartPick";
import { formatDay, minutesToLabel } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";
import { dealUrl, peopleIn, post } from "./ComparePage";

/** Whether real prices are switched on: null while we ask. */
export function useLiveStatus() {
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
  return live;
}

/** Real flights for { from, to, date, returnDate (return tickets only), cabin, adults, children, infants }: { data } or { error }, both empty while loading. */
export function useLiveFlights({ from, to, date, returnDate, cabin, adults, children, infants }, on) {
  const key = [from, to, date, returnDate, cabin, adults, children, infants].join("|");
  const [got, setGot] = useState({});
  useEffect(() => {
    if (!on) return undefined;
    let current = true;
    post("flights", { from, to, date, returnDate, cabin, adults, children, infants })
      .then((data) => current && setGot({ key, data }))
      .catch((e) => current && setGot({ key, error: e.message }));
    return () => {
      current = false;
    };
  }, [on, key, from, to, date, returnDate, cabin, adults, children, infants]);
  return got.key === key ? got : {};
}

const STOPS = ["Direct", "1 stop", "2+ stops"];
const SLOTS = [
  ["Morning", "05–12", Sunrise, (h) => h >= 5 && h < 12],
  ["Afternoon", "12–18", Sun, (h) => h >= 12 && h < 18],
  ["Evening", "18–24", Sunset, (h) => h >= 18],
  ["Night", "00–05", Moon, (h) => h < 5],
];
const SORTS = [
  ["best", "Best", Sparkles],
  ["price", "Cheapest", BadgeDollarSign, (a, b) => a.price - b.price],
  ["time", "Fastest", Zap, (a, b) => (a.minutes || Infinity) - (b.minutes || Infinity) || a.price - b.price],
  ["early", "Earliest", Sunrise, (a, b) => a.departs.localeCompare(b.departs) || a.price - b.price],
];
const NONE = { stops: [], airlines: [], slots: [], maxMinutes: null };
const PAGE = 12;
const money = (n) => formatMoney(n).replace(".00", "");

/** Every flight of a trip, with the waits between them. */
export function FlightLegs({ o }) {
  return (
    <>
      {(o.legs || []).map((l, i) => (
        <React.Fragment key={l.no + l.departs}>
          <ol className="bf26-timeline">
            <li>
              <strong>{clock(l.departs)}</strong>
              <span>
                {l.fromName} ({l.from})<small>{formatDay(l.departs.slice(0, 10), { year: "numeric" })}</small>
              </span>
            </li>
            <li className="is-travel">
              <small>
                {[l.minutes && minutesToLabel(l.minutes), l.airline, l.no, l.plane].filter(Boolean).join(" · ")}
                {l.by && <br />}
                {l.by && `Operated by ${l.by}`}
              </small>
            </li>
            <li>
              <strong>{clock(l.arrives)}</strong>
              <span>
                {l.toName} ({l.to})<small>{formatDay(l.arrives.slice(0, 10), { year: "numeric" })}</small>
              </span>
            </li>
          </ol>
          {i < o.legs.length - 1 && (
            <p className="lf-stop">
              <Clock size={14} /> {o.waits?.[i]?.minutes ? `${minutesToLabel(o.waits[i].minutes)} wait in ${l.to}` : `Change planes in ${l.to}`}
              {o.waits?.[i]?.overnight && ", overnight"}
            </p>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

/** Airline, times and stops of one flight. `showDate` adds the day it leaves. */
function FlightRow({ o, cabin, showDate, children }) {
  const later = daysLater(o.departs, o.arrives);
  const legs = o.legs || [];
  return (
    <div className="lf-row">
      <div className="bf26-flight-airline">
        <AirlineBadge name={o.airlines[0]} src={legs[0]?.logo} />
        <span>
          <strong>{o.airlines.join(" + ")}</strong>
          <small>
            {showDate && `${formatDay(o.departs)} · `}
            {legs.length ? legs.map((l) => l.no).join(", ") : t(cabin)}
          </small>
          {children}
        </span>
      </div>
      <div className="bf26-flight-times">
        <div>
          <strong>{clock(o.departs)}</strong>
          <span>{o.from}</span>
        </div>
        <div className="bf26-flight-path">
          <small>{o.minutes ? minutesToLabel(o.minutes) : ""}</small>
          <span aria-hidden="true">
            <i />
            {o.stops > 0 && <b />}
            <Plane size={14} />
          </span>
          <small className={o.stops ? "is-stop" : "is-direct"}>
            {t(o.stops < 2 ? STOPS[o.stops] : "{count} stops", { count: o.stops })} {o.via.join(", ")}
          </small>
        </div>
        <div>
          <strong>
            {clock(o.arrives)}
            {later !== 0 && <sup>{later > 0 ? `+${later}` : later}</sup>}
          </strong>
          <span>{o.to}</span>
        </div>
      </div>
    </div>
  );
}

const BACKS = 5;

/** The ways back that go with a flight. Picking one changes the card's price. */
function ReturnChoices({ options, chosen, onChoose }) {
  const [all, setAll] = useState(false);
  return (
    <div className="lf-backs" role="radiogroup" aria-label={t("Choose your return flight")}>
      {(all ? options : options.slice(0, BACKS)).map((b) => {
        const later = daysLater(b.departs, b.arrives);
        return (
          <button key={b.id} type="button" role="radio" aria-checked={b.id === chosen.id} className={b.id === chosen.id ? "is-active" : ""} onClick={() => onChoose(b.id)}>
            <AirlineBadge name={b.airlines[0]} size={28} src={b.legs?.[0]?.logo} />
            <span>
              <strong>
                {clock(b.departs)} – {clock(b.arrives)}
                {later !== 0 && <sup>{later > 0 ? `+${later}` : later}</sup>}
              </strong>
              <small>
                {[b.airlines.join(" + "), b.minutes && minutesToLabel(b.minutes), t(b.stops < 2 ? STOPS[b.stops] : "{count} stops", { count: b.stops })].filter(Boolean).join(" · ")}
              </small>
            </span>
            <b>{money(b.price)}</b>
          </button>
        );
      })}
      {!all && options.length > BACKS && (
        <button type="button" className="lf-backs-more" onClick={() => setAll(true)}>
          {t("Show more")} ({options.length - BACKS})
        </button>
      )}
    </div>
  );
}

/**
 * One trip: its flight, or both flights of a return ticket, and one price.
 * `back` holds the ways back once they are loaded; `onBack` loads them.
 */
function FlightCard({ o, search, tags, why, vacation, back, onBack }) {
  const [details, setDetails] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [backId, setBackId] = useState(null);
  const people = peopleIn(search);
  const legs = o.legs || [];
  const isReturn = Boolean(search.returnDate);
  const options = back?.offers;
  const way = options && (options.find((b) => b.id === backId) || options[0]);
  // A dearer way back means this is no longer the cheapest trip.
  const labels = way && way.price > o.price ? tags.filter((tag) => tag !== "Cheapest") : tags;
  const bookable = isReturn ? way?.sellers : o.sellers;
  return (
    <article className={`bf26-flight lf-card ${details ? "is-open" : ""} ${why ? "is-pick" : ""}`}>
      {why && (
        <div className="lf-ribbon">
          <strong>
            <Sparkles size={15} /> BookingFlex smart pick
          </strong>
          {why.map((r) => (
            <span key={r}>
              <Check size={13} /> {r}
            </span>
          ))}
        </div>
      )}
      <div className={`bf26-flight-main lf-main ${isReturn ? "is-return" : ""}`}>
        <div className="lf-rows">
          <FlightRow o={o} cabin={search.cabin} showDate={isReturn} />
          {isReturn &&
            (way ? (
              <FlightRow o={way} cabin={search.cabin} showDate>
                {options.length > 1 && (
                  <button type="button" className="lf-change" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
                    {t("Change return flight")} <ChevronDown size={14} />
                  </button>
                )}
              </FlightRow>
            ) : (
              <div className="lf-row lf-row-empty" role="status">
                <span>
                  <strong>
                    {search.to} → {search.from}
                  </strong>
                  <small>{formatDay(search.returnDate)}</small>
                </span>
                {back?.error ? (
                  <small>{back.error}</small>
                ) : back ? (
                  <small>
                    <Loader2 size={14} className="hub-spin" /> {t("Looking for return flights…")}
                  </small>
                ) : (
                  <button type="button" className="lf-change" onClick={onBack}>
                    {t("Show return flight")} <ChevronDown size={14} />
                  </button>
                )}
              </div>
            ))}
        </div>
        <div className="bf26-flight-fare">
          {labels.length > 0 && (
            <div className="bf26-tags">
              {labels.map((tag) => (
                <span key={tag} className={tag === "Cheapest" ? "is-lime" : "is-sky"}>
                  {t(tag)}
                </span>
              ))}
            </div>
          )}
          <strong>{money(way ? way.price : o.price)}</strong>
          {isReturn && <small>{t("return ticket, both flights")}</small>}
          <small>{people > 1 ? t("total for {count} travellers", { count: people }) : t("per traveller")}</small>
          {bookable && (
            <Link className="bf26-primary" to={dealUrl(search, o.id, way?.id)} state={{ offer: o, back: way, vacation }}>
              {t("Select")} <ArrowRight size={16} />
            </Link>
          )}
          {isReturn && !back && o.returns && (
            <button type="button" className="bf26-primary" onClick={onBack}>
              {t("Select")} <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
      {choosing && way && <ReturnChoices options={options} chosen={way} onChoose={setBackId} />}

      {legs.length > 0 && (
        <button type="button" className="bf26-flight-toggle" aria-expanded={details} onClick={() => setDetails((v) => !v)}>
          <span>{t(search.cabin)}</span>
          {Boolean(o.co2) && (
            <span className={o.co2 < 0 ? "lf-green" : ""}>
              <Leaf size={14} /> {o.co2 > 0 ? "+" : "−"}
              {Math.abs(o.co2)}% CO₂
            </span>
          )}
          {o.bags?.[0] && (
            <span className="bf26-hide-sm">
              <Luggage size={14} /> {o.bags[0]}
            </span>
          )}
          <em>
            {t(details ? "Hide details" : "Flight details")} <ChevronDown size={15} />
          </em>
        </button>
      )}
      {details && (
        <div className="bf26-flight-details lf-details">
          <FlightLegs o={o} />
          {way && <h3>{t("Return")}</h3>}
          {way && <FlightLegs o={way} />}
        </div>
      )}
    </article>
  );
}

const toggled = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/**
 * The list of real flights. For a return ticket each way out has its own ways
 * back, and each of those is one paid search, so only the cheapest card loads
 * them by itself; the others do when the traveller opens them.
 */
export default function LiveFlights({ data, error, search, vacation }) {
  const [filters, setFilters] = useState(NONE);
  const [sort, setSort] = useState("price");
  const [count, setCount] = useState(PAGE);
  const [open, setOpen] = useState(false); // the filters, on small screens
  const all = useMemo(() => data?.offers || [], [data]);
  const people = peopleIn(search);
  const [backs, setBacks] = useState({}); // flight id -> { offers } | { error } | {} while loading
  const asked = useRef(new Set());
  const loadBack = useCallback(
    (id) => {
      if (asked.current.has(id)) return;
      asked.current.add(id);
      const put = (value) => setBacks((b) => ({ ...b, [id]: value }));
      put({});
      post("flights/returns", { ...search, id })
        .then((d) => put({ offers: d.offers }))
        .catch((e) => put({ error: e.message }));
    },
    [search],
  );
  const first = search.returnDate && all[0]?.returns ? all[0].id : null; // the list comes cheapest first
  useEffect(() => {
    if (first) loadBack(first);
  }, [first, loadBack]);

  const options = useMemo(() => {
    const times = all.map((o) => o.minutes).filter(Boolean);
    return {
      stops: [...lowestBy(all, stopGroup)].sort((a, b) => a[0] - b[0]),
      airlines: [...lowestBy(all, (o) => o.airlines)].sort((a, b) => a[1] - b[1]),
      logos: new Map(all.flatMap((o) => (o.legs || []).map((l) => [l.airline, l.logo]))),
      low: Math.ceil(Math.min(...times) / 60),
      high: Math.ceil(Math.max(...times) / 60),
    };
  }, [all]);
  const offers = useMemo(() => filterFlights(all, { ...filters, slots: filters.slots.map((name) => SLOTS.find(([s]) => s === name)[3]) }), [all, filters]);
  const best = useMemo(() => pickTrip(offers, search.cabin, people), [offers, search.cabin, people]);
  const sorted = useMemo(
    () => (best ? Object.fromEntries(SORTS.map(([id, , , order]) => [id, order ? [...offers].sort(order) : best.ranked])) : null),
    [best, offers],
  );

  if (error)
    return (
      <div className="bf26-empty-card" role="alert">
        <Plane size={28} />
        <h2>{error}</h2>
        {/sign in/i.test(error) && (
          <Link className="bf26-primary" to="/signin" state={{ from: "/flight-results" }}>
            {t("Sign in to see real prices")} <ArrowRight size={16} />
          </Link>
        )}
      </div>
    );
  if (!data)
    return (
      <div className="lf-loading" role="status">
        <p>
          <Plane size={17} /> {t("Looking for real prices. This can take up to 20 seconds.")}
        </p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="bf26-flight lf-blank" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        ))}
      </div>
    );

  const change = (part) => {
    setFilters((f) => ({ ...f, ...part }));
    setCount(PAGE);
  };
  const active = filters.stops.length + filters.airlines.length + filters.slots.length + (filters.maxMinutes !== null ? 1 : 0);
  const hours = filters.maxMinutes === null ? options.high : filters.maxMinutes / 60;
  const rows = sorted ? sorted[sort] : [];
  const tagsFor = (o) => [o.id === best.cheapest.id && "Cheapest", best.fastest && o.id === best.fastest.id && "Fastest"].filter(Boolean);
  const why = best && [...best.reasons.slice(0, 3), ...(best.below > 1 ? [`${money(best.below)} below the middle price`] : [])].slice(0, 3);

  return (
    <div className="lf">
      {sorted && (
        <div className="bf26-sorts" role="group" aria-label={t("Sort flights")}>
          {SORTS.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sort === id}
              className={sort === id ? "is-active" : ""}
              onClick={() => {
                setSort(id);
                setCount(PAGE);
              }}
            >
              <Icon size={18} />
              <span>
                <strong>{t(label)}</strong>
                <b>{money(sorted[id][0].price)}</b>
                <small>{id === "early" ? clock(sorted[id][0].departs) : sorted[id][0].minutes ? minutesToLabel(sorted[id][0].minutes) : ""}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="bf26-results-layout">
        <aside className={`bf26-filters ${open ? "is-open" : ""}`} aria-label={t("Filters")}>
          <div className="bf26-filters-head">
            <h2>
              <SlidersHorizontal size={17} /> {t("Filters")}
              {active > 0 && <span>{active}</span>}
            </h2>
            <button type="button" onClick={() => change(NONE)} disabled={!active}>
              {t("Reset")}
            </button>
            <button type="button" className="bf26-filters-close" aria-label="Close filters" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <fieldset>
            <legend>{t("Stops")}</legend>
            <div className="bf26-airline-list">
              {options.stops.map(([group, price]) => (
                <label key={group}>
                  <input type="checkbox" checked={filters.stops.includes(group)} onChange={() => change({ stops: toggled(filters.stops, group) })} />
                  <span>{t(STOPS[group])}</span>
                  <small>{t("from {price}", { price: money(price) })}</small>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t("Departure time")}</legend>
            <div className="bf26-slots">
              {SLOTS.map(([name, range, Icon]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filters.slots.includes(name)}
                  className={filters.slots.includes(name) ? "is-active" : ""}
                  onClick={() => change({ slots: toggled(filters.slots, name) })}
                >
                  <Icon size={17} />
                  <strong>{t(name)}</strong>
                  <small>{range}</small>
                </button>
              ))}
            </div>
          </fieldset>

          {options.high > options.low && (
            <fieldset>
              <legend>
                {t("Max journey time")} <strong>{hours}h</strong>
              </legend>
              <input
                type="range"
                min={options.low}
                max={options.high}
                value={hours}
                aria-label={t("Max journey time")}
                onChange={(e) => change({ maxMinutes: Number(e.target.value) >= options.high ? null : Number(e.target.value) * 60 })}
                style={{ "--fill": `${((hours - options.low) / (options.high - options.low)) * 100}%` }}
              />
            </fieldset>
          )}

          <fieldset>
            <legend>{t("Airlines")}</legend>
            <div className="bf26-airline-list">
              {options.airlines.map(([name, price]) => (
                <label key={name}>
                  <input type="checkbox" checked={filters.airlines.includes(name)} onChange={() => change({ airlines: toggled(filters.airlines, name) })} />
                  <AirlineBadge name={name} size={26} src={options.logos.get(name)} />
                  <span>{name}</span>
                  <small>{money(price)}</small>
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" className="bf26-primary bf26-filters-apply" onClick={() => setOpen(false)}>
            {t("Show {count} flights", { count: offers.length })}
          </button>
        </aside>

        <div className="bf26-list">
          <div className="bf26-list-bar">
            <span role="status">{t("{count} of {total} flights", { count: offers.length, total: all.length })}</span>
            <button type="button" className="bf26-filter-toggle" onClick={() => setOpen(true)}>
              <SlidersHorizontal size={16} /> {t("Filters")}
              {active > 0 && <span>{active}</span>}
            </button>
          </div>

          {!rows.length && (
            <div className="bf26-empty-card">
              <Plane size={28} />
              <h2>{t("No flights match these filters.")}</h2>
              <button type="button" className="bf26-ghost" onClick={() => change(NONE)}>
                {t("Clear filters")}
              </button>
            </div>
          )}
          {rows.slice(0, count).map((o) => (
            <FlightCard key={o.id} o={o} search={search} vacation={vacation} back={backs[o.id]} onBack={() => loadBack(o.id)} tags={tagsFor(o)} why={o.id === best.pick.id ? why : null} />
          ))}
          {rows.length > count && (
            <button type="button" className="bf26-ghost lf-more" onClick={() => setCount((c) => c + PAGE)}>
              {t("Show more")} ({rows.length - count})
            </button>
          )}
          <p className="lf-foot">
            <Clock size={14} /> Real prices from Google Flights for {people > 1 ? `all ${people} travellers` : "1 adult"}, {search.returnDate ? "return ticket" : "one way"}, checked{" "}
            {new Date(data.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. Prices can change until a ticket is issued.
          </p>
        </div>
      </div>
      {open && <div className="bf26-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
    </div>
  );
}
