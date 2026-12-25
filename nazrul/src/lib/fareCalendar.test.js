import { cheapDays, dayPrice } from "./fareCalendar";

test("marks the days within 5% of the cheapest one on screen", () => {
  const prices = { "2027-01-01": 1000, "2027-01-02": 1050, "2027-01-03": 1051, "2027-03-01": 500 };
  expect([...cheapDays(prices, ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"])]).toEqual(["2027-01-01", "2027-01-02"]);
  expect(cheapDays(prices, ["2027-01-01"]).size).toBe(0); // nothing to compare with
});

test("day prices stay short", () => {
  expect(dayPrice(1062)).toBe("1,062");
  expect(dayPrice(14490)).toBe("14.5K");
});
