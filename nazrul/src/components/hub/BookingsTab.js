import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight, BedDouble, BriefcaseBusiness, CalendarClock, Check, CircleCheck, ClipboardList, DoorOpen, Headset, IdCard, KeyRound, Loader2,
  MapPin, Plane, PlaneTakeoff, ShieldCheck, Smartphone, Ticket, TowerControl, TrainFront, Undo2, Users, Wallet, X,
} from "lucide-react";
import { formatMoney } from "../../lib/bookingStorage";
import { loadTripItems, stageOf } from "../../lib/tripItems";
import { HOW_TO_BOOK, guideFor, readTicks, saveTicks } from "../../lib/tripGuide";
import "./Bookings.css";

const KINDS = {
  flight: { label: "Flights", one: "Flight", icon: Plane, doc: "e-ticket", verb: "Leaves" },
  train: { label: "Trains", one: "Train", icon: TrainFront, doc: "ticket", verb: "Leaves" },
  hotel: { label: "Hotels", one: "Hotel", icon: BedDouble, doc: "voucher", verb: "Check-in" },
};
const COLUMNS = [
  ["ahead", "Coming up", CalendarClock, "Trips you book will wait here."],
  ["now", "Happening now", MapPin, "Nothing today."],
  ["done", "Finished", CircleCheck, "Past trips move here by themselves."],
];
const GUIDE_ICONS = {
  id: IdCard, phone: Smartphone, bag: BriefcaseBusiness, airport: TowerControl, shield: ShieldCheck, gate: DoorOpen, plane: PlaneTakeoff,
  return: Undo2, station: TrainFront, ticket: Ticket, train: TrainFront, key: KeyRound, bed: BedDouble,
};

const day = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const time = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
function inWords(item, now) {
  const stage = stageOf(item, now);
  if (item.status === "cancelled") return "Cancelled";
  if (item.status === "requested") return stage === "done" ? "Request ended" : "Requested · not a ticket yet";
  if (stage === "done") return "Finished";
  if (stage === "now") return item.kind === "hotel" ? "You're staying now" : "You're travelling now";
  const ms = item.start.getTime() - now;
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return "In less than 1 hour";
  if (hours < 48) return `In ${hours} hour${hours === 1 ? "" : "s"}`;
  return `In ${Math.floor(hours / 24)} days`;
}

function KindIcon({ kind, size = 20 }) {
  const Icon = KINDS[kind].icon;
  return (
    <span className={`bk-icon is-${kind}`}>
      <Icon size={size} />
    </span>
  );
}

function Route({ item }) {
  if (item.kind === "hotel") {
    return (
      <p className="bk-place">
        <strong>{item.title}</strong>
        {item.place && <small>{item.place}</small>}
      </p>
    );
  }
  const Icon = KINDS[item.kind].icon;
  return (
    <div className="bk-route">
      <span>
        <strong>{item.from?.code}</strong>
        <small>{item.from?.city}</small>
      </span>
      <i aria-hidden="true">
        <Icon size={15} />
      </i>
      <span>
        <strong>{item.to?.code}</strong>
        <small>{item.to?.city}</small>
      </span>
    </div>
  );
}

