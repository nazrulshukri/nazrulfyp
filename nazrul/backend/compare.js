// Compares real prices from many booking sites for travellers.
//   GET  /compare/status          { live }: whether real prices are switched on
//   POST /compare/flights         one-way flights { from, to, date, cabin, adults, children, infants }
//   POST /compare/flights/sellers which sites sell one of those flights, with prices
//   POST /compare/hotels          hotels { city, checkIn, checkOut, adults, stars, features }
//   POST /compare/hotels/sellers  which sites sell one of those hotels, with prices
// Prices come from Google Flights and Google Hotels through SerpApi. Every
// lookup is kept for 3 hours, so the same search is only paid for once, and the
// monthly limit is shared with the admin price monitor (priceWatch.js).
const express = require("express");
const mongoose = require("mongoose");
const { requireUser } = require("./authz");
const { apiKey, serpapi, takeSearch } = require("./priceWatch");

const KEEP_MS = 3 * 3600_000;
const USER_DAILY = Math.max(1, Number(process.env.COMPARE_DAILY_PER_USER) || 12);

const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
const Lookup = model(
  "PriceLookup",
  new mongoose.Schema({
    _id: String,
    data: mongoose.Schema.Types.Mixed, // sent to the traveller
    tokens: mongoose.Schema.Types.Mixed, // offer id -> SerpApi token, never sent
    at: Date,
    expires: { type: Date, index: { expires: 0 } },
  }, { minimize: false }),
);
const LookupUse = model(
  "PriceLookupUse",
  new mongoose.Schema({ _id: String, used: { type: Number, default: 0 }, expires: { type: Date, index: { expires: 0 } } }),
);

