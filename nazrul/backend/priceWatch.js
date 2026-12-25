// Real price monitor for the admin dashboard.
//   GET    /admin/prices            watched routes and stays with their price history
//   POST   /admin/prices/watch      start watching a flight route, hotel city or train
//   DELETE /admin/prices/watch/:id  stop watching
//   POST   /admin/prices/check/:id  look the price up now (flights and hotels)
//   POST   /admin/prices/note/:id   save a price a person saw (trains have no price API)
//   GET    /prices/daily            called once a day by Vercel; checks the oldest few
// Live prices come from SerpApi (Google Flights and Google Hotels) and need
// SERPAPI_KEY. The free plan has 250 searches a month, so checks are counted
// and stop at SERPAPI_MONTHLY_LIMIT (240 unless set). Travellers comparing prices
// (compare.js) use the same limit, so the daily run stays small.
const express = require("express");
const mongoose = require("mongoose");
const { requireSuperAdmin } = require("./authz");

const HOUR = 3600_000;
const MIN_GAP = 6 * HOUR; // don't spend a search on a price this fresh
const DAILY = 3; // checks per daily run: about 90 a month, the rest is for travellers
const MAX_WATCHES = 40;
const DAYS_AHEAD = { flight: 30, hotel: 30 };

const WatchSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["flight", "hotel", "train"], required: true },
    key: { type: String, required: true, unique: true }, // flight:KUL-SIN, hotel:london, train:gombak-kota bharu
    from: String,
    to: String,
    label: { type: String, maxlength: 120 },
    checkedAt: Date,
    lastError: String,
  },
  { timestamps: true },
);
const CheckSchema = new mongoose.Schema({
  watch: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  at: { type: Date, default: Date.now },
  low: { type: Number, required: true }, // MYR
  high: Number,
  detail: String, // cheapest airline or hotel
  count: Number,
  travelDate: String,
  source: String,
});
const UsageSchema = new mongoose.Schema({ _id: String, used: { type: Number, default: 0 }, at: Date });
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
const Watch = model("PriceWatch", WatchSchema);
const Check = model("PriceCheck", CheckSchema);
const Usage = model("PriceUsage", UsageSchema);

const apiKey = () => (process.env.SERPAPI_KEY || "").trim();
const monthlyLimit = () => Math.max(0, Number(process.env.SERPAPI_MONTHLY_LIMIT) || 240);
const monthKey = () => `month:${new Date().toISOString().slice(0, 7)}`;
const isoDay = (offset) => new Date(Date.now() + offset * 24 * HOUR).toISOString().slice(0, 10);
const dbReady = () => mongoose.connection.readyState === 1;
const clip = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

// Counts the search before it is made, so two people clicking together can't
// go over the limit. Returns false when this month's searches are used up.
async function takeSearch() {
  const _id = monthKey();
  await Usage.updateOne({ _id }, { $setOnInsert: { used: 0 } }, { upsert: true }).catch((e) => {
    if (e.code !== 11000) throw e;
  });
  return Boolean(await Usage.findOneAndUpdate({ _id, used: { $lt: monthlyLimit() } }, { $inc: { used: 1 } }));
}

async function serpapi(params) {
  const base = process.env.SERPAPI_URL || "https://serpapi.com/search";
  const url = `${base}?${new URLSearchParams({ ...params, currency: "MYR", hl: "en", api_key: apiKey() })}`;
  let res;
  let body;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    body = await res.json();
  } catch {
    // The address contains the key, so the original error is never passed on.
    throw new Error("The price service didn't answer. Try again later.");
  }
  if (res.status === 401) throw new Error("SerpApi didn't accept SERPAPI_KEY. Check it in Vercel.");
  if (res.status === 429) throw new Error("SerpApi's free searches are used up for this month.");
  if (!res.ok || body.error) throw new Error("No prices found for this one right now.");
  return body;
}

const range = (values) => ({ low: Math.min(...values), high: Math.max(...values), count: values.length });

