import { clock, daysLater, filterFlights, lowestBy, stopGroup } from "./liveFlights";

const offers = [
  { id: "a", price: 1842, stops: 0, airlines: ["Malaysia Airlines"], departs: "2027-01-24 09:35", minutes: 845 },
  { id: "b", price: 1610, stops: 1, airlines: ["Gulf Air"], departs: "2027-01-24 02:15", minutes: 1505 },
  { id: "c", price: 2110, stops: 3, airlines: ["Emirates", "Gulf Air"], departs: "2027-01-24 21:00", minutes: null },
];
const ids = (list) => list.map((o) => o.id).join("");

test("filters work alone and together, and none means all", () => {
  expect(ids(filterFlights(offers, {}))).toBe("abc");
  expect(ids(filterFlights(offers, { stops: [0, 2] }))).toBe("ac");
  expect(ids(filterFlights(offers, { airlines: ["Gulf Air"] }))).toBe("bc");
  expect(ids(filterFlights(offers, { slots: [(h) => h < 5, (h) => h >= 18] }))).toBe("bc");
  expect(ids(filterFlights(offers, { maxMinutes: 900 }))).toBe("ac"); // an unknown length is kept
  expect(ids(filterFlights(offers, { airlines: ["Gulf Air"], stops: [1] }))).toBe("b");
});

test("shows the lowest price for each choice", () => {
  expect([...lowestBy(offers, stopGroup)]).toEqual([[0, 1842], [1, 1610], [2, 2110]]);
  expect(lowestBy(offers, (o) => o.airlines).get("Gulf Air")).toBe(1610);
});

test("counts the days until landing from the local dates", () => {
  expect(daysLater("2027-01-31 21:40", "2027-02-01 06:40")).toBe(1);
  expect(daysLater("2027-01-24 09:15", "2027-01-24 15:25")).toBe(0);
  expect(daysLater("2027-01-24 09:15", "")).toBe(0);
  expect(clock("2027-01-24 9:15")).toBe("09:15");
});
