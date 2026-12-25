// The cabin both seat pickers (3D and flat map) draw: 14 rows of ABC-DEF.
export const ROWS = Array.from({ length: 14 }, (_, i) => i + 1);
export const LETTERS = ["A", "B", "C", "D", "E", "F"];
export const EXIT_ROWS = [1, 8]; // an exit door is just ahead of these rows
export const OCCUPIED = ["2B", "4E", "6A", "8F", "10C", "12D", "3C", "9A", "11F"];
export const SEAT_PRICE = 20; // MYR

export const seatKind = (id) => {
  const letter = id.slice(-1);
  if (letter === "A" || letter === "F") return "Window";
  return letter === "C" || letter === "D" ? "Aisle" : "Middle";
};
export const hasLegroom = (id) => EXIT_ROWS.includes(parseInt(id, 10));

/**
 * The seats chosen after tapping `id`. Tapping a chosen seat removes it. A
 * lone traveller's seat simply moves; a group that is full keeps its seats
 * (null means "nothing changed, tell them why").
 */
export function pickSeat(selected, id, max, occupied = OCCUPIED) {
  if (occupied.includes(id)) return null;
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  if (selected.length < max) return [...selected, id];
  return max === 1 ? [id] : null;
}