class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const clip = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const num = (v) => (Number(v) > 0 ? Number(v) : null);
const https = (v) => (/^https:\/\//i.test(String(v || "")) ? String(v).slice(0, 4000) : undefined);
const googleUrl = (v) => (/^https:\/\/www\.google\.com\//.test(String(v || "")) ? String(v).slice(0, 4000) : undefined);

function dateOf(value, name) {
  const s = String(value || "");
  const at = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null;
  if (!at || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== s) throw new Refused(400, `Choose ${name}.`);
  const days = (at - Date.now()) / 86400_000;
  if (days < -1.6) throw new Refused(400, "That date has passed. Choose a later one.");
  if (days > 330) throw new Refused(400, "Prices only go about 11 months ahead. Choose an earlier date.");
  return s;
}

async function countForUser(id) {
  const _id = `${id}:${new Date().toISOString().slice(0, 10)}`;
  await LookupUse.updateOne({ _id }, { $setOnInsert: { used: 0, expires: new Date(Date.now() + 48 * 3600_000) } }, { upsert: true }).catch((e) => {
    if (e.code !== 11000) throw e;
  });
  const row = await LookupUse.findOneAndUpdate({ _id, used: { $lt: USER_DAILY } }, { $inc: { used: 1 } });
  if (!row) throw new Refused(429, "You've used today's price searches. Please come back tomorrow.");
}

// Two people asking for the same thing at once share one search.
const running = new Map();
async function lookup(key, user, params, read) {
  const saved = await Lookup.findOne({ _id: key, expires: { $gt: new Date() } }).lean();
  if (saved) return saved;
  if (!apiKey()) throw new Refused(503, "Real prices aren't switched on yet.");
  if (!running.has(key)) {
    running.set(
      key,
      (async () => {
        await countForUser(user.id || user.email);
        if (!(await takeSearch())) throw new Refused(429, "This month's price searches are used up. They start again on the 1st.");
        let body;
        try {
          body = await serpapi(params);
        } catch (error) {
          // Messages about our key are for admins, not travellers.
          console.error("Price lookup:", error.message);
          throw new Refused(502, /^No /.test(error.message) ? "No prices found for that search. Try another date." : "The price service isn't answering. Please try again later.");
        }
        const found = read(body);
        const doc = { data: found.data, tokens: found.tokens || {}, at: new Date(), expires: new Date(Date.now() + KEEP_MS) };
        await Lookup.updateOne({ _id: key }, { $set: doc }, { upsert: true });
        return { _id: key, ...doc };
      })().finally(() => running.delete(key)),
    );
  }
  return running.get(key);
}

/** Google Flights list → offers. The id is the flight numbers, so it is stable. */
function readFlights(body) {
  const tokens = {};
  const offers = [];
  for (const f of [...(body.best_flights || []), ...(body.other_flights || [])]) {
    const legs = f.flights || [];
    const price = num(f.price);
    if (!price || !legs.length) continue;
    const id = clip(legs.map((l) => l.flight_number).join("+"), 80);
    if (!id || offers.some((o) => o.id === id)) continue;
    const first = legs[0].departure_airport || {};
    const last = legs[legs.length - 1].arrival_airport || {};
    if (f.booking_token) tokens[Buffer.from(id).toString("base64url")] = String(f.booking_token);
    offers.push({
      id,
      price,
      airlines: [...new Set(legs.map((l) => clip(l.airline, 60)).filter(Boolean))],
      departs: clip(first.time, 20),
      arrives: clip(last.time, 20),
      from: clip(first.id, 4),
      to: clip(last.id, 4),
      minutes: num(f.total_duration),
      stops: legs.length - 1,
      via: (f.layovers || []).map((l) => clip(l.id, 4)).filter(Boolean),
      sellers: Boolean(f.booking_token),
    });
  }
  if (!offers.length) throw new Refused(404, "No flights with a price were found for that date.");
  offers.sort((a, b) => a.price - b.price);
  return { data: { offers: offers.slice(0, 40), link: googleUrl(body.search_metadata && body.search_metadata.google_flights_url) }, tokens };
}

function readFlightSellers(body) {
  const best = new Map();
  for (const o of body.booking_options || []) {
    const s = o.together;
    const price = s && num(s.price);
    const name = s && clip(s.book_with, 60);
    if (!price || !name || (best.has(name) && best.get(name).price <= price)) continue;
    best.set(name, { name, price, official: Boolean(s.airline), note: clip(s.option_title, 60) || undefined });
  }
  const sellers = [...best.values()].sort((a, b) => a.price - b.price).slice(0, 20);
  if (!sellers.length) throw new Refused(404, "No site shows a price for this flight right now.");
  return { data: { sellers, link: googleUrl(body.search_metadata && body.search_metadata.google_flights_url) } };
}

const nightsBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400_000);

const readHotels = (nights) => (body) => {
  const tokens = {};
  const offers = [];
  for (const p of body.properties || []) {
    const perNight = num(p.rate_per_night && p.rate_per_night.extracted_lowest);
    const total = num(p.total_rate && p.total_rate.extracted_lowest) || (perNight && perNight * nights);
    const name = clip(p.name, 120);
    if (!total || !name) continue;
    const id = `h${offers.length}`;
    if (p.property_token) tokens[id] = String(p.property_token);
    offers.push({
      id,
      name,
      price: total,
      perNight: perNight || Math.round(total / nights),
      rating: num(p.overall_rating) && Math.round(p.overall_rating * 10) / 10,
      reviews: num(p.reviews) || 0,
      stars: num(p.extracted_hotel_class) || undefined,
      has: (Array.isArray(p.amenities) ? p.amenities : []).slice(0, 5).map((a) => clip(a, 30)).filter(Boolean),
      image: https(p.images && p.images[0] && p.images[0].thumbnail),
      site: clip(p.prices && p.prices[0] && p.prices[0].source, 60) || undefined,
      sellers: Boolean(p.property_token),
    });
  }
  if (!offers.length) throw new Refused(404, "No hotels with a price were found for those dates.");
  offers.sort((a, b) => a.price - b.price);
  return { data: { offers, nights }, tokens };
};

const readHotelSellers = (nights) => (body) => {
  const best = new Map();
  for (const p of [...(body.prices || []), ...(body.featured_prices || [])]) {
    const perNight = num(p.rate_per_night && p.rate_per_night.extracted_lowest);
    const price = num(p.total_rate && p.total_rate.extracted_lowest) || (perNight && perNight * nights);
    const name = clip(p.source, 60);
    if (!price || !name || (best.has(name) && best.get(name).price <= price)) continue;
    best.set(name, { name, price, official: Boolean(p.official), freeCancel: Boolean(p.free_cancellation), link: https(p.link) });
  }
  const sellers = [...best.values()].sort((a, b) => a.price - b.price).slice(0, 20);
  if (!sellers.length) throw new Refused(404, "No site shows a price for this hotel right now.");
  return { data: { sellers, link: https(body.link) } };
};

// Google Flights numbers for the cabins the site offers (src/lib/cabins.js).
const CABINS = { Economy: "1", "Premium Economy": "2", Business: "3", First: "4" };

function flightSearch(b) {
  const from = String(b.from || "").toUpperCase();
  const to = String(b.to || "").toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw new Refused(400, "Choose both airports from the list.");
  if (from === to) throw new Refused(400, "Choose two different airports.");
  const date = dateOf(b.date, "a date");
  const cabin = b.cabin === undefined ? "Economy" : b.cabin;
  if (typeof cabin !== "string" || !Object.prototype.hasOwnProperty.call(CABINS, cabin)) throw new Refused(400, "Choose a cabin from the list.");
  const adults = headcount(b.adults, 1);
  const children = headcount(b.children, 0);
  const infants = headcount(b.infants, 0);
  if (adults < 1 || adults + children + infants > 9) throw new Refused(400, "Choose 1 to 9 travellers, with at least 1 adult.");
  if (infants > adults) throw new Refused(400, "Each infant needs an adult's lap.");
  const party = { adults: String(adults), ...(children ? { children: String(children) } : {}), ...(infants ? { infants_on_lap: String(infants) } : {}) };
  return {
    key: `flight:${from}-${to}:${date}:${CABINS[cabin]}:${adults}-${children}-${infants}`,
    params: { engine: "google_flights", type: "2", departure_id: from, arrival_id: to, outbound_date: date, ...party, travel_class: CABINS[cabin] },
  };
}

function headcount(value, fallback) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 0 || value > 9) throw new Refused(400, "Choose 1 to 9 travellers, with at least 1 adult.");
  return value;
}

