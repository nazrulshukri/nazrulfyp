import { airportByCode } from "./airports";

// Weather at an airport at one local time, from Open-Meteo (no key needed).
// The visitor's browser asks directly: its free limit is per IP address, and
// our host shares addresses with many other sites.
const FORECAST = "https://api.open-meteo.com/v1/forecast";
const PAST = "https://archive-api.open-meteo.com/v1/archive";
const FORECAST_DAYS = 15;
const YEARS = 3;
const WET_MM = 1; // a day with at least this much counts as rainy

/** Weather codes (WMO) as an icon name and words. */
export function skyFor(code) {
  if (code <= 1) return ["clear", "Clear sky"];
  if (code === 2) return ["partly", "Partly cloudy"];
  if (code === 3) return ["cloudy", "Cloudy"];
  if (code === 45 || code === 48) return ["fog", "Fog"];
  if (code >= 95) return ["storm", "Thunderstorm"];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["snow", "Snow"];
  if (code <= 57 || code === 61 || code === 80) return ["rain", "Light rain"];
  return ["rain", "Rain"];
}

const shift = (day, days, years = 0) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - years);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// The free service refuses many questions at once (a return trip asks 12), so
// they wait their turn, and a refused one is tried again a little later.
const AT_ONCE = 3;
const waiting = [];
let busy = 0;
async function inTurn(work) {
  if (busy >= AT_ONCE) await new Promise((go) => waiting.push(go));
  else busy += 1;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else busy -= 1;
  }
}
async function polite(url) {
  for (let tries = 0; ; tries += 1) {
    const res = await fetch(url);
    if (res.status !== 429 || tries === 2) return res;
    await new Promise((r) => setTimeout(r, 1000 * (tries + 1)));
  }
}

async function ask(base, place, params) {
  const query = new URLSearchParams({ latitude: place.lat, longitude: place.lon, timezone: "auto", ...params });
  const res = await inTurn(() => polite(`${base}?${query}`));
  if (res.status === 400) return null; // outside the dates it covers
  if (!res.ok) throw new Error("weather");
  return (await res.json()).hourly;
}

async function forecast(place, day, hour) {
  const at = `${day}T${hour}:00`;
  const h = await ask(FORECAST, place, { hourly: "temperature_2m,weather_code,precipitation_probability,is_day", start_hour: at, end_hour: at });
  if (!h || h.temperature_2m?.[0] == null || h.weather_code?.[0] == null) return null;
  const [icon, words] = skyFor(h.weather_code[0]);
  return { kind: "forecast", temp: Math.round(h.temperature_2m[0]), icon, words, rain: h.precipitation_probability?.[0] ?? null, night: h.is_day?.[0] === 0 };
}

/** What the week around this date was like, at this hour, in the last few years. */
export function usualFrom(years, hour) {
  const temps = [];
  const clouds = [];
  let night = 0;
  let wet = 0;
  let days = 0;
  years.filter(Boolean).forEach((h) => {
    const rain = {};
    h.time.forEach((time, i) => {
      const [day, clock] = time.split("T");
      if (h.precipitation[i] != null) rain[day] = (rain[day] || 0) + h.precipitation[i];
      if (clock.slice(0, 2) !== hour || h.temperature_2m[i] == null) return;
      temps.push(h.temperature_2m[i]);
      clouds.push(h.cloud_cover[i] ?? 50);
      if (h.is_day[i] === 0) night += 1;
    });
    const totals = Object.values(rain);
    days += totals.length;
    wet += totals.filter((mm) => mm >= WET_MM).length;
  });
  if (!temps.length || !days) return null;
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const wetDays = Math.round((wet / days) * 7);
  const cloud = mean(clouds);
  return {
    kind: "usual",
    temp: Math.round(mean(temps)) + 0, // no "-0"
    icon: wetDays >= 4 ? "rain" : cloud < 35 ? "clear" : cloud < 70 ? "partly" : "cloudy",
    wetDays,
    night: night > temps.length / 2,
  };
}

async function usual(place, day, hour) {
  const years = await Promise.all(
    Array.from({ length: YEARS }, (_, i) =>
      ask(PAST, place, { hourly: "temperature_2m,cloud_cover,precipitation,is_day", start_date: shift(day, -3, i + 1), end_date: shift(day, 3, i + 1) }),
    ),
  );
  return usualFrom(years, hour);
}

const known = new Map();

/** Weather for `code` at local time `at` ("2027-01-24T18:25"). Null when there is none to show. */
export function weatherAt(code, at, today = new Date().toISOString().slice(0, 10)) {
  const place = airportByCode(code);
  const [, day, hour] = /^(\d{4}-\d{2}-\d{2})[T ](\d{2})/.exec(at || "") || [];
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) || !day) return Promise.resolve(null);
  const ahead = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
  if (ahead < -1) return Promise.resolve(null); // already flown
  const key = `${code}:${day}T${hour}`;
  if (!known.has(key)) {
    const answer = (async () => (ahead <= FORECAST_DAYS && (await forecast(place, day, hour))) || (await usual(place, day, hour)))();
    answer.catch(() => known.delete(key)); // try again next time
    known.set(key, answer);
  }
  return known.get(key);
}
