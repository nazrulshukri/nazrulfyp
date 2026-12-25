import { itemFromOrder, normalizeBooking, stageOf } from "./tripItems";
import { guideFor } from "./tripGuide";
import { airportByCode } from "./airports";

const flight = (from, to) =>
  normalizeBooking({
    kind: "flight",
    bookingId: "abc123",
    amount: 500,
    outboundFlight: { origin: airportByCode(from).value, destination: airportByCode(to).value, airline: "Malaysia Airlines", flightNumber: "MH1", departure: "2027-03-10T15:00:00", arrival: "2027-03-10T17:00:00" },
  });

test("flights know their codes and whether they are domestic", () => {
  const home = flight("KUL", "PEN");
  expect(home.title).toBe("KUL → PEN");
  expect(home.domestic).toBe(true);
  expect(flight("KUL", "LHR").domestic).toBe(false);
});

test("the board moves a trip from ahead to now to done", () => {
  const f = flight("KUL", "PEN");
  expect(stageOf(f, new Date("2027-03-01T00:00:00").getTime())).toBe("ahead");
  expect(stageOf(f, new Date("2027-03-10T16:00:00").getTime())).toBe("now");
  expect(stageOf(f, new Date("2027-03-11T00:00:00").getTime())).toBe("done");
  expect(stageOf({ ...f, status: "cancelled" }, 0)).toBe("done");
});

test("the guide asks for 2 hours at home and 3 hours abroad", () => {
  const at = (f) => (f.start - guideFor(f).find((s) => s.id === "airport").when) / 3600000;
  expect(at(flight("KUL", "PEN"))).toBe(2);
  expect(at(flight("KUL", "LHR"))).toBe(3);
});

test("bookings from the server work for every type", () => {
  const base = { reference: "R1", startAt: "2027-03-10T07:00:00Z", endAt: "2027-03-12T03:00:00Z", amountMyr: 90, createdAt: "2027-01-01T00:00:00Z" };
  const hotel = itemFromOrder({ ...base, kind: "hotel", title: "Sea View", destination: "Penang" });
  expect(hotel.place).toBe("Penang");
  expect(guideFor(hotel).some((s) => /tourism tax/.test(s.text))).toBe(true);
  const train = itemFromOrder({ ...base, kind: "train", title: "KLS → IPH", origin: "KL Sentral", destination: "Ipoh" });
  expect(train.to).toEqual({ code: "IPH", city: "Ipoh" });
  expect(guideFor(train).length).toBeGreaterThan(3);
  expect(itemFromOrder({ ...base, kind: "flight", title: "KUL → BKI" }).domestic).toBe(true);
  expect(itemFromOrder({ ...base, kind: "flight", title: "KUL → LHR" }).domestic).toBe(false);
  expect(itemFromOrder({ kind: "train" })).toBe(null);
});