/** Turns a Google Flights reply into { low, high, count, detail }. */
function readFlights(body) {
  const list = [...(body.best_flights || []), ...(body.other_flights || [])].filter((f) => Number(f.price) > 0);
  if (!list.length) throw new Error("No flights with a price were found for that date.");
  const best = list.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
  const airlines = [...new Set((best.flights || []).map((f) => f.airline).filter(Boolean))].join(" + ");
  const stops = Math.max(0, (best.flights || []).length - 1);
  return { ...range(list.map((f) => Number(f.price))), detail: clip(`${airlines || "Flight"} · ${stops ? `${stops} stop${stops > 1 ? "s" : ""}` : "direct"}`, 120) };
}

/** Turns a Google Hotels reply into { low, high, count, detail } per night. */
function readHotels(body) {
  const list = (body.properties || [])
    .map((p) => ({ name: p.name, price: Number(p.rate_per_night && p.rate_per_night.extracted_lowest) }))
    .filter((p) => p.price > 0);
  if (!list.length) throw new Error("No hotels with a price were found for that date.");
  const best = list.reduce((a, b) => (b.price < a.price ? b : a));
  return { ...range(list.map((p) => p.price)), detail: clip(best.name, 120) };
}

async function checkNow(watch) {
  const travelDate = isoDay(DAYS_AHEAD[watch.kind]);
  try {
    if (!(await takeSearch())) throw new Error("This month's free searches are used up. They start again on the 1st.");
    const found =
      watch.kind === "flight"
        ? readFlights(await serpapi({ engine: "google_flights", type: "2", departure_id: watch.from, arrival_id: watch.to, outbound_date: travelDate }))
        : readHotels(await serpapi({ engine: "google_hotels", q: `Hotels in ${watch.to}`, check_in_date: travelDate, check_out_date: isoDay(DAYS_AHEAD.hotel + 1), adults: "2" }));
    await Check.create({ watch: watch._id, ...found, travelDate, source: watch.kind === "flight" ? "Google Flights" : "Google Hotels" });
    await Watch.updateOne({ _id: watch._id }, { $set: { checkedAt: new Date() }, $unset: { lastError: 1 } });
  } catch (error) {
    await Watch.updateOne({ _id: watch._id }, { $set: { checkedAt: new Date(), lastError: clip(error.message, 160) } });
    throw error;
  }
}

async function listWatches() {
  const watches = await Watch.find().sort({ kind: 1, createdAt: 1 }).lean();
  const checks = await Check.find({ watch: { $in: watches.map((w) => w._id) } }).sort({ at: -1 }).limit(3000).lean();
  const by = new Map();
  for (const c of checks) {
    const key = String(c.watch);
    const rows = by.get(key) || [];
    if (rows.length < 60) rows.push(c);
    by.set(key, rows);
  }
  return watches.map((w) => ({
    id: String(w._id),
    kind: w.kind,
    from: w.from,
    to: w.to,
    label: w.label,
    checkedAt: w.checkedAt,
    error: w.lastError,
    history: (by.get(String(w._id)) || [])
      .map((c) => ({ at: c.at, low: c.low, high: c.high, detail: c.detail, count: c.count, travelDate: c.travelDate, source: c.source }))
      .reverse(),
  }));
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const router = express.Router();
router.use(requireSuperAdmin);
router.use((req, res, next) => (dbReady() ? next() : res.status(503).json({ message: "The database isn't connected." })));

router.get("/", wrap(async (req, res) => {
  const usage = await Usage.findById(monthKey()).lean();
  res.json({
    live: Boolean(apiKey()),
    usage: { used: usage ? usage.used : 0, limit: monthlyLimit() },
    watches: await listWatches(),
  });
}));

router.post("/watch", wrap(async (req, res) => {
  const b = req.body || {};
  const from = clip(b.from, 60);
  const to = clip(b.to, 60);
  if (!["flight", "hotel", "train"].includes(b.kind) || !to || (b.kind !== "hotel" && !from)) {
    return res.status(400).json({ message: "Choose what to watch first." });
  }
  if (b.kind === "flight" && (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to))) {
    return res.status(400).json({ message: "Choose both airports from the list." });
  }
  if (from && from.toLowerCase() === to.toLowerCase()) return res.status(400).json({ message: "Choose two different places." });
  if ((await Watch.countDocuments()) >= MAX_WATCHES) return res.status(400).json({ message: `You can watch up to ${MAX_WATCHES}. Remove one first.` });
  const key = b.kind === "hotel" ? `hotel:${to.toLowerCase()}` : `${b.kind}:${from.toLowerCase()}-${to.toLowerCase()}`;
  if (await Watch.exists({ key })) return res.status(409).json({ message: "You're already watching that one." });
  const w = await Watch.create({ kind: b.kind, key, from: from || undefined, to, label: clip(b.label, 120) || undefined });
  res.status(201).json({ id: String(w._id) });
}));

