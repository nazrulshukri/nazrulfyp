import React, { useMemo, useState } from "react";
import { ChevronDown, CircleCheck, Globe, Star, User } from "lucide-react";
import { countryList } from "../lib/countries";
import { MONTHS, TITLES, TYPES, bornFrom, fullName, travellerErrors } from "../lib/travellers";
import PickField, { Picker } from "./PickField";
import "./Travellers.css";

const MONTH_LIST = MONTHS.map((m, i) => ({ value: String(i + 1), label: m, short: m.slice(0, 3) }));
// Most of our travellers, then everyone else from A to Z.
const POPULAR = ["MY", "SG", "ID", "TH", "BN", "GB"];
const ALSO = { GB: ["uk", "british", "england"], US: ["usa", "america"], AE: ["uae", "emirati"], NL: ["holland", "dutch"], TR: ["turkey", "turkish"], CZ: ["czech republic"], CI: ["ivory coast"], MM: ["burma"] };

/** Day, month and year, so nobody has to scroll a calendar back 40 years. */
function BirthDate({ id, value, onChange, onBlur, error }) {
  const [parts, setParts] = useState(() => (value ? [String(Number(value.slice(8))), String(Number(value.slice(5, 7))), value.slice(0, 4)] : ["", "", ""]));
  const set = (i, v) => {
    const next = parts.map((p, n) => (n === i ? v : p));
    setParts(next);
    onChange(bornFrom(...next));
  };
  const digits = (v, n) => v.replace(/\D/g, "").slice(0, n);
  return (
    <div
      className={`bf26-input tv-born ${error ? "has-error" : ""}`}
      role="group"
      aria-labelledby={`${id}-label`}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onBlur()}
    >
      <span id={`${id}-label`}>Date of birth</span>
      <div className="pf-box">
        <input id={id} aria-label="Day" aria-invalid={!!error} inputMode="numeric" placeholder="DD" value={parts[0]} onChange={(e) => set(0, digits(e.target.value, 2))} />
        <Picker label="Month" placeholder="Month" value={parts[1]} onChange={(v) => set(1, v)} options={MONTH_LIST} columns={3} />
        <input aria-label="Year" inputMode="numeric" placeholder="YYYY" value={parts[2]} onChange={(e) => set(2, digits(e.target.value, 4))} />
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

function TextField({ id, label, hint, icon: Icon, error, ...props }) {
  return (
    <label className={`bf26-input ${error ? "has-error" : ""}`} htmlFor={id}>
      <span>{label}</span>
      <div>
        <Icon size={17} aria-hidden="true" />
        <input id={id} aria-invalid={!!error} {...props} />
      </div>
      {error ? <small role="alert">{error}</small> : hint && <small className="tv-hint">{hint}</small>}
    </label>
  );
}

/** One card per person on the ticket. `showAll` shows every error, after Continue. */
export default function Travellers({ value, onChange, lastFlightDay, showAll, open, onOpen }) {
  const [touched, setTouched] = useState({});
  const countries = useMemo(() => countryList().map((c) => ({ value: c.code, label: c.name, flag: c.flag, words: ALSO[c.code] })), []);

  return (
    <div className="tv">
      {value.map((t, i) => {
        const errors = travellerErrors(t, lastFlightDay);
        const done = !Object.keys(errors).length;
        const id = `traveller-${i}`;
        const set = (key, v) => onChange(value.map((x, n) => (n === i ? { ...x, [key]: v } : x)));
        const seen = (key) => setTouched((s) => ({ ...s, [`${i}-${key}`]: true }));
        const error = (key) => (showAll || touched[`${i}-${key}`] ? errors[key] : "");
        const bind = (key) => ({ value: t[key], onChange: (e) => set(key, e.target.value), onBlur: () => seen(key), error: error(key) });
        const initials = `${t.firstName.trim()[0] || ""}${t.lastName.trim()[0] || ""}`.toUpperCase();
        const isOpen = open === i;
        return (
          <section key={id} className={`tv-card ${isOpen ? "is-open" : ""} ${done ? "is-done" : ""} ${showAll && !done ? "has-error" : ""}`}>
            <button type="button" className="tv-head" aria-expanded={isOpen} aria-controls={`${id}-form`} onClick={() => onOpen(isOpen ? -1 : i)}>
              <span className="tv-avatar" aria-hidden="true">
                {initials || <User size={19} />}
              </span>
              <span>
                <strong>{fullName(t) || `Traveller ${i + 1}`}</strong>
                <small>
                  {TYPES[t.type].label}, {TYPES[t.type].ages}
                  {i === 0 && " · Lead traveller"}
                </small>
              </span>
              {done ? (
                <em className="is-done">
                  <CircleCheck size={16} /> Complete
                </em>
              ) : (
                <em>{showAll ? "Needs details" : "Add details"}</em>
              )}
              <ChevronDown size={18} className="tv-chev" />
            </button>
            {isOpen && (
              <div className="tv-form" id={`${id}-form`}>
                <fieldset className={`tv-titles ${error("title") ? "has-error" : ""}`}>
                  <legend>Title</legend>
                  <div>
                    {TITLES[t.type].map((title, n) => (
                      <label key={title}>
                        <input type="radio" id={n ? undefined : `${id}-title`} name={`${id}-title`} checked={t.title === title} onChange={() => set("title", title)} />
                        <span>{title}</span>
                      </label>
                    ))}
                  </div>
                  {error("title") && <small role="alert">{error("title")}</small>}
                </fieldset>
                <div className="bf26-form-grid">
                  <TextField id={`${id}-firstName`} label="First and middle name" hint="Exactly as on the passport" icon={User} autoComplete={i ? "off" : "given-name"} maxLength={60} {...bind("firstName")} />
                  <TextField id={`${id}-lastName`} label="Last name (family name)" hint="Only one name? Type it in both boxes" icon={User} autoComplete={i ? "off" : "family-name"} maxLength={60} {...bind("lastName")} />
                  <BirthDate id={`${id}-born`} value={t.born} onChange={(v) => set("born", v)} onBlur={() => seen("born")} error={error("born")} />
                  <PickField
                    id={`${id}-nationality`}
                    label="Nationality"
                    icon={Globe}
                    placeholder="Choose a country"
                    search="Search countries"
                    popular={POPULAR}
                    options={countries}
                    value={t.nationality}
                    onChange={(v) => set("nationality", v)}
                    onBlur={() => seen("nationality")}
                    error={error("nationality")}
                  />
                  {t.type !== "infant" && (
                    <TextField id={`${id}-loyalty`} label="Frequent flyer number (optional)" icon={Star} placeholder="For example, Enrich or Etihad Guest" autoComplete="off" maxLength={30} value={t.loyalty} onChange={(e) => set("loyalty", e.target.value)} />
                  )}
                </div>
                {i < value.length - 1 && (
                  <button type="button" className="tv-next" onClick={() => onOpen(i + 1)}>
                    Next traveller
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
