// The "get ready" steps shown for each booking, with times worked out from it.
// General travel advice: the ticket and the airline, railway or hotel decide.
const HOUR = 3600_000;
const before = (date, hours) => new Date(date.getTime() - hours * HOUR);

export function guideFor(item) {
  if (item.kind === "flight") {
    const early = item.domestic ? 2 : 3;
    return [
      item.domestic
        ? { id: "docs", icon: "id", title: "Check your ID", text: "Take your MyKad or passport. The name must match your ticket.", when: null }
        : { id: "docs", icon: "id", title: "Check your passport and visa", text: "Many countries want a passport valid for 6 more months. Check if you need a visa or an arrival form.", when: null },
      { id: "checkin", icon: "phone", title: "Check in online", text: "Use the airline's website or app, then save your boarding pass. Many airlines open check-in 24 to 48 hours before.", when: before(item.start, 24) },
      { id: "pack", icon: "bag", title: "Pack your bags", text: `Power banks go in your hand bag, never in checked bags.${item.domestic ? "" : " Liquids in your hand bag must be 100 ml or less each."}`, when: before(item.start, 20) },
      { id: "airport", icon: "airport", title: "Get to the airport", text: `Arrive about ${early} hours early. Look for your flight number on the big screens.`, when: before(item.start, early) },
      { id: "security", icon: "shield", title: item.domestic ? "Drop bags and go through security" : "Drop bags, security and passport check", text: "Bag drop usually closes about 1 hour before the flight.", when: before(item.start, item.domestic ? 1.5 : 2) },
      { id: "gate", icon: "gate", title: "Go to your gate", text: "The gate can change, so check the screens again.", when: before(item.start, 0.75) },
      { id: "fly", icon: "plane", title: "Fly", text: item.seats && item.seats.length ? `Your seat: ${item.seats.join(", ")}.` : "Your seat is on your boarding pass.", when: item.start },
      ...(item.returnAt ? [{ id: "return", icon: "return", title: "Fly home", text: `Do the same steps again. Be at the airport about ${early} hours before.`, when: item.returnAt }] : []),
    ];
  }
  if (item.kind === "train") {
    return [
      { id: "docs", icon: "id", title: "Get your ticket and ID ready", text: "Save the ticket on your phone. Take your MyKad or passport.", when: null },
      { id: "pack", icon: "bag", title: "Pack light", text: "You carry your own bags onto the train. Bring a jacket: it can be cold inside.", when: before(item.start, 12) },
      { id: "station", icon: "station", title: `Go to ${(item.from && item.from.city) || "the station"}`, text: "Arrive about 30 minutes early and find your platform on the screens.", when: before(item.start, 0.5) },
      { id: "gate", icon: "ticket", title: "Scan your ticket", text: "Gates close about 10 minutes before the train leaves.", when: before(item.start, 10 / 60) },
      { id: "ride", icon: "train", title: "Find your coach and seat", text: "Both are printed on your ticket. Keep the ticket until you leave the station.", when: item.start },
    ];
  }
  const malaysia = /malaysia|kuala lumpur|penang|langkawi|johor|melaka|sabah|sarawak|ipoh/i.test(item.place || "");
  return [
    { id: "docs", icon: "id", title: "Get your voucher and ID ready", text: "Save the voucher on your phone. Every adult should bring a passport or MyKad.", when: null },
    { id: "late", icon: "phone", title: "Arriving late? Tell the hotel", text: "Call or message them so they keep your room.", when: before(item.start, 24) },
    {
      id: "checkin",
      icon: "key",
      title: "Check in",
      text: `Show your voucher and ID at the front desk. They may ask for a deposit, which you get back later.${malaysia ? " Foreign guests in Malaysia also pay a small tourism tax." : ""}`,
      when: item.start,
    },
    { id: "stay", icon: "bed", title: "Enjoy your stay", text: "Ask the front desk for the Wi-Fi password, breakfast time and taxis.", when: null },
    { id: "checkout", icon: "return", title: "Check out", text: "Return the key and get your deposit back. Look under the bed and in the safe.", when: item.end },
  ];
}

/** Four steps for someone who hasn't booked yet. */
export const HOW_TO_BOOK = {
  flight: ["Choose where you fly from and to", "Pick your dates and a flight", "Add traveller names and seats", "Pay, then download your e-ticket"],
  train: ["Choose your two stations", "Pick a date and a train time", "Add traveller names", "Pay, then download your ticket"],
  hotel: ["Choose a city and dates", "Pick a hotel and a room", "Add your name and arrival time", "Pay, then download your voucher"],
};

const KEY = "bookingflexGuide:v1";
const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
export const readTicks = (ref) => readAll()[ref] || {};
export function saveTicks(ref, ticks) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [ref]: ticks }));
  } catch {
    /* private browsing: ticks last until the page closes */
  }
}
