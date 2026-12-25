// One shape for every booking (flight, train or hotel), used by the Track page
// and the Bookings tab.
import { API_BASE } from "./apiConfig";
import { airportByCode, findAirport } from "./airports";
import { getBookingHistory } from "./bookingStorage";
import { pnrFor } from "./ticketMeta";
import { stationCode, stationLabel } from "./trainNetwork";
import { airportMeta } from "./travelMeta";

const countryOf = (value) => (findAirport(value) || {}).iso;

const validDates = (item) =>
  item && !Number.isNaN(item.start.getTime()) && !Number.isNaN(item.end.getTime()) ? item : null;

// Skip anything unreadable so one bad saved booking can't break the page.
export function normalizeBooking(b) {
  try {
    return validDates(toTrackItem(b));
  } catch {
    return null;
  }
}

function toTrackItem(b) {
  if (!b) return null;
  const kind = b.kind || (b.outboundFlight ? "flight" : b.hotelName ? "hotel" : b.trainDetails ? "train" : null);
  if (kind === "flight" && b.outboundFlight) {
    const out = b.outboundFlight;
    const from = airportMeta(out.origin);
    const to = airportMeta(out.destination);
    const end = (b.returnFlight && b.returnFlight.arrival) || out.arrival;
    return {
      kind,
      ref: pnrFor(b.bookingId),
      title: `${from.code} → ${to.code}`,
      subtitle: `${out.airline} ${out.flightNumber}${b.returnFlight?.flightNumber ? " · return trip" : " · one way"}`,
      start: new Date(out.departure),
      end: new Date(end),
      steps: [
        [out.real ? "Requested" : "Booked", b.paidAt ? new Date(b.paidAt) : null],
        ["Check-in opens", new Date(new Date(out.departure).getTime() - 86400000)],
        ["Departure", new Date(out.departure)],
        ["Trip complete", new Date(end)],
      ],
      ...(b.status === "Requested" ? { status: "requested" } : {}),
      amount: b.amount,
      airline: out.airline,
      from,
      to,
      seats: b.selectedSeats || [],
      travellers: Number(b.people) || (b.passengerDetails && b.passengerDetails.length) || 1,
      returnAt: b.returnFlight && b.returnFlight.departure ? new Date(b.returnFlight.departure) : null,
      domestic: countryOf(out.origin) === countryOf(out.destination) && Boolean(countryOf(out.origin)),
      // The header treats a top-level "email" in route state as a sign-in.
      open: (navigate) => {
        const { email, ...rest } = b;
        navigate("/ticketpage", { state: { ...rest, sentTo: rest.sentTo || email } });
      },
    };
  }
  if (kind === "train") {
    const start = new Date(`${b.startDate}T${String(b.departureTime || "00:00").replace(".", ":")}:00`);
    const end = b.returnDate ? new Date(`${b.returnDate}T23:59:00`) : new Date(`${b.startDate}T${String(b.arrivalTime || "23:59").replace(".", ":")}:00`);
    return {
      kind,
      ref: pnrFor(String(b._id || b.bookingId || b.trainId || "")),
      title: `${stationCode(b.origin)} → ${stationCode(b.destination)}`,
      subtitle: `${b.trainDetails || "Train"} · ${stationLabel(b.origin)} to ${stationLabel(b.destination)}`,
      start,
      end,
      steps: [
        ["Booked", b.paidAt ? new Date(b.paidAt) : null],
        ["Platform gate closes", new Date(start.getTime() - 600000)],
        ["Departure", start],
        ["Trip complete", end],
      ],
      amount: b.totalPrice,
      from: { code: stationCode(b.origin || ""), city: stationLabel(b.origin || "") },
      to: { code: stationCode(b.destination || ""), city: stationLabel(b.destination || "") },
      travellers: Number(b.passengers || b.people) || 1,
      open: (navigate) => navigate("/trainconfirmation", { state: { bookingDetails: b } }),
    };
  }
  if (kind === "hotel") {
    const start = new Date(`${b.checkInDate}T15:00:00`);
    const end = new Date(`${b.checkOutDate}T11:00:00`);
    return {
      kind,
      ref: pnrFor(`${b.hotelName}${b.checkInDate}${(b.userData && b.userData.email) || ""}`),
      title: b.hotelName,
      subtitle: `${b.location || ""} · ${b.roomType || "Room"}`,
      start,
      end,
      steps: [
        ["Booked", b.paidAt ? new Date(b.paidAt) : null],
        ["Check-in", start],
        ["Check-out", end],
      ],
      amount: b.totalPrice,
      place: b.location,
      travellers: Number(b.people) || 1,
      open: (navigate) => navigate("/hotelpaymentdone", { state: { paymentData: b } }),
    };
  }
  return null;
}

/** A booking kept on the server, for trips booked on another device. */
export function itemFromOrder(o) {
  if (!o || !o.startAt) return null;
  const start = new Date(o.startAt);
  const end = new Date(o.endAt || o.startAt);
  const [fromCode, toCode] = String(o.title || "").split(" → ");
  const [a, b] = o.kind === "flight" ? [airportByCode(fromCode), airportByCode(toCode)] : [];
  const booked = [o.status === "requested" ? "Requested" : "Booked", o.createdAt ? new Date(o.createdAt) : null];
  return validDates({
    kind: o.kind,
    ref: o.reference,
    title: o.title,
    subtitle: o.subtitle,
    start,
    end,
    status: o.status,
    amount: o.amountMyr,
    travellers: o.travellers || 1,
    domestic: Boolean(a && b && a.iso === b.iso),
    ...(o.kind === "hotel" ? { place: o.destination } : { from: { code: fromCode, city: o.origin }, to: { code: toCode, city: o.destination } }),
    steps: o.kind === "hotel" ? [booked, ["Check-in", start], ["Check-out", end]] : [booked, ["Departure", start], ["Trip complete", end]],
  });
}

/** Everything the signed-in traveller booked: this device plus the server. */
export async function loadTripItems() {
  const items = new Map();
  getBookingHistory()
    .map(normalizeBooking)
    .filter(Boolean)
    .forEach((item) => items.set(item.ref, item));
  let offline = false;
  try {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}/orders/mine`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error("orders");
    for (const order of (await res.json()).orders || []) {
      const item = items.get(order.reference) || itemFromOrder(order);
      if (item) items.set(order.reference, { ...item, status: order.status });
    }
  } catch {
    offline = true;
  }
  return { items: [...items.values()], offline };
}

/** "ahead", "now" or "done" for the bookings board. */
export function stageOf(item, now = Date.now()) {
  if (item.status === "cancelled" || now > item.end.getTime()) return "done";
  return now >= item.start.getTime() ? "now" : "ahead";
}
