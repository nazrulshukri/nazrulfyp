// Seat maps from Duffel (duffel.com), the partner that can sell airline tickets.
//   POST /duffel/seats        { from, to, date, cabin, flights: ["WY 822", …] }
//                             -> { maps: { "WY 822": layout } , exact } or { maps: null }
//   GET  /admin/duffel        is the key set, and is it a test key?
//   POST /admin/duffel/check  one real test search, to prove the key works
// Only test keys are accepted: nothing here can book, hold or pay for a seat.
const express = require("express");
const { requireAdmin } = require("./authz");

const API = () => process.env.DUFFEL_URL || "https://api.duffel.com";
const raw = () => String(process.env.DUFFEL_ACCESS_TOKEN || "").trim();
const testKey = () => (/^duffel_test_/.test(raw()) ? raw() : "");
// The most seats across a real cabin of this kind. The test airline sends its
// Economy cabin whatever you ask for, and that must not be shown as Business.
const MOST_ACROSS = { economy: 12, premium_economy: 8, business: 8, first: 6 };
const CABINS = { Economy: "economy", "Premium Economy": "premium_economy", Business: "business", First: "first" };

async function duffel(path, body) {
  const res = await fetch(`${API()}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${testKey()}`,
      "Duffel-Version": "v2",
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify({ data: body }) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (json.errors || [])[0] || {};
    throw Object.assign(new Error(e.message || `Duffel answered ${res.status}`), { status: res.status });
  }
  return json.data;
}

const search = (from, to, date, cabin) =>
  duffel("/air/offer_requests?supplier_timeout=10000", {
    slices: [{ origin: from, destination: to, departure_date: date }],
    passengers: [{ type: "adult" }],
    cabin_class: cabin,
  }).then((d) => d.offers || []);

const flightKey = (v) => String(v || "").toUpperCase().replace(/\s+/g, "").replace(/^([A-Z0-9]{2})0+(?=\d)/, "$1");
const segmentsOf = (offer) => (offer.slices || []).flatMap((s) => s.segments || []);
const keyOf = (s) => flightKey(`${s.marketing_carrier?.iata_code || ""}${s.marketing_carrier_flight_number || ""}`);

/** Duffel's seat map as the small shape our cabin draws: { groups, rows: [{ n, exit, seats }] }. */
function layoutOf(map, cabinClass) {
  const seatsIn = (els) => (els || []).filter((e) => e.type === "seat" && /^\d{1,3}[A-Z]$/.test(e.designator || ""));
  const count = (c) => (c.rows || []).reduce((n, r) => n + (r.sections || []).reduce((m, s) => m + seatsIn(s.elements).length, 0), 0);
  const cabins = map.cabins || [];
  const cabin = cabins.find((c) => c.cabin_class === cabinClass) || [...cabins].sort((a, b) => count(b) - count(a))[0];
  if (!cabin) return null;
  if (cabinClass !== "economy" && cabin.cabin_class && cabin.cabin_class !== cabinClass) return null;
  const groups = [];
  const rows = [];
  let exit = false;
  for (const row of (cabin.rows || []).slice(0, 90)) {
    const sections = row.sections || [];
    if (sections.some((s) => (s.elements || []).some((e) => e.type === "exit_row"))) exit = true;
    const seats = {};
    let n = 0;
    sections.forEach((s, i) =>
      seatsIn(s.elements).forEach((e) => {
        const letter = e.designator.slice(-1);
        n = parseInt(e.designator, 10);
        (groups[i] = groups[i] || new Set()).add(letter);
        // A seat nobody can choose has no service to buy.
        seats[letter] = (e.available_services || []).length ? {} : { taken: true };
      }),
    );
    if (!n) continue;
    rows.push({ n, exit, seats });
    exit = false;
  }
  const shape = groups.filter(Boolean).map((g) => [...g].sort());
  const width = shape.reduce((n, g) => n + g.length, 0);
  return rows.length && width <= (MOST_ACROSS[cabinClass] || 12) ? { groups: shape, rows } : null;
}

