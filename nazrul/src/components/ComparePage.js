import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Baby, BedDouble, Check, ChevronDown, Clock, Coffee, Dumbbell, ExternalLink, Flower2, Info, Loader2, ParkingCircle, PawPrint, Plane, Search, Sparkles, Star, TrainFront, Umbrella, UtensilsCrossed, Waves, Wifi } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { useAdminRole } from "../lib/adminAccess";
import { WORLD_AIRPORTS, airportByCode, findAirport } from "../lib/airports";
import { formatMoney } from "../lib/bookingStorage";
import { cabinOf } from "../lib/cabins";
import { dealUrl, peopleIn, post } from "../lib/compareApi";
import { ECRL_CHECKED, ECRL_FARES, ECRL_TICKETS } from "../lib/ecrl";
import { otherSites, pickHotel, pickTrip } from "../lib/smartPick";
import { STATIONS, planJourneys, stationLabel } from "../lib/trainNetwork";
import { useFareCalendar } from "../lib/fareCalendar";
import { SITE_URL } from "../lib/native";
import { formatDay } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";
import CabinMenu from "./ChoiceMenu";
import { ReturnChoices, useReturns } from "./returnFlights";
import { DateRangeFields, PlacePicker, TravellersPicker } from "./searchControls";
import "./hub/Hub.css";
import "./ComparePage.css";

const MODES = [["flight", "Flights", Plane], ["hotel", "Hotels", BedDouble], ["train", "Trains", TrainFront]];
const ECRL_FROM = "Gombak (ECRL)";
const POPULAR_CITIES = ["Kuala Lumpur", "Penang", "Langkawi", "Singapore", "Bangkok", "Bali", "Tokyo", "Seoul", "London", "Paris"];
// One entry per city; a second city with the same name also says its country.
const HOTEL_CITIES = (() => {
  const seen = new Map();
  for (const a of WORLD_AIRPORTS) {
    const value = !seen.has(a.city) ? a.city : `${a.city}, ${a.country}`;
    if (seen.get(a.city) === a.country || seen.has(value)) continue;
    seen.set(value, a.country);
  }
  const flags = new Map(WORLD_AIRPORTS.map((a) => [a.country, a.flag]));
  return [...seen].map(([value, country]) => ({ value, city: value.split(",")[0], name: "Hotels", country, flag: flags.get(country), popular: POPULAR_CITIES.includes(value) }));
})();
const TRAIN_STATIONS = [...Object.keys(STATIONS), ECRL_FROM].map((s) => ({ value: s, city: stationLabel(s), name: s === ECRL_FROM ? "East Coast Rail Link" : s, code: STATIONS[s]?.code }));
const STARS = [5, 4, 3, 2];
const FEATURES = [
  ["wifi", "Free Wi-Fi", Wifi], ["pool", "Pool", Waves], ["breakfast", "Free breakfast", Coffee], ["beach", "Beach access", Umbrella], ["spa", "Spa", Flower2],
  ["gym", "Gym", Dumbbell], ["parking", "Free parking", ParkingCircle], ["family", "Child-friendly", Baby], ["pets", "Pet-friendly", PawPrint], ["inclusive", "All-inclusive", UtensilsCrossed],
];
const toggled = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
/** A whole number from the address bar, kept inside its limits. */
const count = (v, low, high, fallback) => (/^\d+$/.test(v || "") ? Math.min(high, Math.max(low, Number(v))) : fallback);

const priceFor = (s) => `${peopleIn(s) > 1 ? `total for ${peopleIn(s)} travellers` : "1 adult"}, ${s?.returnDate ? "both flights" : "one way"}`;

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const length = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
const clock = (t) => (/\d{1,2}:\d{2}/.exec(t || "") || [""])[0];
const stopsText = (o) => (o.stops ? `${o.stops} stop${o.stops > 1 ? "s" : ""}${o.via?.length ? ` in ${o.via.join(", ")}` : ""}` : "Direct");

/** Where "Book" goes: the seller's own page, or the flight on Google when it gives us no page for them. */
export function sellerUrl(s, fallback) {
  if (s.link) return s.link;
  if (s.go) return `${SITE_URL}/go.html#${new URLSearchParams({ to: s.go.url, form: s.go.form, site: s.name })}`;
  return fallback;
}

/**
 * What every site charges. With `onBook`, BookingFlex is the first row, at the
 * lowest price found, and the other sites are only there to compare.
 */
