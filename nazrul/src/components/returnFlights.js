import React, { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney } from "../lib/bookingStorage";
import { post } from "../lib/compareApi";
import { t } from "../lib/i18n";
import { clock, daysLater } from "../lib/liveFlights";
import { minutesToLabel } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";

export const STOPS = ["Direct", "1 stop", "2+ stops"];
const money = (n) => formatMoney(n).replace(".00", "");

/**
 * The ways back for each way out of a return search: [by flight id, load(id)].
 * An entry is { offers }, { error }, or {} while it loads. Each one is a paid
 * search, so only `first` loads by itself.
 */
export function useReturns(search, first) {
  const [backs, setBacks] = useState({});
  const asked = useRef(new Set());
  const load = useCallback(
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
  useEffect(() => {
    if (first) load(first);
  }, [first, load]);
  return [backs, load];
}

const BACKS = 5;

/** The ways back that go with a flight. Picking one changes the card's price. */
export function ReturnChoices({ options, chosen, onChoose }) {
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