const findWatch = async (req, res) => {
  const w = mongoose.isValidObjectId(req.params.id) ? await Watch.findById(req.params.id).lean() : null;
  if (!w) res.status(404).json({ message: "That price watch wasn't found." });
  return w;
};

router.delete("/watch/:id", wrap(async (req, res) => {
  const w = await findWatch(req, res);
  if (!w) return;
  await Check.deleteMany({ watch: w._id });
  await Watch.deleteOne({ _id: w._id });
  res.json({ removed: true });
}));

router.post("/check/:id", wrap(async (req, res) => {
  const w = await findWatch(req, res);
  if (!w) return;
  if (w.kind === "train") return res.status(400).json({ message: "Train prices can't be looked up automatically. Add the price you see instead." });
  if (!apiKey()) return res.status(503).json({ message: "Live prices aren't switched on yet: SERPAPI_KEY is missing in Vercel." });
  if (w.checkedAt && !w.lastError && Date.now() - new Date(w.checkedAt) < MIN_GAP) {
    return res.status(429).json({ message: "Checked less than 6 hours ago. This saves your free searches." });
  }
  try {
    await checkNow(w);
  } catch (error) {
    return res.status(502).json({ message: error.message });
  }
  res.json({ checked: true });
}));

router.post("/note/:id", wrap(async (req, res) => {
  const w = await findWatch(req, res);
  if (!w) return;
  const low = Math.round(Number((req.body || {}).price) * 100) / 100;
  if (!(low > 0) || low > 1_000_000) return res.status(400).json({ message: "Enter the price in RM, for example 125." });
  await Check.create({ watch: w._id, low, high: low, count: 1, detail: clip((req.body || {}).note, 120) || undefined, source: "Added by hand" });
  await Watch.updateOne({ _id: w._id }, { $set: { checkedAt: new Date() }, $unset: { lastError: 1 } });
  res.status(201).json({ saved: true });
}));

// Anyone can open this address, so it can only ever start one small run every
// 20 hours, and it stays inside the monthly limit.
const dailyRouter = express.Router();
dailyRouter.get("/daily", wrap(async (req, res) => {
  if (!apiKey() || !dbReady()) return res.json({ ran: false });
  await Usage.updateOne({ _id: "daily" }, { $setOnInsert: { at: new Date(0) } }, { upsert: true }).catch(() => {});
  const mine = await Usage.findOneAndUpdate({ _id: "daily", at: { $lt: new Date(Date.now() - 20 * HOUR) } }, { $set: { at: new Date() } });
  if (!mine) return res.json({ ran: false });
  const due = await Watch.find({ kind: { $in: ["flight", "hotel"] } }).sort({ checkedAt: 1 }).limit(DAILY).lean();
  const done = await Promise.allSettled(due.map(checkNow));
  res.json({ ran: true, checked: done.filter((d) => d.status === "fulfilled").length });
}));

// eslint-disable-next-line no-unused-vars
const onError = (error, req, res, next) => {
  console.error("Price monitor error:", error.message);
  if (!res.headersSent) res.status(500).json({ message: "Something went wrong. Please try again." });
};
router.use(onError);
dailyRouter.use(onError);

module.exports = { priceAdminRouter: router, priceDailyRouter: dailyRouter, apiKey, serpapi, takeSearch };
