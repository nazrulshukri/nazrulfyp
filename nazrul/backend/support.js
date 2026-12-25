// Customer service: travellers write to the team, admins answer.
//   GET  /support               my conversations
//   POST /support               start one { topic, text, reference? }
//   POST /support/:id/reply     add a message
//   GET  /admin/support         every conversation (admins)
//   POST /admin/support/:id/reply, /admin/support/:id/status { status }
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const { requireUser, requireAdmin } = require("./authz");

const TOPICS = ["flight", "train", "hotel", "payment", "account", "other"];
const STATUSES = ["open", "answered", "closed"];
const MAX_TEXT = 1500;
const MAX_MESSAGES = 200;

const SupportSchema = new mongoose.Schema(
  {
    number: { type: String, unique: true },
    email: { type: String, required: true, lowercase: true, index: true },
    name: String,
    topic: { type: String, enum: TOPICS, default: "other" },
    reference: { type: String, maxlength: 60 },
    status: { type: String, enum: STATUSES, default: "open" },
    seenByTraveller: { type: Boolean, default: true },
    messages: [{ from: { type: String, enum: ["traveller", "team"] }, by: String, text: { type: String, maxlength: MAX_TEXT }, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
);
const Support = mongoose.models.SupportCase || mongoose.model("SupportCase", SupportSchema);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const needDb = (req, res, next) => (mongoose.connection.readyState === 1 ? next() : res.status(503).json({ message: "The database isn't connected." }));
const textOf = (req) => (typeof (req.body || {}).text === "string" ? req.body.text.trim().slice(0, MAX_TEXT) : "");
const out = (c, admin) => ({
  id: String(c._id),
  number: c.number,
  topic: c.topic,
  reference: c.reference,
  status: c.status,
  unread: !c.seenByTraveller,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
  ...(admin ? { email: c.email, name: c.name } : {}),
  // Travellers see "BookingFlex team", not which admin wrote it.
  messages: c.messages.map((m) => ({ id: String(m._id), from: m.from, text: m.text, at: m.at, ...(admin ? { by: m.by } : {}) })),
});

const router = express.Router();
router.use(requireUser, needDb);

router.get("/", wrap(async (req, res) => {
  const rows = await Support.find({ email: req.user.email }).sort({ updatedAt: -1 }).limit(50).lean();
  res.json({ cases: rows.map((c) => out(c)) });
}));

router.post("/", wrap(async (req, res) => {
  const text = textOf(req);
  if (!text) return res.status(400).json({ message: "Write your question first." });
  const { topic, reference } = req.body;
  if ((await Support.countDocuments({ email: req.user.email, status: { $ne: "closed" } })) >= 10) {
    return res.status(429).json({ message: "You already have 10 open questions. Reply in one of those instead." });
  }
  const User = mongoose.models.User;
  const user = User ? await User.findOne({ email: req.user.email }).select("name").lean() : null;
  const c = await Support.create({
    number: `CS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    email: req.user.email,
    name: (user && user.name) || undefined,
    topic: TOPICS.includes(topic) ? topic : "other",
    reference: typeof reference === "string" && reference.trim() ? reference.trim().slice(0, 60) : undefined,
    messages: [{ from: "traveller", by: req.user.email, text }],
  });
  res.status(201).json({ case: out(c.toObject()) });
}));

const byId = (id) => (mongoose.isValidObjectId(id) ? { _id: id } : null);
const missing = (res) => res.status(404).json({ message: "That conversation wasn't found." });
const room = { [`messages.${MAX_MESSAGES - 1}`]: { $exists: false } };

router.post("/:id/reply", wrap(async (req, res) => {
  const text = textOf(req);
  if (!text) return res.status(400).json({ message: "Write a message first." });
  const where = byId(req.params.id);
  const c =
    where &&
    (await Support.findOneAndUpdate(
      { ...where, ...room, email: req.user.email },
      { $push: { messages: { from: "traveller", by: req.user.email, text } }, $set: { status: "open", seenByTraveller: true } },
      { new: true },
    ).lean());
  if (!c) return missing(res);
  res.json({ case: out(c) });
}));

router.post("/:id/seen", wrap(async (req, res) => {
  const where = byId(req.params.id);
  if (where) await Support.updateOne({ ...where, email: req.user.email }, { $set: { seenByTraveller: true } }, { timestamps: false });
  res.json({ seen: true });
}));

const adminRouter = express.Router();
adminRouter.use(requireAdmin, needDb);

adminRouter.get("/", wrap(async (req, res) => {
  const [rows, open] = await Promise.all([Support.find().sort({ updatedAt: -1 }).limit(200).lean(), Support.countDocuments({ status: "open" })]);
  res.json({ open, cases: rows.map((c) => out(c, true)) });
}));

adminRouter.post("/:id/reply", wrap(async (req, res) => {
  const text = textOf(req);
  if (!text) return res.status(400).json({ message: "Write a reply first." });
  const where = byId(req.params.id);
  const c =
    where &&
    (await Support.findOneAndUpdate(
      { ...where, ...room },
      { $push: { messages: { from: "team", by: req.user.email, text } }, $set: { status: "answered", seenByTraveller: false } },
      { new: true },
    ).lean());
  if (!c) return missing(res);
  res.json({ case: out(c, true) });
}));

adminRouter.post("/:id/status", wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) return res.status(400).json({ message: "Unknown status." });
  const where = byId(req.params.id);
  const c = where && (await Support.findOneAndUpdate(where, { $set: { status } }, { new: true }).lean());
  if (!c) return missing(res);
  res.json({ case: out(c, true) });
}));

// eslint-disable-next-line no-unused-vars
const onError = (error, req, res, next) => {
  console.error("Customer service error:", error.message);
  if (!res.headersSent) res.status(500).json({ message: "Something went wrong. Please try again." });
};
router.use(onError);
adminRouter.use(onError);

module.exports = { supportRouter: router, supportAdminRouter: adminRouter };