function BookingCard({ item, now, onGuide, onOpen }) {
  const stage = stageOf(item, now);
  return (
    <article className={`bk-card is-${item.kind} ${stage === "done" ? "is-old" : ""}`}>
      <header>
        <KindIcon kind={item.kind} />
        <span className="bk-card-kind">
          <strong>{KINDS[item.kind].one}</strong>
          <small>{item.subtitle}</small>
        </span>
        <b className={`bk-chip is-${item.status === "cancelled" ? "cancelled" : stage}`}>{inWords(item, now)}</b>
      </header>
      <Route item={item} />
      <dl>
        <div>
          <dt>{KINDS[item.kind].verb}</dt>
          <dd>
            {day(item.start)}
            <small>{time(item.start)}</small>
          </dd>
        </div>
        <div>
          <dt>{item.kind === "hotel" ? "Check-out" : item.returnAt ? "Back home" : "Arrives"}</dt>
          <dd>
            {day(item.end)}
            <small>{time(item.end)}</small>
          </dd>
        </div>
      </dl>
      <p className="bk-facts">
        <span>
          <Ticket size={14} /> {item.ref}
        </span>
        <span>
          <Users size={14} /> {item.travellers} {item.travellers === 1 ? "person" : "people"}
        </span>
        <span>
          <Wallet size={14} /> {formatMoney(item.amount)}
        </span>
      </p>
      <footer>
        {item.open && (
          <button type="button" className="hub-btn hub-btn-ghost" onClick={() => onOpen(item)}>
            <Ticket size={15} /> Open {KINDS[item.kind].doc}
          </button>
        )}
        {stage !== "done" && (
          <button type="button" className="hub-btn hub-btn-ghost" onClick={() => onGuide(item)}>
            <ClipboardList size={15} /> Get ready
          </button>
        )}
        <Link className="bk-help" to={`/dashboard?tab=support&topic=${item.kind}&ref=${encodeURIComponent(item.ref)}`}>
          <Headset size={15} /> Get help
        </Link>
      </footer>
    </article>
  );
}

