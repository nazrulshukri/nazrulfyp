import { airportByCode } from "./airports";

const iso = (v) => String(v || "").replace(" ", "T").padEnd(19, ":00");

/**
 * A real flight in the shape our own checkout uses. `price` is for everyone on
 * the trip, taxes included. `real` marks it all the way through: it becomes a
 * booking request, never a ticket or boarding pass.
 */
export function checkoutFlight(offer, search, seller) {
  return {
    real: true,
    airline: offer.airlines.join(" + "),
    flightNumber: (offer.legs || []).map((l) => l.no).join(", ") || offer.id,
    logo: offer.legs?.[0]?.logo,
    origin: (airportByCode(offer.from) || airportByCode(search.from))?.value || offer.from,
    destination: (airportByCode(offer.to) || airportByCode(search.to))?.value || offer.to,
    departure: iso(offer.departs),
    arrival: iso(offer.arrives),
    minutes: offer.minutes || undefined,
    stops: offer.stops,
    via: offer.via || [],
    nonStop: offer.stops === 0,
    cabin: search.cabin,
    price: seller?.price ?? offer.price,
    seller: seller?.name,
  };
}

/** Whether the way back leaves after the way out lands (both are local times there). */
export const fitsTogether = (out, back) => back.departure > out.arrival;
