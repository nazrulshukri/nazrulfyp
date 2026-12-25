import { across, exampleCabin, hasLegroom, pickSeat, sampleCabin, seatIds, seatKind, takenIn } from "./seats";

test("adds a seat, and tapping it again removes it", () => {
  expect(pickSeat([], "5A", 2)).toEqual(["5A"]);
  expect(pickSeat(["5A"], "5B", 2)).toEqual(["5A", "5B"]);
  expect(pickSeat(["5A", "5B"], "5A", 2)).toEqual(["5B"]);
});
test("taken seats can't be chosen", () => {
  expect(pickSeat([], "2B", 1)).toBeNull();
});
test("a lone traveller's seat moves; a full group keeps its seats", () => {
  expect(pickSeat(["5A"], "7F", 1)).toEqual(["7F"]);
  expect(pickSeat(["5A", "5B"], "7F", 2)).toBeNull();
});
test("describes seats", () => {
  expect([seatKind("10A"), seatKind("10B"), seatKind("10C"), seatKind("10D"), seatKind("10F")]).toEqual(["Window", "Middle", "Aisle", "Aisle", "Window"]);
  expect(hasLegroom("8C")).toBe(true);
  expect(hasLegroom("9C")).toBe(false);
});
test("the example cabin has the plane's shape and no made-up taken seats", () => {
  const wide = exampleCabin("Boeing 787");
  expect(wide.groups.map((g) => g.length)).toEqual([3, 3, 3]);
  expect(takenIn(wide)).toEqual([]);
  expect(["1A", "1C", "1D", "1E", "1H", "1J", "1K"].map((id) => seatKind(id, wide))).toEqual(["Window", "Aisle", "Aisle", "Middle", "Aisle", "Middle", "Window"]);
  expect(exampleCabin("Airbus A330").groups.map((g) => g.length)).toEqual([2, 4, 2]);
  expect(exampleCabin("Boeing 737").groups.map((g) => g.length)).toEqual([3, 3]);
  expect(exampleCabin("Boeing 777", "Business").groups.map((g) => g.length)).toEqual([1, 2, 1]);
});
test("every cabin has its own seats, fewer towards the front", () => {
  const count = (c) => seatIds(exampleCabin("Boeing 777", c)).length;
  expect(["First", "Business", "Premium Economy", "Economy"].map(count)).toEqual([12, 32, 48, 200]);
  expect(seatIds(exampleCabin("", "First"))).toEqual(["1A", "1F", "2A", "2F"]);
  expect(seatIds(exampleCabin("Airbus A350", "Unknown"))).toHaveLength(180);
});
test("sample flights have a cabin for every class", () => {
  expect(["Economy", "Premium Economy", "Business", "First", "?"].map((c) => across(sampleCabin(c)))).toEqual(["3-3", "2-2", "2-2", "1-1", "3-3"]);
  expect(takenIn(sampleCabin("First"))).toEqual(["1A", "2F"]);
});
test("only seats that exist are listed", () => {
  const layout = { groups: [["A", "B"], ["C"]], rows: [{ n: 7, seats: { A: {}, C: { taken: true } } }] };
  expect(seatIds(layout)).toEqual(["7A", "7C"]);
  expect(takenIn(layout)).toEqual(["7C"]);
});
