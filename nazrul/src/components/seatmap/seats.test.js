import { hasLegroom, pickSeat, seatKind } from "./seats";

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
