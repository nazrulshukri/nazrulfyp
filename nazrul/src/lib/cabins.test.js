import { CABINS, cabinFare, cabinOf, inCabin } from "./cabins";
import { generateMockFlights } from "../mockdata/flights";
import { generateMockReturnFlights1 } from "../mockdata/returnlondon";
import { flightTotals } from "./flightPricing";
import { otherSites } from "./smartPick";

test("each cabin costs more than the one before, and Economy is unchanged", () => {
  for (const price of [129, 459, 3459]) {
    const fares = CABINS.map((c) => cabinFare(price, c.id));
    expect(fares[0]).toBe(price);
    expect(fares).toEqual([...fares].sort((a, b) => a - b));
    expect(new Set(fares).size).toBe(4);
  }
});

test("unknown or missing cabins fall back to Economy", () => {
  expect(cabinOf(undefined).id).toBe("Economy");
  expect(cabinOf("Cargo").id).toBe("Economy");
});

test("the chosen cabin and its fare stay on the flight and reach the total", () => {
  const [economy] = generateMockFlights("2027-01-10", "", "A", "B");
  const [business] = inCabin([economy], "Business");
  expect(business.cabin).toBe("Business");
  expect(economy.cabin).toBeUndefined();
  expect(flightTotals(business, null, 2).outbound).toBe(cabinFare(economy.price, "Business") * 2);
});

test("sample flight numbers look like flight numbers, and never use MH360, MH370 or MH17", () => {
  const all = [...generateMockFlights("2027-01-10", "", "A", "B"), ...generateMockReturnFlights1("2027-01-10", "2027-01-20", "A", "B")];
  all.forEach((f) => {
    expect(f.flightNumber).toMatch(/^[A-Z0-9]{2}\d{1,4}$/);
    expect(["MH360", "MH370", "MH17"]).not.toContain(f.flightNumber);
  });
});

test("links to other sites keep the cabin", () => {
  const s = { mode: "flight", from: "KUL", to: "LHR", date: "2027-01-24" };
  expect(otherSites(s)[0][1]).not.toMatch(/cabinclass/);
  expect(otherSites({ ...s, cabin: "Premium Economy" })[0][1]).toMatch(/\?cabinclass=premiumeconomy$/);
  expect(decodeURIComponent(otherSites({ ...s, cabin: "Business" })[1][1])).toMatch(/business class/);
});
