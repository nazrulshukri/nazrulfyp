// Filters and labels for the real flights list. Times are local to each
// airport ("2027-01-24 21:40"), so they are read as text, never converted.
export const clock = (time) => (/\d{1,2}:\d{2}/.exec(time || "") || [""])[0].padStart(5, "0");
export const hourOf = (time) => Number(clock(time).slice(0, 2)) || 0;

/** How many days after leaving the plane lands: 0, 1, 2 (or -1 across the date line). */
export function daysLater(departs, arrives) {
  const [a, b] = [departs, arrives].map((v) => Date.parse(`${String(v || "").slice(0, 10)}T00:00:00Z`));
  return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.round((b - a) / 86400_000);
}

/** 0 = direct, 1 = one stop, 2 = two or more. */
export const stopGroup = (o) => Math.min(2, o.stops || 0);

/** The lowest price for each value `of(offer)` gives (one value or a list): Map(value → price). */
export function lowestBy(offers, of) {
  const map = new Map();
  for (const o of offers) for (const v of [].concat(of(o))) map.set(v, Math.min(map.get(v) ?? Infinity, o.price));
  return map;
}

/** Nothing chosen in a group means anything goes. `slots` are functions of the departure hour. */
export function filterFlights(offers, { stops = [], airlines = [], slots = [], maxMinutes = null }) {
  return offers.filter(
    (o) =>
      (!stops.length || stops.includes(stopGroup(o))) &&
      (!airlines.length || o.airlines.some((a) => airlines.includes(a))) &&
      (!slots.length || slots.some((fits) => fits(hourOf(o.departs)))) &&
      (maxMinutes === null || !o.minutes || o.minutes <= maxMinutes),
  );
}