export function Sellers({ kind, search, offer, onLowest, onBook }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    post(`${kind}s/sellers`, { ...search, id: offer.id, backId: offer.backId })
      .then((d) => {
        if (!live) return;
        setData(d);
        if (onLowest) onLowest(d.sellers[0], d.link);
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [kind, search, offer.id, offer.backId, onLowest]);

  if (error) return <p className="hub-error">{error}</p>;
  if (!data) {
    return (
      <p className="hub-muted">
        <Loader2 size={15} className="hub-spin" /> Checking which site is cheapest…
      </p>
    );
  }
  const opens = Boolean(onBook) || data.sellers.some((s) => sellerUrl(s, data.link));
  const low = data.sellers[0].price;
  const high = data.sellers[data.sellers.length - 1].price;
  return (
    <div className="cp-sellers">
      <h4>
        {data.sellers.length === 1 ? "1 site sells this" : `${data.sellers.length} sites sell this`}
        {high > low && <small>{onBook ? "BookingFlex is up to" : "Choosing the cheapest saves up to"} {formatMoney(high - low)}{onBook && " cheaper"}</small>}
      </h4>
      <ul className={opens ? "" : "no-links"}>
        {onBook && (
          <li className="is-best">
            <span className="cp-site">
              <strong>BookingFlex</strong>
              <small>Same as the lowest price we found</small>
            </span>
            <span className="cp-bar" aria-hidden="true">
              <i style={{ width: `${(low / high) * 100}%` }} />
            </span>
            <span className="cp-money">
              <strong>{formatMoney(low)}</strong>
              <small>Lowest price</small>
            </span>
            <button type="button" onClick={() => onBook(data.sellers[0])}>
              Book
            </button>
          </li>
        )}
        {data.sellers.map((s, i) => (
          <li key={s.name} className={i === 0 && !onBook ? "is-best" : ""}>
            <span className="cp-site">
              <strong>{s.name}</strong>
              <small>{[s.official && "Official site", s.freeCancel && "Free cancellation", s.note, s.bags?.[0]].filter(Boolean).join(" · ")}</small>
            </span>
            <span className="cp-bar" aria-hidden="true">
              <i style={{ width: `${(s.price / high) * 100}%` }} />
            </span>
            <span className="cp-money">
              <strong>{formatMoney(s.price)}</strong>
              <small>{i === 0 && !onBook ? "Cheapest" : s.price > low ? `+${formatMoney(s.price - low)}` : "Same price"}</small>
            </span>
            {!onBook && sellerUrl(s, data.link) && (
              <a href={sellerUrl(s, data.link)} target="_blank" rel="noopener noreferrer" aria-label={s.link || s.go ? `Book on ${s.name}` : `Google: find the ${s.name} price`} className={s.link || s.go ? "" : "is-google"}>
                {s.link || s.go ? "Book" : "Google"} <ExternalLink size={13} />
              </a>
            )}
          </li>
        ))}
      </ul>
      {kind === "flight" && data.link && !onBook && (
        <a className="hub-btn hub-btn-ghost" href={data.link} target="_blank" rel="noopener noreferrer">
          See it on Google Flights <ExternalLink size={15} />
        </a>
      )}
    </div>
  );
}

function FlightLine({ o, showDate }) {
  return (
    <div className="cp-flight">
      <AirlineBadge name={o.airlines[0]} size={42} src={o.legs?.[0]?.logo} />
      <span className="cp-main">
        <strong>
          {clock(o.departs)} {o.from} <ArrowRight size={15} /> {clock(o.arrives)} {o.to}
        </strong>
        <small>
          {showDate && `${formatDay(o.departs)} · `}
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
          {o.stars && `${o.stars}-star hotel · `}
          {formatMoney(o.perNight)} a night
        </small>
        {o.has?.length > 0 && <small className="cp-has">{o.has.join(" · ")}</small>}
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

/** The chosen way back of a return ticket, or null until it is loaded. */
const wayOf = (back, id) => (back?.offers ? back.offers.find((b) => b.id === id) || back.offers[0] : null);

/** The second flight of a return ticket, under the first. */
function ReturnLine({ search, back, way, onBack, onChoose }) {
  const [choosing, setChoosing] = useState(false);
  if (!way) {
    return (
      <p className="cp-back" role="status">
        <strong>
          {search.to} → {search.from}, {formatDay(search.returnDate)}
        </strong>
        {back?.error ||
          (back ? (
            <span className="hub-muted">
              <Loader2 size={14} className="hub-spin" /> Looking for return flights…
            </span>
          ) : (
            <button type="button" className="lf-change" onClick={onBack}>
              Show return flight <ChevronDown size={14} />
            </button>
          ))}
      </p>
    );
  }
  return (
    <div className="cp-back">
      <FlightLine o={way} showDate />
      {back.offers.length > 1 && (
        <button type="button" className="lf-change" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
          Change return flight <ChevronDown size={14} />
        </button>
      )}
      {choosing && <ReturnChoices options={back.offers} chosen={way} onChoose={onChoose} />}
    </div>
  );
}

function SmartPick({ kind, best, search, count, back, onBack }) {
  const [lowest, setLowest] = useState(null); // the cheapest site, once we know it
  const Line = LINES[kind];
  const o = best.pick;
  const isReturn = kind === "flight" && Boolean(search.returnDate);
  const [backId, setBackId] = useState(null);
  const way = isReturn ? wayOf(back, backId) : null;
  const site = lowest && lowest.price < o.price ? lowest : null;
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
        <Line o={o} showDate={isReturn} />
        <span className="cp-price">
          <strong>{formatMoney(site ? site.price : way ? way.price : o.price)}</strong>
          <small>
            {kind === "hotel" ? "whole stay" : priceFor(search)}
            {site && `, on ${site.name}`}
          </small>
        </span>
      </div>
      {isReturn && <ReturnLine search={search} back={back} way={way} onBack={onBack} onChoose={setBackId} />}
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
      {(isReturn ? way?.sellers : o.sellers) &&
        (kind === "flight" ? (
          <Link className="hub-btn" to={dealUrl(search, o.id, way?.id)} state={{ offer: o, back: way }}>
            Select <ArrowRight size={16} />
          </Link>
        ) : (
          <Sellers kind={kind} search={search} offer={o} onLowest={setLowest} />
        ))}
    </section>
  );
}

function OfferRow({ kind, o, best, search, back, onBack }) {
  const [open, setOpen] = useState(false);
  const isReturn = kind === "flight" && Boolean(search.returnDate);
  const [backId, setBackId] = useState(null);
  const way = isReturn ? wayOf(back, backId) : null;
  const Line = LINES[kind];
  const tags = [
    o.id === best.pick.id && "Smart pick",
    o.id === best.cheapest.id && !(way && way.price > o.price) && "Cheapest",
    best.fastest && o.id === best.fastest.id && "Fastest",
    best.top && o.id === best.top.id && "Best rated",
  ].filter(Boolean);
  return (
    <li className="cp-row">
      <div className="cp-row-top">
        <Line o={o} showDate={isReturn} />
        <span className="cp-tags">
          {tags.map((t) => (
            <b key={t}>{t}</b>
          ))}
        </span>
        <span className="cp-price">
          <strong>{formatMoney(way ? way.price : o.price)}</strong>
          {isReturn && <small>both flights</small>}
          {kind === "flight" && (isReturn ? way?.sellers : o.sellers) && (
            <Link to={dealUrl(search, o.id, way?.id)} state={{ offer: o, back: way }}>
              Select
            </Link>
          )}
          {o.sellers && kind !== "flight" && o.id !== best.pick.id && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? "Hide sites" : "Compare sites"}
            </button>
          )}
        </span>
      </div>
      {isReturn && <ReturnLine search={search} back={back} way={way} onBack={onBack} onChoose={setBackId} />}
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
function Results({ kind, data, search }) {
  const [sort, setSort] = useState("price");
  const [count, setCount] = useState(10);
  const best = useMemo(() => (kind === "hotel" ? pickHotel(data.offers) : pickTrip(data.offers, search?.cabin, peopleIn(search))), [kind, data, search]);
  const sorts = SORTS.filter(([id]) => (kind === "hotel" ? id !== "time" : id !== "rating") && (id !== "time" || data.offers.some((o) => o.minutes)));
  const rows = useMemo(() => [...data.offers].sort((SORTS.find(([id]) => id === sort) || SORTS[0])[2]), [data, sort]);
  const [backs, loadBack] = useReturns(search, search?.returnDate && best?.pick.returns ? best.pick.id : null);
  if (!best) return null;
  return (
    <>
      <SmartPick key={best.pick.id} back={backs[best.pick.id]} onBack={() => loadBack(best.pick.id)} kind={kind} best={best} search={search} count={data.offers.length} />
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
            <OfferRow key={o.id} back={backs[o.id]} onBack={() => loadBack(o.id)} kind={kind} o={o} best={best} search={search} />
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
        <div className="cp-fields is-train">
          <PlacePicker label="From" kind="station" value={from} onChange={(v) => TRAIN_STATIONS.some((s) => s.value === v) && setFrom(v)} options={TRAIN_STATIONS} placeholder="Choose a station" />
          <PlacePicker label="To" kind="station" value={target} onChange={(v) => targets.includes(v) && setTo(v)} options={targets.map((s) => TRAIN_STATIONS.find((x) => x.value === s) || { value: s, city: stationLabel(s), name: s })} placeholder="Choose a station" />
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
  const airport = (code, other) => (airportByCode(String(params.get(code) || "").toUpperCase()) || airportByCode(other))?.value || "";
  const [from, setFrom] = useState(() => airport("from", "KUL"));
  const [to, setTo] = useState(() => airport("to", ""));
  const [date, setDate] = useState(params.get("date") || day(30));
  // A search that came in through a link without a return date is one way.
  const [returnDate, setReturnDate] = useState(() => params.get("return") || (params.get("go") === "1" ? "" : day(40)));
  const [round, setRound] = useState(Boolean(returnDate));
  const [cabin, setCabin] = useState(cabinOf(params.get("cabin")).id);
  const [city, setCity] = useState(params.get("city") || "");
  const [checkIn, setCheckIn] = useState(params.get("in") || day(30));
  const [checkOut, setCheckOut] = useState(params.get("out") || day(32));
  const [party, setParty] = useState(() => {
    const flight = kind === "flight";
    const adults = count(params.get("adults"), 1, flight ? 9 : 6, flight ? 1 : 2);
    const children = flight ? count(params.get("children"), 0, 9 - adults, 0) : 0;
    return { adults, children, infants: flight ? count(params.get("infants"), 0, Math.min(adults, 9 - adults - children), 0) : 0 };
  });
  const [stars, setStars] = useState(() => STARS.filter((n) => (params.get("stars") || "").split(",").includes(String(n))));
  const [features, setFeatures] = useState(() => FEATURES.map(([id]) => id).filter((id) => (params.get("features") || "").split(",").includes(id)));
  const admin = useAdminRole("compare");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const search = useMemo(
    () =>
      kind === "flight"
        ? { mode: kind, from: findAirport(from)?.code, to: findAirport(to)?.code, date, returnDate: round ? returnDate : undefined, cabin, ...party }
        : { mode: kind, city: city.trim(), checkIn, checkOut, adults: party.adults, stars, features },
    [kind, from, to, date, round, returnDate, cabin, city, checkIn, checkOut, party, stars, features],
  );
  const fares = useFareCalendar({ from: search.from, to: search.to, cabin }, kind === "flight" && live === true);
  const complete = kind === "flight" ? search.from && search.to && search.date && (!round || returnDate) : search.city && checkIn && checkOut;

  const run = useCallback(async () => {
    if (!complete) return setError(kind === "flight" ? (round && !returnDate ? "Choose both airports and your two dates." : "Choose both airports and a date.") : "Choose a city and your dates.");
    const mine = ++latest.current;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await post(`${kind}s`, search);
      if (mine === latest.current) setResult({ data, search });
    } catch (e) {
      if (mine === latest.current) setError(/^No /.test(e.message) && (search.stars?.length || search.features?.length) ? `${e.message} Or choose fewer stars and features.` : e.message);
    }
    if (mine === latest.current) setBusy(false);
    return undefined;
  }, [complete, kind, search, round, returnDate]);

  // Coming from the flight or hotel results: search straight away, once.
  const auto = useRef(params.get("go") === "1");
  useEffect(() => {
    if (!auto.current || !live) return;
    auto.current = false;
    run();
  }, [live, run]);

  const address = new URLSearchParams({ mode: kind, go: "1", ...(kind === "flight" ? { from: search.from || "", to: search.to || "", date, ...(round ? { return: returnDate } : {}), cabin, ...party } : { city, in: checkIn, out: checkOut, adults: party.adults, stars: stars.join(), features: features.join() }) }).toString();

  const submit = (e) => {
    e.preventDefault();
    // Kept in the address, so coming back from a flight shows these results again.
    setParams(address, { replace: true });
    run();
  };

  return (
    <>
      <form className="hub-card" onSubmit={submit}>
        {kind === "flight" && (
          <div className="bf26-trip-toggle cp-trip" role="group" aria-label="Trip type">
            {[[true, "Round trip"], [false, "One way"]].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={round === value}
                className={round === value ? "is-active" : ""}
                onClick={() => {
                  setRound(value);
                  if (value && !(returnDate >= date)) setReturnDate("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className={`cp-fields ${kind === "flight" ? "is-flight" : "is-hotel"} ${kind === "flight" && round ? "is-round" : ""}`}>
          {kind === "flight" ? (
            <>
              <PlacePicker label="From" value={from} onChange={setFrom} options={WORLD_AIRPORTS} placeholder="Choose an airport" hint="Any airport" />
              <PlacePicker label="To" value={to} onChange={setTo} options={WORLD_AIRPORTS} placeholder="Where to?" hint="Any airport" />
              <DateRangeFields
                range={round}
                start={date}
                end={round ? returnDate : ""}
                onChange={(a, b) => {
                  setDate(a);
                  if (round) setReturnDate(b);
                }}
                fares={fares}
                min={day(0)}
                max={day(325)}
                labels={round ? ["Going", "Coming back"] : ["Date"]}
                hints={round ? ["Your first flight", "Your return flight"] : ["One way"]}
              />
              <CabinMenu value={cabin} onChange={setCabin} />
              <TravellersPicker value={party} onChange={setParty} />
            </>
          ) : (
            <>
              <PlacePicker label="City" kind="city" free value={city} onChange={setCity} options={HOTEL_CITIES} placeholder="Where to?" hint="Any city or area" />
              <DateRangeFields
                start={checkIn}
                end={checkOut}
                onChange={(a, b) => {
                  setCheckIn(a);
                  setCheckOut(b);
                }}
                min={day(0)}
                max={day(325)}
                minGap={1}
                nightsLabel
                labels={["Check-in", "Check-out"]}
                hints={["Your first night", "The day you leave"]}
              />
              <fieldset className="cp-picks">
                <legend>Hotel stars <small>{stars.length ? "Only these" : "Any"}</small></legend>
                {STARS.map((n) => (
                  <button key={n} type="button" aria-pressed={stars.includes(n)} aria-label={`${n}-star hotels`} className={stars.includes(n) ? "is-on" : ""} onClick={() => setStars((v) => toggled(v, n))}>
                    {n} <Star size={14} fill="currentColor" />
                  </button>
                ))}
              </fieldset>
              <fieldset className="cp-picks">
                <legend>Must have <small>{features.length ? `${features.length} chosen` : "Anything"}</small></legend>
                {FEATURES.map(([id, label, Icon]) => (
                  <button key={id} type="button" aria-pressed={features.includes(id)} className={features.includes(id) ? "is-on" : ""} onClick={() => setFeatures((v) => toggled(v, id))}>
                    <Icon size={15} /> {label}
                  </button>
                ))}
              </fieldset>
              <TravellersPicker value={party} onChange={setParty} noun="guest" adultsOnly max={6} />
            </>
          )}
          {live !== false && (
            <button type="submit" className="hub-btn" disabled={busy || live !== true}>
              {busy ? <Loader2 size={17} className="hub-spin" /> : <Search size={17} />} Compare prices
            </button>
          )}
        </div>
        {live === false && (
          <p className="cp-note" role="status">
            <Info size={15} />
            <span>
              <strong>Live price comparison opens soon.</strong>{" "}
              {complete ? "For now, open the same search on these sites:" : `${kind === "flight" ? "Choose where you want to go" : "Choose a city"}, and links to the same search on other sites appear here.`}
              {admin && (
                <span className="cp-admin">
                  Only admins see this: the price key isn't set up yet. <Link to="/admin?tab=prices">See the steps</Link>
                </span>
              )}
            </span>
          </p>
        )}
        {error && <p className="hub-error" role="alert">{error} {/sign in/i.test(error) && <Link to="/signin" state={{ from: `/compare?${address}` }}>Sign in</Link>}</p>}
        {complete && (
          <p className={`cp-others${live === false ? " is-main" : ""}`}>
            {live !== false && "Also check:"}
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
          {result.search !== search && (
            <p className="cp-note" role="status">
              <Info size={15} /> <span>You changed your search. Press <strong>Compare prices</strong> to see new prices.</span>
            </p>
          )}
          <Results key={JSON.stringify(result.search)} kind={kind} data={result.data} search={result.search} />
          <p className="hub-muted cp-foot">
            <Clock size={14} /> Prices from {kind === "flight" ? "Google Flights" : "Google Hotels"}, checked{" "}
            {new Date(result.data.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. {kind === "flight" ? "Prices can change until a ticket is issued." : "The site you book with sets the final price."}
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
        <div className="cp-tabs" role="tablist" aria-label="What to compare">
          {MODES.map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? "is-on" : ""} onClick={() => setParams({ mode: id }, { replace: true })}>
              <Icon size={17} /> {label}
            </button>
          ))}
        </div>
      </header>
      {mode === "train" ? <TrainCompare /> : <LiveCompare key={mode} kind={mode} live={live} />}
      <p className="hub-muted cp-foot">
        {mode === "flight" && "You book flights here on BookingFlex, at the lowest price we find. "}
        <Link to="/contact">Need help?</Link>
      </p>
    </div>
  );
}
