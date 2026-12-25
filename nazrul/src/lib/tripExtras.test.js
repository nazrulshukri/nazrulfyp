import { orderFromBooking } from "./orders";
import { chosenExtras, extrasText } from "./tripExtras";

const flight = { real: true, origin: "Kuala Lumpur (KUL)", destination: "London (LHR)", airline: "Oman Air", flightNumber: "WY 822", departure: "2027-02-09T09:30:00", arrival: "2027-02-09T18:25:00" };

test("only the extras someone chose are listed", () => {
  expect(chosenExtras(undefined)).toEqual([]);
  expect(chosenExtras({ seat: "", food: "Pizza" })).toEqual([]);
  expect(extrasText({ food: "Halal", seat: "Window" })).toBe("Seat: Window · Food: Halal");
});

test("exact seats are listed by flight", () => {
  expect(extrasText({ seat: "Window", seats: { "WY 822": ["12A", "bad"], "WY 101": [] } })).toBe("Seat: Window · Seat on WY 822: 12A");
});

test("a real flight's order carries the extras and keeps its price", () => {
  const booking = { bookingId: "REQ-1", amount: 2656, outboundFlight: flight, passengerDetails: { firstName: "A" }, extras: { bag: "Add up to 20 kg" } };
  expect(orderFromBooking(booking)).toMatchObject({ request: true, amountMyr: 2656, extras: "Checked bag: Add up to 20 kg" });
  expect(orderFromBooking({ ...booking, extras: {} })).not.toHaveProperty("extras");
});