// Google Hotels numbers for the features the site offers (serpapi.com/google-hotels-amenities).
const FEATURES = { wifi: 35, pool: 6, breakfast: 9, beach: 11, spa: 10, gym: 7, parking: 1, family: 12, pets: 19, inclusive: 52 };

/** The chosen values from a list, checked, in a fixed order so equal searches share a price. */
function chosen(value, allowed, message) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > allowed.length || value.some((v) => !allowed.includes(v))) throw new Refused(400, message);
  return allowed.filter((v) => value.includes(v));
}

function hotelSearch(b) {
  const city = clip(b.city, 60);
  if (city.length < 2) throw new Refused(400, "Type a city first.");
  const checkIn = dateOf(b.checkIn, "a check-in date");
  const checkOut = dateOf(b.checkOut, "a check-out date");
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1 || nights > 30) throw new Refused(400, "Check-out must be 1 to 30 nights after check-in.");
  const adults = Math.min(6, Math.max(1, Math.round(Number(b.adults)) || 2));
  const stars = chosen(b.stars, [2, 3, 4, 5], "Choose stars from the list.");
  const features = chosen(b.features, Object.keys(FEATURES), "Choose features from the list.");
  return {
    key: `hotel:${city.toLowerCase()}:${checkIn}:${checkOut}:${adults}:${stars}:${features}`,
    nights,
    params: {
      engine: "google_hotels", check_in_date: checkIn, check_out_date: checkOut, adults: String(adults),
      ...(stars.length ? { hotel_class: stars.join() } : {}),
      ...(features.length ? { amenities: features.map((f) => FEATURES[f]).join() } : {}),
    },
    q: `Hotels in ${city}`,
  };
}

/** The saved search an offer belongs to, and that offer's token. */
async function tokenFor(key, id) {
  const saved = await Lookup.findOne({ _id: key, expires: { $gt: new Date() } }).lean();
  const token = saved && Object.prototype.hasOwnProperty.call(saved.tokens || {}, id) && saved.tokens[id];
  if (!token) throw new Refused(404, "These prices are out of date. Please search again.");
  return token;
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const send = (res, row) => res.json({ ...row.data, checkedAt: row.at });
const router = express.Router();

router.get("/status", (req, res) => res.json({ live: Boolean(apiKey()) }));
router.use(requireUser);
router.use((req, res, next) => (mongoose.connection.readyState === 1 ? next() : res.status(503).json({ message: "The database isn't connected." })));

router.post("/flights", wrap(async (req, res) => {
  const s = flightSearch(req.body || {});
  send(res, await lookup(s.key, req.user, s.params, readFlights));
}));

router.post("/flights/sellers", wrap(async (req, res) => {
  const s = flightSearch(req.body || {});
  const id = Buffer.from(clip(req.body.id, 80)).toString("base64url");
  const booking_token = await tokenFor(s.key, id);
  send(res, await lookup(`${s.key}:${id}`, req.user, { ...s.params, booking_token }, readFlightSellers));
}));

router.post("/hotels", wrap(async (req, res) => {
  const s = hotelSearch(req.body || {});
  send(res, await lookup(s.key, req.user, { ...s.params, q: s.q }, readHotels(s.nights)));
}));

router.post("/hotels/sellers", wrap(async (req, res) => {
  const s = hotelSearch(req.body || {});
  const id = clip(req.body.id, 10);
  const property_token = await tokenFor(s.key, id);
  send(res, await lookup(`${s.key}:${id}`, req.user, { ...s.params, q: s.q, property_token }, readHotelSellers(s.nights)));
}));

// eslint-disable-next-line no-unused-vars
router.use((error, req, res, next) => {
  if (!(error instanceof Refused)) console.error("Compare error:", error.message);
  if (!res.headersSent) res.status(error.status || 500).json({ message: error.status ? error.message : "Something went wrong. Please try again." });
});

module.exports = { compareRouter: router };
