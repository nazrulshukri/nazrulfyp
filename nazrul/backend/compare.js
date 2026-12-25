// Compares real prices from many booking sites for travellers.
//   GET  /compare/status          { live }: whether real prices are switched on
//   POST /compare/flights         flights { from, to, date, returnDate?, cabin, adults, children, infants }.
//                                 With returnDate, prices are for a return ticket.
//   POST /compare/flights/returns the ways back that go with one of those flights
//   POST /compare/flights/sellers which sites sell one of those flights, with prices
//   POST /compare/calendar        cheapest one-way price per day { from, to, cabin, month, peek }
//   POST /compare/hotels          hotels { city, checkIn, checkOut, adults, stars, features }
//   POST /compare/hotels/sellers  which sites sell one of those hotels, with prices
// Prices come from Google Flights and Google Hotels through SerpApi. Every
// lookup is kept for 3 hours, so the same search is only paid for once, and the
// monthly limit is shared with the admin price monitor (priceWatch.js).
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const { readUser, roleFor } = require("./authz");
const { apiKey, serpapi, takeSearch } = require("./priceWatch");

const KEEP_MS = 3 * 3600_000;
const USER_DAILY = Math.max(1, Number(process.env.COMPARE_DAILY_PER_USER) || 12);
// Visitors who aren't signed in get a few new searches a day, and all of them
// together at most this many a month, so they can't use up everyone's searches.
const setting = (name, fallback) => (/^\d+$/.test(process.env[name] || "") ? Number(process.env[name]) : fallback);
const GUEST_DAILY = setting("COMPARE_DAILY_PER_GUEST", 10);
const GUESTS_MONTHLY = setting("COMPARE_MONTHLY_GUESTS", 120);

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
const logoUrl = (v) => (/^https:\/\/www\.gstatic\.com\/flights\/airline_logos\//.test(String(v || "")) ? String(v).slice(0, 200) : undefined);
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

/** Counts one search. False when `limit` is reached. */
async function countOne(_id, limit, keepDays) {
  await LookupUse.updateOne({ _id }, { $setOnInsert: { used: 0, expires: new Date(Date.now() + keepDays * 86400_000) } }, { upsert: true }).catch((e) => {
    if (e.code !== 11000) throw e;
  });
  return Boolean(await LookupUse.findOneAndUpdate({ _id, used: { $lt: limit } }, { $inc: { used: 1 } }));
}

async function countForUser(user) {
  const today = new Date().toISOString().slice(0, 10);
  if (user.guest) {
    if (!(await countOne(`${user.guest}:${today}`, GUEST_DAILY, 2))) throw new Refused(429, "You've used today's free price searches. Sign in to get more.");
    if (!(await countOne(`guests:${today.slice(0, 7)}`, GUESTS_MONTHLY, 40))) throw new Refused(429, "Please sign in to see new real prices.");
    return;
  }
  if (await roleFor(user.email)) return; // admins only share the monthly limit
  if (!(await countOne(`${user.id || user.email}:${today}`, USER_DAILY, 2))) throw new Refused(429, "You've used today's price searches. Please come back tomorrow.");
}

/** Signed-in traveller, or a visitor known only by a scrambled address (never the address itself). */
function whoAsks(req, res, next) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  req.user = readUser(req) || { guest: `guest:${crypto.createHmac("sha256", process.env.JWT_SECRET || "guest").update(ip).digest("hex").slice(0, 24)}` };
  next();
}

