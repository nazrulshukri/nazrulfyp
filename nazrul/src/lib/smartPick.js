import { cabinOf } from "./cabins";

// Chooses the best offer, not just the cheapest one. Everything that makes a
// trip worse is turned into ringgit and added to the price; the lowest wins.
// The amounts grow with the ticket: nobody pays RM 25 to save an hour on a
// RM 38 train, but many do on a RM 1,600 flight. In dearer cabins the upper
// limits (`scale`) rise too, so the choice is as careful there as in Economy.
const share = (price, part, low, high) => Math.min(high, Math.max(low, price * part));
const costs = (price, scale) => ({
  hour: share(price, 0.15, 8, 30 * scale), // one extra hour of travelling
  stop: share(price, 0.15, 10, 80 * scale), // one change of plane or train
  night: share(price, 0.1, 8, 50 * scale), // leaving between midnight and 5 am
});

const hourOf = (time) => {
  const m = /(\d{1,2}):\d{2}/.exec(time || "");
  return m ? Number(m[1]) : null;
};
const isNight = (o) => {
  const h = hourOf(o.departs);
  return h !== null && h < 5;
};
const minBy = (list, value) => list.reduce((a, b) => (value(b) < value(a) ? b : a));
const typical = (offers) => {
  const p = offers.map((o) => o.price).sort((a, b) => a - b);
  return p[Math.floor(p.length / 2)];
};

/** Flights or trains: { pick, ranked, cheapest, fastest, reasons, below } or null. Prices are for all `people`. */
export function pickTrip(offers, cabin, people = 1) {
  if (!offers || !offers.length) return null;
  const timed = offers.filter((o) => o.minutes);
  const fastest = timed.length ? minBy(timed, (o) => o.minutes) : null;
  const cheapest = minBy(offers, (o) => o.price);
  const cost = costs(cheapest.price, cabinOf(cabin).fare * people);
  const score = (o) =>
    o.price + (fastest && o.minutes ? ((o.minutes - fastest.minutes) / 60) * cost.hour : 0) + (o.stops || 0) * cost.stop + (isNight(o) ? cost.night : 0);
  const pick = minBy(offers, score);
  const ranked = [...offers].sort((a, b) => score(a) - score(b));
  const reasons = [];
  if (pick.price === cheapest.price) reasons.push("Lowest price");
  if (pick.stops === 0) reasons.push("Direct");
  if (fastest && pick.minutes && offers.length > 1) {
    const extra = pick.minutes - fastest.minutes;
    if (extra <= 0) reasons.push("Fastest");
    else if (extra <= 60) reasons.push(`Only ${extra} min longer than the fastest`);
  }
  if (pick.departs && !isNight(pick)) reasons.push("Leaves at a good time");
  // What you would give up by taking the cheapest one instead.
  const but = [];
  const longer = (cheapest.minutes || 0) - (pick.minutes || 0);
  if (longer > 0) but.push(longer < 60 ? `takes ${longer} min longer` : `takes ${Math.round(longer / 60)} h longer`);
  const more = (cheapest.stops || 0) - (pick.stops || 0);
  if (more > 0) but.push(`has ${more} more stop${more > 1 ? "s" : ""}`);
  if (isNight(cheapest) && !isNight(pick)) but.push("leaves in the middle of the night");
  return { pick, ranked, cheapest, fastest, reasons, but, below: Math.max(0, typical(offers) - pick.price), extra: pick.price - cheapest.price };
}

// A 5.0 from 3 people says less than a 4.5 from 2,000, so ratings with few
// reviews are pulled towards an ordinary 3.8.
const trusted = (o) => ((o.rating || 3.8) * (o.reviews || 0) + 3.8 * 100) / ((o.reviews || 0) + 100);

/** Hotels: weighs the price against how good real guests say it is. */
export function pickHotel(offers) {
  if (!offers || !offers.length) return null;
  const cheapest = minBy(offers, (o) => o.price);
  const rated = offers.filter((o) => o.rating);
  const top = rated.length ? rated.reduce((a, b) => (trusted(b) > trusted(a) ? b : a)) : null;
  // A cheap room guests dislike is not a good deal, so well-rated hotels go
  // first, unless they all cost more than three times the cheapest.
  const good = offers.filter((o) => o.rating && trusted(o) >= 3.9 && o.price <= cheapest.price * 3);
  const pick = minBy(good.length ? good : offers, (o) => o.price * (1 + 0.45 * (5 - trusted(o))));
  const reasons = [];
  if (pick.price === cheapest.price) reasons.push("Lowest price");
  if (pick.rating >= 4) reasons.push(`Guests give it ${pick.rating} out of 5`);
  if (pick.rating >= 4 && pick.reviews >= 500) reasons.push(`${pick.reviews.toLocaleString("en")} reviews`);
  if (top && pick.id === top.id && offers.length > 1) reasons.push("Best rated here");
  const but = [];
  if (cheapest.rating && pick.rating > cheapest.rating) but.push(`guests only give it ${cheapest.rating} out of 5`);
  else if (cheapest.id !== pick.id) but.push(cheapest.rating ? "it has fewer reviews" : "it has no guest rating");
  return { pick, cheapest, top, reasons, but, below: Math.max(0, typical(offers) - pick.price), extra: pick.price - cheapest.price };
}

/** The same search on other sites. They don't share prices, so only a link. */
export function otherSites(s) {
  const q = encodeURIComponent;
  if (s.mode === "flight") {
    const short = [s.date, s.returnDate].filter(Boolean).map((d) => d.slice(2).replace(/-/g, "")).join("/");
    const cabin = s.cabin && s.cabin !== "Economy" ? s.cabin.toLowerCase() : "";
    const more = [cabin && `cabinclass=${cabin.replace(" ", "")}`, s.adults > 1 && `adultsv2=${s.adults}`].filter(Boolean).join("&");
    return [
      ["Skyscanner", `https://www.skyscanner.com/transport/flights/${s.from.toLowerCase()}/${s.to.toLowerCase()}/${short}/${more && `?${more}`}`],
      ["Google Flights", `https://www.google.com/travel/flights?q=${q(`${s.returnDate ? "Flights" : "One way flights"} from ${s.from} to ${s.to} on ${s.date}${s.returnDate ? ` through ${s.returnDate}` : ""}${cabin && ` ${cabin} class`}`)}`],
    ];
  }
  return [
    ["Booking.com", `https://www.booking.com/searchresults.html?ss=${q(s.city)}&checkin=${s.checkIn}&checkout=${s.checkOut}&group_adults=${s.adults}&no_rooms=1`],
    ["Google Hotels", `https://www.google.com/travel/search?q=${q(`Hotels in ${s.city}`)}`],
  ];
}
