// The cabins both seat maps (3D and flat) draw.
// A layout is { groups: [["A","B","C"],["D","E","F"]], rows: [{ n, exit, seats: { A: { taken } } }] }:
// one group between aisles, and a row only holds the seats it really has.
const cabin = (groups, count, exits, taken = []) => ({
  groups,
  rows: Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    exit: exits.includes(i + 1), // an exit door is just ahead of this row
    seats: Object.fromEntries(groups.flat().map((l) => [l, taken.includes(`${i + 1}${l}`) ? { taken: true } : {}])),
  })),
});
const abc = (text) => text.split(" ").map((g) => [...g]);

export const OCCUPIED = ["2B", "4E", "6A", "8F", "10C", "12D", "3C", "9A", "11F"];
export const SEAT_PRICE = 20; // MYR
/** The cabin on our sample flights. */
export const SAMPLE = cabin(abc("ABC DEF"), 14, [1, 8], OCCUPIED);

/** A typical cabin for this kind of plane. No seat is marked taken: we don't know. */
export function exampleCabin(plane, cabinName = "Economy") {
  const p = String(plane || "");
  const big = /777|380/.test(p) ? "ABC DEFG HJK" : /787|350/.test(p) ? "ABC DEF HJK" : /330|340|767/.test(p) ? "AC DEFG HK" : "";
  if (/business|first/i.test(cabinName)) return big ? cabin(abc("A DG K"), 8, [1]) : cabin(abc("AC DF"), 5, [1]);
  return big ? cabin(abc(big), 20, [1, 11]) : cabin(abc("ABC DEF"), 20, [1, 11]);
}

export const seatIds = (layout) => layout.rows.flatMap((r) => layout.groups.flat().filter((l) => r.seats[l]).map((l) => `${r.n}${l}`));
export const takenIn = (layout) => layout.rows.flatMap((r) => Object.keys(r.seats).filter((l) => r.seats[l].taken).map((l) => `${r.n}${l}`));

export function seatKind(id, layout = SAMPLE) {
  const letter = id.slice(-1);
  const { groups } = layout;
  if (letter === groups[0][0] || letter === groups[groups.length - 1].slice(-1)[0]) return "Window";
  return groups.some((g) => g[0] === letter || g[g.length - 1] === letter) ? "Aisle" : "Middle";
}
export const hasLegroom = (id, layout = SAMPLE) => Boolean(layout.rows.find((r) => r.n === parseInt(id, 10))?.exit);

/**
 * The seats chosen after tapping `id`. Tapping a chosen seat removes it. A
 * lone traveller's seat simply moves; a group that is full keeps its seats
 * (null means "nothing changed, tell them why").
 */
export function pickSeat(selected, id, max, occupied = OCCUPIED) {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  if (occupied.includes(id)) return null;
  if (selected.length < max) return [...selected, id];
  return max === 1 ? [id] : null;
}