// Two people asking for the same thing at once share one search.
const running = new Map();
async function lookup(key, user, params, read, keep = KEEP_MS) {
  const saved = await Lookup.findOne({ _id: key, expires: { $gt: new Date() } }).lean();
  if (saved) return saved;
  if (!apiKey()) throw new Refused(503, "Real prices aren't switched on yet.");
  if (!running.has(key)) {
    running.set(
      key,
      (async () => {
        await countForUser(user);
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
        const doc = { data: found.data, tokens: found.tokens || {}, at: new Date(), expires: new Date(Date.now() + keep) };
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
    // On a return ticket the way out only leads to the ways back; those can be booked.
    if (f.booking_token || f.departure_token) tokens[Buffer.from(id).toString("base64url")] = String(f.booking_token || f.departure_token);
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
      legs: legs.map((l) => ({
        airline: clip(l.airline, 60),
        no: clip(l.flight_number, 12),
        logo: logoUrl(l.airline_logo),
        plane: clip(l.airplane, 40) || undefined,
        by: clip(l.plane_and_crew_by, 60) || undefined,
        minutes: num(l.duration),
        departs: clip(l.departure_airport && l.departure_airport.time, 20),
        from: clip(l.departure_airport && l.departure_airport.id, 4),
        fromName: clip(l.departure_airport && l.departure_airport.name, 80),
        arrives: clip(l.arrival_airport && l.arrival_airport.time, 20),
        to: clip(l.arrival_airport && l.arrival_airport.id, 4),
        toName: clip(l.arrival_airport && l.arrival_airport.name, 80),
      })),
      waits: (f.layovers || []).map((l) => ({ minutes: num(l.duration), overnight: Boolean(l.overnight) })),
      co2: f.carbon_emissions && Number.isInteger(f.carbon_emissions.difference_percent) ? f.carbon_emissions.difference_percent : undefined,
      bags: (Array.isArray(f.extensions) ? f.extensions : []).filter((x) => /bag|carry/i.test(x)).slice(0, 3).map((x) => clip(x, 60)),
      sellers: Boolean(f.booking_token),
      returns: !f.booking_token && Boolean(f.departure_token),
    });
  }
  if (!offers.length) throw new Refused(404, "No flights with a price were found for that date.");
  offers.sort((a, b) => a.price - b.price);
  return { data: { offers: offers.slice(0, 150), link: googleUrl(body.search_metadata && body.search_metadata.google_flights_url) }, tokens };
}

/** Where a seller's own page opens: Google passes the traveller on, usually from a form it has signed. */
function sellerPage(request) {
  const url = request && googleUrl(request.url);
  if (!url || !url.startsWith("https://www.google.com/travel/clk")) return {};
  if (!request.post_data) return { link: url };
  const form = String(request.post_data);
  return form.length <= 8000 && /^[\w%=&.+~*-]+$/.test(form) ? { go: { url, form } } : {};
}

function readFlightSellers(body) {
  const best = new Map();
  for (const o of body.booking_options || []) {
    // Two separate tickets, one each way: the price is both together.
    const two = o.separate_tickets && o.departing && o.returning && num(o.departing.price) && num(o.returning.price);
    const s = two ? { ...o.departing, book_with: [...new Set([o.departing.book_with, o.returning.book_with])].join(" + "), price: num(o.departing.price) + num(o.returning.price), option_title: "Two separate tickets", booking_request: undefined } : o.together;
    const price = s && num(s.price);
    const name = s && clip(s.book_with, 60);
    if (!price || !name || (best.has(name) && best.get(name).price <= price)) continue;
    best.set(name, { name, price, official: Boolean(s.airline), note: clip(s.option_title, 60) || undefined, bags: (Array.isArray(s.baggage_prices) ? s.baggage_prices : []).slice(0, 3).map((x) => clip(x, 60)), ...sellerPage(s.booking_request) });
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

function routeOf(b) {
  const from = String(b.from || "").toUpperCase();
  const to = String(b.to || "").toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw new Refused(400, "Choose both airports from the list.");
  if (from === to) throw new Refused(400, "Choose two different airports.");
  const cabin = b.cabin === undefined ? "Economy" : b.cabin;
  if (typeof cabin !== "string" || !Object.prototype.hasOwnProperty.call(CABINS, cabin)) throw new Refused(400, "Choose a cabin from the list.");
  return { from, to, cabin };
}

// One calendar search gives a price for every day, so four months are asked
// for at once and shared by everyone for a day.
const CALENDAR_MONTHS = 4;
const isoDay = (time) => new Date(time).toISOString().slice(0, 10);

function calendarSearch(b) {
  const { from, to, cabin } = routeOf(b);
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(typeof b.month === "string" ? b.month : "");
  if (!m) throw new Refused(400, "Choose a month.");
  const now = new Date();
  const months = (Number(m[1]) - now.getUTCFullYear()) * 12 + Number(m[2]) - 1 - now.getUTCMonth();
  const ahead = months === -1 ? 0 : months; // last month in time zones behind ours
  if (ahead < 0 || ahead > 11) throw new Refused(400, "Prices only go about 11 months ahead.");
  const first = now.getUTCMonth() + Math.floor(ahead / CALENDAR_MONTHS) * CALENDAR_MONTHS;
  const start = isoDay(Math.max(Date.now(), Date.UTC(now.getUTCFullYear(), first, 1)));
  const end = isoDay(Math.min(Date.now() + 330 * 86400_000, Date.UTC(now.getUTCFullYear(), first + CALENDAR_MONTHS, 0)));
  if (start > end) throw new Refused(400, "Prices only go about 11 months ahead.");
  return {
    key: `calendar:${from}-${to}:${CABINS[cabin]}:${end.slice(0, 7)}`,
    end,
    params: { engine: "google_flights_calendar", type: "2", departure_id: from, arrival_id: to, date_range_start: start, date_range_end: end, travel_class: CABINS[cabin], adults: "1" },
  };
}

const readCalendar = (end) => (body) => {
  const prices = {};
  for (const p of body.prices || []) if (/^\d{4}-\d{2}-\d{2}$/.test(p.outbound_date) && num(p.price)) prices[p.outbound_date] = num(p.price);
  if (!Object.keys(prices).length) throw new Refused(404, "No prices were found for these months.");
  return { data: { prices, until: end } };
};

function flightSearch(b) {
  const { from, to, cabin } = routeOf(b);
  const date = dateOf(b.date, "a date");
  const back = b.returnDate === undefined ? null : dateOf(b.returnDate, "a return date");
  if (back && back < date) throw new Refused(400, "The return date must be after the first flight.");
  const adults = headcount(b.adults, 1);
  const children = headcount(b.children, 0);
  const infants = headcount(b.infants, 0);
  if (adults < 1 || adults + children + infants > 9) throw new Refused(400, "Choose 1 to 9 travellers, with at least 1 adult.");
  if (infants > adults) throw new Refused(400, "Each infant needs an adult's lap.");
  const party = { adults: String(adults), ...(children ? { children: String(children) } : {}), ...(infants ? { infants_on_lap: String(infants) } : {}) };
  return {
    key: `flight2:${from}-${to}:${date}${back ? `~${back}` : ""}:${CABINS[cabin]}:${adults}-${children}-${infants}`,
    params: { engine: "google_flights", type: back ? "1" : "2", departure_id: from, arrival_id: to, outbound_date: date, ...(back ? { return_date: back } : {}), ...party, travel_class: CABINS[cabin], show_hidden: "true" },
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
router.use(whoAsks);
router.use((req, res, next) => (mongoose.connection.readyState === 1 ? next() : res.status(503).json({ message: "The database isn't connected." })));

router.post("/flights", wrap(async (req, res) => {
  const s = flightSearch(req.body || {});
  send(res, await lookup(s.key, req.user, s.params, readFlights));
}));

const tokenId = (id) => Buffer.from(clip(id, 80)).toString("base64url");

router.post("/flights/returns", wrap(async (req, res) => {
  const s = flightSearch(req.body || {});
  if (!s.params.return_date) throw new Refused(400, "Choose a return date.");
  const id = tokenId(req.body.id);
  const departure_token = await tokenFor(s.key, id);
  send(res, await lookup(`${s.key}:${id}:back`, req.user, { ...s.params, departure_token }, readFlights));
}));

router.post("/flights/sellers", wrap(async (req, res) => {
  const s = flightSearch(req.body || {});
  let id = tokenId(req.body.id);
  if (s.params.return_date) {
    s.key = `${s.key}:${id}:back`; // a return ticket is sold by its way back
    id = tokenId(req.body.backId);
  }
  const booking_token = await tokenFor(s.key, id);
  send(res, await lookup(`${s.key}:${id}`, req.user, { ...s.params, booking_token }, readFlightSellers));
}));

// `peek` only looks at prices we already have, so it never uses a search.
router.post("/calendar", wrap(async (req, res) => {
  const s = calendarSearch(req.body || {});
  if (req.body.peek) {
    const saved = await Lookup.findOne({ _id: s.key, expires: { $gt: new Date() } }).lean();
    return saved ? send(res, saved) : res.json({ prices: {}, until: s.end });
  }
  return send(res, await lookup(s.key, req.user, s.params, readCalendar(s.end), 24 * 3600_000));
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
