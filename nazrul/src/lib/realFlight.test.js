import { airportMeta } from "./travelMeta";
import { flightTotals } from "./flightPricing";
import { orderFromBooking } from "./orders";
import { checkoutFlight, checkoutReturn } from "./realFlight";
import { normalizeBooking } from "./tripItems";

const search = { from: "KUL", to: "LHR", cabin: "Economy" };
const offer = {
  id: "WY 822+WY 101", price: 2148, airlines: ["Oman Air"], departs: "2027-01-24 09:30", arrives: "2027-01-24 18:25", from: "KUL", to: "LHR",
  minutes: 1015, stops: 1, via: ["MCT"], legs: [{ no: "WY 822" }, { no: "WY 101" }],
};

test("a real flight keeps its times, route and total price in our checkout", () => {
  const f = checkoutFlight(offer, search, { name: "Kiwi.com", price: 2180 });
  expect(f).toMatchObject({ real: true, flightNumber: "WY 822, WY 101", departure: "2027-01-24T09:30:00", arrival: "2027-01-24T18:25:00", price: 2180, seller: "Kiwi.com", nonStop: false });
  expect([airportMeta(f.origin).code, airportMeta(f.destination).code]).toEqual(["KUL", "LHR"]);
  // The price already covers everyone, with taxes.
  expect(flightTotals(f, { ...f, price: 1000 }, 2)).toMatchObject({ outbound: 2180, returning: 1000, taxes: 0, extras: 0, total: 3180 });
});

test("it is saved as a request, not a confirmed booking", () => {
  const booking = {
    kind: "flight", bookingId: "REQ-1", status: "Requested", amount: 2148, people: 2, paidAt: "2026-12-25T00:00:00Z",
    outboundFlight: checkoutFlight(offer, search), passengerDetails: { firstName: "Aina", lastName: "Lee", phone: "+60123456789" },
  };
  expect(orderFromBooking(booking)).toMatchObject({ request: true, title: "KUL → LHR", amountMyr: 2148, contact: "Aina Lee · +60123456789" });
  expect(normalizeBooking(booking).status).toBe("requested");
});

test("a return ticket has one price for both flights", () => {
  const back = { ...offer, id: "WY 102", from: "LHR", to: "KUL", departs: "2027-02-02 20:35", arrives: "2027-02-03 19:20", price: 3321, legs: [{ no: "WY 102" }] };
  const { outboundFlight, returnFlight } = checkoutReturn(offer, back, search, null);
  expect(flightTotals(outboundFlight, returnFlight, 2).total).toBe(3321);
  expect(airportMeta(returnFlight.origin).code).toBe("LHR");
  expect(orderFromBooking({ bookingId: "REQ-2", outboundFlight, returnFlight }).subtitle).toContain("return WY 102");
});