async function seatMaps(from, to, date, cabin, flights) {
  const offers = await search(from, to, date, cabin);
  const wanted = flights.map(flightKey);
  const mapsOf = async (offer) => {
    try {
      return (await duffel(`/air/seat_maps?offer_id=${encodeURIComponent(offer.id)}`)) || [];
    } catch (error) {
      console.error("Seat map:", offer.owner?.iata_code, error.message);
      return []; // some airlines have no seat maps
    }
  };
  const same = offers.find((o) => segmentsOf(o).map(keyOf).join() === wanted.join());
  if (same) {
    const list = await mapsOf(same);
    const maps = {};
    segmentsOf(same).forEach((s, i) => {
      const map = list.find((m) => m.segment_id === s.id);
      const layout = map && layoutOf(map, cabin);
      if (layout) maps[flights[i]] = layout;
    });
    if (Object.keys(maps).length) return { maps, exact: true };
  }
  // The test airline (ZZ) always has seat maps, so the cabin can still be tried.
  const test = offers.find((o) => o.owner?.iata_code === "ZZ");
  const layout = test && (await mapsOf(test)).map((m) => layoutOf(m, cabin)).find(Boolean);
  return layout ? { maps: { "*": layout }, exact: false } : { maps: null };
}

// Kept for 10 minutes, so opening the seat map again costs nothing.
const kept = new Map();
const asks = new Map();
function tooMany(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const now = Date.now();
  if (asks.size > 2000) asks.clear();
  const mine = (asks.get(ip) || []).filter((t) => now - t < 600_000);
  asks.set(ip, [...mine, now]);
  return mine.length >= 20;
}

const duffelRouter = express.Router();
duffelRouter.post("/seats", async (req, res) => {
  const { from, to, date, cabin = "Economy", flights } = req.body || {};
  const code = /^[A-Z]{3}$/;
  if (!code.test(from) || !code.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !CABINS[cabin] || !Array.isArray(flights) || !flights.length || flights.length > 6 || !flights.every((f) => /^[A-Z0-9]{2} ?\d{1,4}$/.test(f))) {
    return res.status(400).json({ message: "Choose a flight first." });
  }
  if (!testKey()) return res.json({ maps: null });
  const key = [from, to, date, cabin, ...flights].join("|");
  const saved = kept.get(key);
  if (saved && saved.until > Date.now()) return res.json(saved.data);
  if (tooMany(req)) return res.status(429).json({ message: "Please wait a few minutes before opening more seat maps." });
  try {
    const data = await seatMaps(from, to, date, CABINS[cabin], flights);
    if (kept.size > 200) kept.clear();
    kept.set(key, { data, until: Date.now() + 600_000 });
    return res.json(data);
  } catch (error) {
    console.error("Seat map:", error.message);
    return res.json({ maps: null }); // the page shows an example cabin instead
  }
});

const duffelAdminRouter = express.Router();
duffelAdminRouter.use(requireAdmin);
duffelAdminRouter.get("/", (req, res) => res.json({ set: Boolean(raw()), test: Boolean(testKey()) }));
duffelAdminRouter.post("/check", async (req, res) => {
  if (!testKey()) return res.status(400).json({ message: "Add your Duffel test key first." });
  try {
    const date = new Date(Date.now() + 45 * 86400_000).toISOString().slice(0, 10);
    const offers = await search("LHR", "JFK", date, "economy");
    const zz = offers.find((o) => o.owner?.iata_code === "ZZ");
    const maps = zz ? (await duffel(`/air/seat_maps?offer_id=${encodeURIComponent(zz.id)}`)) || [] : [];
    const layout = maps.map((m) => layoutOf(m, "economy")).find(Boolean);
    return res.json({
      offers: offers.length,
      airlines: [...new Set(offers.map((o) => o.owner?.name).filter(Boolean))].slice(0, 12),
      seats: layout ? layout.rows.reduce((n, r) => n + Object.keys(r.seats).length, 0) : 0,
    });
  } catch (error) {
    console.error("Duffel check:", error.message);
    return res.status(502).json({ message: error.status === 401 ? "Duffel didn't accept the key. Create a new test key and paste it again." : `Duffel said: ${String(error.message).slice(0, 160)}` });
  }
});

module.exports = { duffelRouter, duffelAdminRouter, layoutOf };
