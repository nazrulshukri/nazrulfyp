// Real prices for each day in the calendar. One search covers about four
// months and is shared by everyone for a day, so months are only asked for
// when someone looks at them.
import { useCallback, useEffect, useMemo, useState } from "react";
import { API_BASE } from "./apiConfig";
import { authHeaders } from "./adminAccess";
import { convert } from "./currency";
import { dateLocale, t } from "./i18n";

const routes = new Map(); // "KUL-LHR|Economy" -> { prices, until, error, waiting }
const EMPTY = { prices: {} };

const monthOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

async function ask(body) {
  const res = await fetch(`${API_BASE}/compare/calendar`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message), { status: res.status });
  return data;
}

/** Loads `months` ("2027-01") for a route, one search at a time. `changed` is called after each step. */
async function load(key, route, months, changed) {
  const saved = routes.get(key) || EMPTY;
  if (saved.waiting || Date.now() - (saved.failedAt || 0) < 60_000) return;
  let now = { ...saved, error: null };
  const put = (patch) => {
    now = { ...now, ...patch };
    routes.set(key, now);
    changed();
  };
  for (const month of months) {
    if (now.until && month <= now.until.slice(0, 7)) continue;
    put({ waiting: true });
    try {
      const d = await ask({ ...route, month });
      put({ prices: { ...now.prices, ...d.prices }, until: d.until });
    } catch (e) {
      // 503: prices aren't switched on; 400: too far ahead. Neither needs a message.
      put({ error: e.status === 429 ? e.message : " ", failedAt: Date.now() });
      break;
    }
  }
  put({ waiting: false });
}

/** Day prices for { from, to, cabin }, and the way back. `show(which, date)` loads the two months on screen. */
export function useFareCalendar({ from, to, cabin }, on = true) {
  const [, redraw] = useState(0);
  const signedIn = Boolean(localStorage.getItem("token"));
  const ready = on && Boolean(from && to && from !== to);
  const show = useCallback(
    (which, date) => {
      if (!ready || !signedIn) return;
      const route = which === "end" ? { from: to, to: from, cabin } : { from, to, cabin };
      const next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
      load(`${route.from}-${route.to}|${cabin}`, route, [monthOf(date), monthOf(next)], () => redraw((n) => n + 1));
    },
    [ready, signedIn, from, to, cabin],
  );
  if (!ready) return null;
  const read = (a, b) => routes.get(`${a}-${b}|${cabin}`) || EMPTY;
  return { start: { ...read(from, to), route: `${from} → ${to}` }, end: { ...read(to, from), route: `${to} → ${from}` }, show, signedIn };
}

/** Day prices we already have, for free. Never uses a search. */
export function useKnownFares({ from, to, cabin, date }, on) {
  const [got, setGot] = useState({});
  const month = String(date || "").slice(0, 7);
  const key = [from, to, cabin, month].join("|");
  useEffect(() => {
    if (!on || !from || !to || !month) return undefined;
    let current = true;
    ask({ from, to, cabin, month, peek: true })
      .then((d) => current && setGot({ key, prices: d.prices }))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [on, key, from, to, cabin, month]);
  return useMemo(() => (got.key === key ? got.prices : {}), [got, key]);
}

/** A price short enough for a calendar day, in the visitor's currency: "1,062", "14.5K", "3.9M". */
export function dayPrice(myr) {
  const n = Math.round(convert(myr));
  return n < 10_000 ? n.toLocaleString(dateLocale()) : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** The dates among `shown` that cost within 5% of the cheapest one. */
export function cheapDays(prices, shown) {
  const priced = shown.filter((d) => prices[d]);
  if (priced.length < 2) return new Set();
  const low = Math.min(...priced.map((d) => prices[d]));
  return new Set(priced.filter((d) => prices[d] <= low * 1.05));
}

export const fareNote = (fares, which) => {
  const side = fares[which];
  if (!fares.signedIn) return t("Sign in to see a price on each day.");
  if (side.waiting) return t("Getting real prices for each day…");
  if (side.error) return side.error.trim();
  return Object.keys(side.prices).length ? `${side.route} · ${t("cheapest real price per adult, one way")}` : "";
};
