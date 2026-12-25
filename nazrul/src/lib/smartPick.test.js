import { otherSites, pickHotel, pickTrip } from "./smartPick";

const f = (id, price, minutes, stops, departs = "2027-03-01 09:00") => ({ id, price, minutes, stops, departs });

test("a slightly dearer direct flight beats a cheap one with a long wait", () => {
  const r = pickTrip([f("slow", 400, 1500, 2), f("direct", 450, 420, 0), f("dear", 900, 415, 0)]);
  expect(r.pick.id).toBe("direct");
  expect(r.cheapest.id).toBe("slow");
  expect(r.extra).toBe(50);
  expect(r.reasons).toEqual(["Direct", "Only 5 min longer than the fastest", "Leaves at a good time"]);
});

test("a cheap train is not swapped for a dearer one to save a few minutes", () => {
  expect(pickTrip([f("gold", 38, 166, 0), f("platinum", 47, 144, 0)]).pick.id).toBe("gold");
});

test("says what is wrong with the cheapest one", () => {
  expect(pickTrip([f("slow", 1610, 1505, 1, "2027-03-01 02:15"), f("direct", 1842, 845, 0)]).but).toEqual(["takes 11 h longer", "has 1 more stop", "leaves in the middle of the night"]);
});

test("a long detour is not the best choice in Business either", () => {
  const offers = [f("slow", 4830, 1505, 1, "2027-03-01 02:15"), f("direct", 5526, 845, 0)];
  expect(pickTrip(offers, "Business").pick.id).toBe("direct");
  expect(pickTrip([f("stop", 5000, 900, 1), f("direct", 9500, 845, 0)], "Business").pick.id).toBe("stop");
});

test("a big saving still wins", () => {
  expect(pickTrip([f("stop", 600, 700, 1), f("direct", 2000, 420, 0)]).pick.id).toBe("stop");
});

test("a 2 am departure loses to the same price in the morning", () => {
  expect(pickTrip([f("night", 300, 60, 0, "2027-03-01 02:10"), f("day", 310, 60, 0)]).pick.id).toBe("day");
});

test("works with one offer, no times, or nothing", () => {
  expect(pickTrip([{ id: "a", price: 24 }]).reasons).toEqual(["Lowest price"]);
  expect(pickTrip([])).toBe(null);
  expect(pickHotel([])).toBe(null);
});

test("hotels weigh guest ratings, and distrust a few perfect reviews", () => {
  const h = (id, price, rating, reviews) => ({ id, price, rating, reviews });
  expect(pickHotel([h("bad", 100, 2.4, 900), h("good", 130, 4.6, 2000)]).pick.id).toBe("good");
  expect(pickHotel([h("few", 220, 5, 3), h("many", 200, 4.5, 2000)]).pick.id).toBe("many");
  expect(pickHotel([h("bad", 190, 2.6, 800), h("good", 410, 4.5, 2310)]).pick.id).toBe("good");
  expect(pickHotel([h("bad", 190, 2.6, 800), h("good", 410, 4.5, 2310)]).but).toEqual(["guests only give it 2.6 out of 5"]);
  expect(pickHotel([h("palace", 2000, 4.9, 5000), h("good", 200, 4.4, 1000)]).pick.id).toBe("good");
});

test("links open the same search on other sites", () => {
  expect(otherSites({ mode: "flight", from: "KUL", to: "LHR", date: "2027-01-24" })[0][1]).toBe("https://www.skyscanner.com/transport/flights/kul/lhr/270124/");
  expect(otherSites({ mode: "flight", from: "KUL", to: "LHR", date: "2027-01-24", cabin: "Business", adults: 2 })[0][1]).toContain("?cabinclass=business&adultsv2=2");
  expect(otherSites({ mode: "flight", from: "KUL", to: "LHR", date: "2027-03-17", returnDate: "2027-03-27" })[0][1]).toBe("https://www.skyscanner.com/transport/flights/kul/lhr/270317/270327/");
  expect(otherSites({ mode: "hotel", city: "Kuala Lumpur", checkIn: "2027-01-24", checkOut: "2027-01-26", adults: 2 })[0][1]).toContain("ss=Kuala%20Lumpur&checkin=2027-01-24");
});

test("prices for a family are weighed like the same trip for one person", () => {
  const one = [f("slow", 1610, 1505, 1), f("direct", 1842, 845, 0)];
  const four = one.map((o) => ({ ...o, price: o.price * 4 }));
  expect(pickTrip(four, "Economy", 4).pick.id).toBe(pickTrip(one, "Economy").pick.id);
});
