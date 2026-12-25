import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { dateLocale, t } from "../lib/i18n";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Plane,
  TrainFront,
  Building2,
  MapPin,
  User,
  Baby,
  Smile,
  Users,
  X,
  CalendarDays,
  Search,
  Loader2,
} from "lucide-react";
import { formatMoney } from "../lib/bookingStorage";
import { cheapDays, dayPrice, fareNote } from "../lib/fareCalendar";

/* ------------------------------------------------------------------ */
/* Shared: close a popover when clicking outside or pressing Escape.   */
/* ------------------------------------------------------------------ */
export function useDismiss(open, onClose, ref, reveal = false) {
  // A calendar or list that opens past the bottom of the screen scrolls into view.
  useEffect(() => {
    if (open && reveal) ref.current?.querySelector(".bf26-pop")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [open, reveal, ref]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, ref]);
}

/* ------------------------------------------------------------------ */
/* Place picker: airports, stations or cities with type-ahead search.  */
/* ------------------------------------------------------------------ */
const MAX_SHOWN = 60; // worldwide lists are long; typing narrows them
const KIND_ICON = { airport: Plane, station: TrainFront, city: Building2 };

export function PlacePicker({
  label,
  hint,
  value,
  onChange,
  options,
  kind = "airport",
  placeholder,
  ariaLabel,
  free = false, // keep what was typed when the traveller clicks away
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const input = useRef(null);
  const listId = useId();
  useDismiss(
    open,
    () => {
      if (free && query.trim()) onChange(query.trim());
      setOpen(false);
    },
    wrap,
  );

  const selected = options.find((o) => o.value === value);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Long lists (worldwide airports) show their popular entries until the
    // traveller types; short lists show everything.
    if (!q) return options.some((o) => o.popular) ? options.filter((o) => o.popular) : options;
    const score = (o) => {
      const code = (o.code || "").toLowerCase();
      const city = (o.city || "").toLowerCase();
      if (code === q) return 0;
      if (city.startsWith(q)) return 1;
      if ((o.name || "").toLowerCase().startsWith(q)) return 2;
      if ((o.country || "").toLowerCase().startsWith(q)) return 3;
      return 4;
    };
    return options
      .filter((o) =>
        [o.value, o.code, o.city, o.country, o.name]
          .filter(Boolean)
          .some((f) => f.toLowerCase().includes(q)),
      )
      .map((o, i) => [score(o), i, o])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(([, , o]) => o);
  }, [options, query]);

  // Before typing, long lists can also be browsed country by country.
  const countries = useMemo(() => {
    if (options.length <= 500) return [];
    const by = new Map();
    for (const o of options) {
      const row = by.get(o.country) || { name: o.country, flag: o.flag, count: 0 };
      row.count += 1;
      by.set(o.country, row);
    }
    return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [options]);

  useEffect(() => setActive(0), [query, open]);

  function choose(option) {
    onChange(option.value);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e) {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      e.preventDefault();
      return;
    }
    if (e.key === "ArrowDown") {
      setActive((i) => Math.min(Math.min(results.length, MAX_SHOWN) - 1, i + 1));
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      setActive((i) => Math.max(0, i - 1));
      e.preventDefault();
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (results[active]) choose(results[active]);
      else if (query.trim()) {
        onChange(query.trim());
        setOpen(false);
      }
    }
  }

  const Icon = KIND_ICON[kind] || MapPin;
  const display = open ? query : selected ? selected.city || selected.name : value;

  return (
    <div className={`bf-field bf26-place ${open ? "is-open" : ""}`} ref={wrap}>
      <span>{label}</span>
      <div className="bf26-place-input">
        {selected?.code && !open && <b className="bf26-code">{selected.code}</b>}
        <input
          ref={input}
          aria-label={ariaLabel || label}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={display || ""}
          placeholder={open ? (kind === "airport" ? "Type a city, airport or code" : "Type a name") : placeholder}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
        />
      </div>
      <small>{selected ? `${selected.name}${selected.country ? ` · ${selected.country}` : ""}` : hint}</small>

      {open && (
        <div className="bf26-pop bf26-place-pop" role="listbox" id={listId}>
          <div className="bf26-pop-head">
            <Search size={14} />
            <span>{query ? t("{count} matches", { count: results.length }) : t(kind === "station" ? "Popular stations" : kind === "city" ? "Popular cities" : "Popular airports")}</span>
          </div>
          <div className="bf26-place-list">
            {results.slice(0, MAX_SHOWN).map((o, i) => (
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                key={o.value}
                className={`${i === active ? "is-active" : ""} ${o.value === value ? "is-selected" : ""}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
              >
                <span className="bf26-place-icon">
                  {o.flag ? <em>{o.flag}</em> : <Icon size={17} />}
                </span>
                <span className="bf26-place-text">
                  <strong>{o.city || o.name}</strong>
                  <small>
                    {o.name}
                    {o.country ? ` · ${o.country}` : ""}
                  </small>
                </span>
                {o.code && <b className="bf26-code">{o.code}</b>}
              </button>
            ))}
            {results.length > MAX_SHOWN && (
              <div className="bf26-place-empty">{t("Showing the first {count}. Type more letters to narrow it down.", { count: MAX_SHOWN })}</div>
            )}
            {!query && countries.length > 0 && (
              <>
                <div className="bf26-place-sub">{t("All countries")}</div>
                {countries.map((c) => (
                  <button type="button" key={c.name} onMouseDown={(e) => e.preventDefault()} onClick={() => setQuery(c.name)}>
                    <span className="bf26-place-icon">
                      <em>{c.flag}</em>
                    </span>
                    <span className="bf26-place-text">
                      <strong>{c.name}</strong>
                      <small>{t(c.count === 1 ? "{count} airport" : "{count} airports", { count: c.count })}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </>
            )}
            {results.length === 0 && (
              <div className="bf26-place-empty">
                {t("No matches for “{query}”. Press Enter to search it anyway.", { query })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Date range picker                                                   */
/* ------------------------------------------------------------------ */
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => (s ? new Date(`${s}T00:00:00`) : null);
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array(offset).fill(null);
  for (let d = 1; d <= days; d += 1) cells.push(new Date(year, month, d));
  while (cells.length % 7) cells.push(null);
  return cells;
}

const fmtField = (s) =>
  s
    ? parse(s).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" })
    : "";

export function DateRangeFields({
  start,
  end,
  onChange,
  min,
  range = true,
  labels = ["DEPARTURE", "RETURN"],
  hints = ["Start your journey", "Head back home"],
  nightsLabel = false,
  minGap = 0,
  max = "9999",
  fares = null, // real prices per day (useFareCalendar)
}) {
  const [open, setOpen] = useState(null); // "start" | "end" | null
  const [hover, setHover] = useState(null);
  const wrap = useRef(null);
  const today = parse(min);
  const base = parse(start) || today;
  const [view, setView] = useState(new Date(base.getFullYear(), base.getMonth(), 1));
  useDismiss(!!open, () => setOpen(null), wrap, true);

  useEffect(() => {
    if (open) {
      const b = parse(open === "end" && end ? end : start) || today;
      setView(new Date(b.getFullYear(), b.getMonth(), 1));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const showFares = fares?.show;
  useEffect(() => {
    if (!open || !showFares) return undefined;
    // Wait for the month to settle, so flicking through months costs nothing.
    const wait = setTimeout(() => showFares(open, view), 250);
    return () => clearTimeout(wait);
  }, [open, view, showFares]);

  function pick(day) {
    const value = iso(day);
    if (!range || open === "start" || !start || value < start || (minGap && value === start)) {
      const keepEnd = range && end && end > value ? end : "";
      onChange(value, keepEnd);
      if (range) setOpen("end");
      else setOpen(null);
    } else {
      onChange(start, value);
      setOpen(null);
    }
  }

  const months = [view, new Date(view.getFullYear(), view.getMonth() + 1, 1)];
  const previewEnd = open === "end" && start && hover && hover > start ? hover : end;
  const nights =
    start && end ? Math.round((parse(end) - parse(start)) / 86400000) : 0;
  const prices = (open && fares?.[open].prices) || {};
  const cheap = cheapDays(prices, months.flatMap((m) => monthGrid(m.getFullYear(), m.getMonth())).filter(Boolean).map(iso));
  const note = open && fares ? fareNote(fares, open) : "";
  const canPrev = view > new Date(today.getFullYear(), today.getMonth(), 1);

  const field = (which, label, hint, value) => (
    <button
      type="button"
      className={`bf-field bf26-date-field ${open === which ? "is-open" : ""}`}
      onClick={() => setOpen(open === which ? null : which)}
      aria-label={`${label}: ${value ? fmtField(value) : "choose a date"}`}
    >
      <span>{label}</span>
      <strong className={value ? "" : "is-empty"}>
        <CalendarDays size={16} /> {value ? fmtField(value) : t("Add date")}
      </strong>
      <small>{hint}</small>
    </button>
  );

  return (
    <div className={`bf26-dates ${range ? "" : "is-single"}`} ref={wrap}>
      {field("start", labels[0], hints[0], start)}
      {range && field("end", labels[1], hints[1], end)}
      {open && (
        <div className="bf26-pop bf26-cal-pop" role="dialog" aria-label={t("Choose dates")}>
          <div className="bf26-cal-top">
            <div className="bf26-cal-tabs">
              <button
                type="button"
                className={open === "start" ? "is-active" : ""}
                onClick={() => setOpen("start")}
              >
                <small>{labels[0]}</small>
                {start ? fmtField(start) : t("Add date")}
              </button>
              {range && (
                <button
                  type="button"
                  className={open === "end" ? "is-active" : ""}
                  onClick={() => setOpen("end")}
                >
                  <small>{labels[1]}</small>
                  {end ? fmtField(end) : t("Add date")}
                </button>
              )}
            </div>
            <div className="bf26-cal-nav">
              <button
                type="button"
                aria-label={t("Previous month")}
                disabled={!canPrev}
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label={t("Next month")}
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className={`bf26-cal-months ${Object.keys(prices).length ? "has-prices" : ""}`} onMouseLeave={() => setHover(null)}>
            {months.map((m, mi) => (
              <div className={`bf26-cal-month ${mi ? "is-second" : ""}`} key={m.toISOString()}>
                <h4>{m.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" })}</h4>
                <div className="bf26-cal-grid">
                  {WEEK.map((w) => (
                    <i key={w}>{t(w)}</i>
                  ))}
                  {monthGrid(m.getFullYear(), m.getMonth()).map((day, i) => {
                    if (!day) return <span key={`e${i}`} />;
                    const v = iso(day);
                    const disabled =
                      v < min ||
                      v > max ||
                      (open === "end" && range && start && (v < start || (minGap > 0 && v === start)));
                    const isStart = v === start;
                    const isEnd = v === previewEnd;
                    const inRange = range && start && previewEnd && v > start && v < previewEnd;
                    return (
                      <button
                        type="button"
                        key={v}
                        disabled={disabled}
                        onMouseEnter={() => setHover(v)}
                        onClick={() => pick(day)}
                        className={[
                          isStart && "is-start",
                          isEnd && "is-end",
                          inRange && "is-range",
                          v === min && "is-today",
                          cheap.has(v) && !disabled && "is-cheap",
                          (day.getDay() === 0 || day.getDay() === 6) && "is-weekend",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-label={prices[v] ? `${day.toDateString()}, ${formatMoney(prices[v])}` : day.toDateString()}
                        aria-pressed={isStart || isEnd}
                      >
                        {day.getDate()}
                        {prices[v] && !disabled ? <small>{dayPrice(prices[v])}</small> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {note && (
            <p className="bf26-cal-note" role="status">
              {fares[open].waiting && <Loader2 size={14} className="hub-spin" />} {note}
              {cheap.size > 0 && <b>{t("Cheapest days")}</b>}
            </p>
          )}
          <div className="bf26-cal-foot">
            <span>
              {range && start && end
                ? `${fmtField(start)} → ${fmtField(end)} · ${nights} ${t(nightsLabel ? (nights === 1 ? "night" : "nights") : nights === 1 ? "day" : "days")}`
                : open === "end"
                  ? `Now choose your ${labels[1].toLowerCase()} date`
                  : /date/i.test(labels[0]) ? "Choose a date" : `Choose your ${labels[0].toLowerCase()} date`}
            </span>
            <div>
              {(start || end) && (
                <button type="button" className="bf26-link" onClick={() => onChange("", "")}>
                  {t("Clear")}
                </button>
              )}
              <button type="button" className="bf26-cal-done" onClick={() => setOpen(null)}>
                {t("Done")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Travellers picker                                                   */
/* ------------------------------------------------------------------ */
const ROWS = [
  ["adults", "Adults", "Age 12+", User],
  ["children", "Children", "Age 2–11", Smile],
  ["infants", "Infants", "Under 2, on lap", Baby],
];

export function TravellersPicker({ value, onChange, noun = "traveller", adultsOnly = false, max = 9 }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  useDismiss(open, () => setOpen(false), wrap, true);
  const total = value.adults + value.children + value.infants;

  const limits = {
    adults: [1, max - value.children - value.infants],
    children: [0, max - value.adults - value.infants],
    infants: [0, Math.min(value.adults, max - value.adults - value.children)],
  };
  const step = (key, delta) => onChange((v) => ({ ...v, [key]: v[key] + delta }));
  const summary = [
    `${value.adults} ${t(value.adults > 1 ? "adults" : "adult")}`,
    value.children && `${value.children} ${t(value.children > 1 ? "children" : "child")}`,
    value.infants && `${value.infants} ${t(value.infants > 1 ? "infants" : "infant")}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="bf26-trav" ref={wrap}>
      <button
        type="button"
        className={`bf26-trav-btn ${open ? "is-open" : ""}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <Users size={17} />
        <span>
          <strong>
            {total} {t(total > 1 ? `${noun}s` : noun)}
          </strong>
          <small>{summary}</small>
        </span>
        <ChevronRight size={16} className="bf26-trav-chev" />
      </button>
      {open && (
        <div className="bf26-pop bf26-trav-pop" role="dialog" aria-label={t("Travellers")}>
          <div className="bf26-trav-head">
            <strong>{t("Who’s coming?")}</strong>
            <button type="button" aria-label={t("Close")} onClick={() => setOpen(false)}>
              <X size={16} />
            </button>
          </div>
          {(adultsOnly ? ROWS.slice(0, 1) : ROWS).map(([key, label, sub, Icon]) => {
            const [lo, hi] = limits[key];
            return (
              <div className="bf26-trav-row" key={key}>
                <span className="bf26-trav-icon">
                  <Icon size={19} />
                </span>
                <span className="bf26-trav-label">
                  <strong>{t(label)}</strong>
                  <small>{t(sub)}</small>
                </span>
                <div className="bf26-stepper">
                  <button
                    type="button"
                    aria-label={`Remove ${label.toLowerCase()}`}
                    disabled={value[key] <= lo}
                    onClick={() => step(key, -1)}
                  >
                    <Minus size={15} />
                  </button>
                  <output aria-live="polite" aria-label={t(label)}>
                    {value[key]}
                  </output>
                  <button
                    type="button"
                    aria-label={`Add ${label.toLowerCase()}`}
                    disabled={value[key] >= hi}
                    onClick={() => step(key, 1)}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            );
          })}
          <p className="bf26-trav-note">
            {adultsOnly ? `Up to ${max} adults in one room.` : t("Up to 9 travellers. Each infant travels on an adult’s lap.")}
          </p>
          <button type="button" className="bf26-cal-done bf26-trav-done" onClick={() => setOpen(false)}>
            {t("Done")}
          </button>
        </div>
      )}
    </div>
  );
}