/** Step-by-step guide for one booking; ticks are remembered on this device. */
function Guide({ item, now, onClose }) {
  const steps = useMemo(() => guideFor(item), [item]);
  const [ticks, setTicks] = useState(() => readTicks(item.ref));
  const done = steps.filter((s) => ticks[s.id]).length;
  const next = steps.find((s) => !ticks[s.id]);
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  const toggle = (id) => {
    const all = { ...ticks, [id]: !ticks[id] };
    setTicks(all);
    saveTicks(item.ref, all);
  };
  return (
    <div className="hub-modal" role="dialog" aria-modal="true" aria-label="Get ready for your trip" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hub-modal-card bk-guide">
        <button type="button" className="hub-icon-btn hub-modal-close" aria-label="Close" onClick={onClose}>
          <X size={18} />
        </button>
        <header>
          <KindIcon kind={item.kind} size={24} />
          <span>
            <h2>Get ready: {item.title}</h2>
            <small>
              {day(item.start)}, {time(item.start)}
            </small>
          </span>
        </header>
        <div className="bk-progress" role="img" aria-label={`${done} of ${steps.length} steps done`}>
          <i style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
        <p className="hub-muted">{done === steps.length ? "All done. Have a great trip!" : `${done} of ${steps.length} done. Tap a step when you finish it.`}</p>
        <ol>
          {steps.map((s, i) => {
            const Icon = GUIDE_ICONS[s.icon] || Check;
            const on = Boolean(ticks[s.id]);
            return (
              <li key={s.id} className={`${on ? "is-done" : ""} ${s === next ? "is-next" : ""}`}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(s.id)}>
                  <span className="bk-step-icon">{on ? <Check size={18} /> : <Icon size={18} />}</span>
                  <span className="bk-step-text">
                    <strong>
                      {i + 1}. {s.title}
                    </strong>
                    <span>{s.text}</span>
                    {s.when && (
                      <small className={s.when.getTime() < now && !on ? "is-due" : ""}>
                        <CalendarClock size={13} /> {day(s.when)}, {time(s.when)}
                      </small>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="bk-small">Times are a general guide in your own time zone. Your ticket and the airline, railway or hotel always come first.</p>
      </div>
    </div>
  );
}

function HowToBook({ kind }) {
  return (
    <section className="hub-card">
      <div className="hub-card-head">
        <h2>
          <ClipboardList size={18} /> How to book a {KINDS[kind].one.toLowerCase()}
        </h2>
      </div>
      <ol className="bk-how">
        {HOW_TO_BOOK[kind].map((text, i) => (
          <li key={text}>
            <b>{i + 1}</b> {text}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Flights, trains and hotels on one board, with a guide for each trip. */
export default function BookingsTab() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [kind, setKind] = useState("all");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let live = true;
    loadTripItems().then((d) => live && setData(d));
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  const items = useMemo(() => data?.items || [], [data]);
  const board = useMemo(() => {
    const out = { ahead: [], now: [], done: [] };
    items.filter((i) => kind === "all" || i.kind === kind).forEach((i) => out[stageOf(i, now)].push(i));
    out.ahead.sort((a, b) => a.start - b.start);
    out.now.sort((a, b) => a.end - b.end);
    out.done.sort((a, b) => b.start - a.start);
    return out;
  }, [items, kind, now]);
  const next = useMemo(
    () => items.filter((i) => stageOf(i, now) !== "done").sort((a, b) => a.start - b.start)[0],
    [items, now],
  );

  const wanted = params.get("guide");
  const guide = wanted ? (wanted === "next" ? next : items.find((i) => i.ref === wanted)) : null;
  const showGuide = (item) => setParams({ tab: "bookings", ...(item ? { guide: item.ref } : {}) }, { replace: true });
  // Before the trip: the first step not ticked. During it: only what is still to come.
  const travelling = next && stageOf(next, now) === "now";
  const nextStep = next && guideFor(next).find((s) => !readTicks(next.ref)[s.id] && (!travelling || (s.when && s.when.getTime() > now)));

  return (
    <div className="bk">
      <section className="hub-card">
        <div className="hub-card-head">
          <h2>What do you want to book?</h2>
        </div>
        <div className="bk-new">
          {Object.entries(KINDS).map(([id, k]) => (
            <Link key={id} to={`/?mode=${id}`} className={`is-${id}`}>
              <KindIcon kind={id} size={24} />
              <strong>{k.one}</strong>
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>

      {!data && (
        <p className="hub-muted">
          <Loader2 size={15} className="hub-spin" /> Loading your bookings…
        </p>
      )}
      {data?.offline && <p className="hub-error">We couldn't reach the server, so you only see bookings made on this device.</p>}

      {next && (
        <section className={`hub-card bk-next is-${next.kind}`}>
          <KindIcon kind={next.kind} size={28} />
          <div>
            <small>{travelling ? "Your trip now" : "Your next trip"}</small>
            <h2>{next.title}</h2>
            <p>
              {day(next.start)}, {time(next.start)}
            </p>
          </div>
          <b>{inWords(next, now)}</b>
          <div className="bk-next-step">
            <span>{nextStep ? `Next step: ${nextStep.title}` : travelling ? "Have a great trip!" : "You're ready to go!"}</span>
            <button type="button" className="hub-btn" onClick={() => showGuide(next)}>
              <ClipboardList size={16} /> Get ready
            </button>
          </div>
        </section>
      )}

      {data && (
        <>
          <div className="bk-filter" role="tablist" aria-label="Booking type">
            {[["all", "All"], ...Object.entries(KINDS).map(([id, k]) => [id, k.label])].map(([id, label]) => {
              const Icon = id === "all" ? Ticket : KINDS[id].icon;
              return (
                <button key={id} type="button" role="tab" aria-selected={kind === id} className={kind === id ? "is-on" : ""} onClick={() => setKind(id)}>
                  <Icon size={16} /> {label} <b>{id === "all" ? items.length : items.filter((i) => i.kind === id).length}</b>
                </button>
              );
            })}
          </div>
          <div className="bk-board">
            {COLUMNS.map(([id, label, Icon, empty]) => (
              <section key={id} aria-label={label}>
                <h3>
                  <Icon size={16} /> {label} <b>{board[id].length}</b>
                </h3>
                {board[id].length === 0 && <p className="bk-empty">{empty}</p>}
                {board[id].map((item) => (
                  <BookingCard key={`${item.kind}-${item.ref}`} item={item} now={now} onGuide={showGuide} onOpen={(i) => i.open(navigate)} />
                ))}
              </section>
            ))}
          </div>
          <HowToBook kind={kind === "all" ? "flight" : kind} />
        </>
      )}
      {guide && <Guide key={guide.ref} item={guide} now={now} onClose={() => showGuide(null)} />}
    </div>
  );
}
