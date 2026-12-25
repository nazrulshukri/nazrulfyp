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
/** The Economy cabin on our sample flights. */
export const SAMPLE = cabin(abc("ABC DEF"), 14, [1, 8], OCCUPIED);

const EXAMPLES = {
  // plane: [777 or 380, 787 or A350, A330 or 767, one aisle], then rows on a big and a small plane
  Economy: [["ABC DEFG HJK", "ABC DEF HJK", "AC DEFG HK", "ABC DEF"], 20, 20],
  "Premium Economy": [["AC DEFG HK", "AC DEF HK", "AC DEG HK", "AC DF"], 6, 4],
  Business: [["A DG K", "A DG K", "A DG K", "AC DF"], 8, 5],
  First: [["A EF K", "A EF K", "A EF K", "A F"], 3, 2],
};

/** The cabin on our sample flights, for any class. */
const SAMPLES = Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, name === "Economy" ? SAMPLE : cabin(abc(EXAMPLES[name][0][3]), EXAMPLES[name][2], [], ["1A", "2F", "4C"])]));
export const sampleCabin = (name) => SAMPLES[name] || SAMPLE;

/** A typical cabin for this kind of plane. No seat is marked taken: we don't know. */
export function exampleCabin(plane, cabinName = "Economy") {
  const at = [/777|380/, /787|350/, /330|340|767/].findIndex((p) => p.test(String(plane || "")));
  const [shapes, big, small] = EXAMPLES[cabinName] || EXAMPLES.Economy;
  return cabin(abc(at < 0 ? shapes[3] : shapes[at]), at < 0 ? small : big, shapes === EXAMPLES.Economy[0] ? [1, 11] : []);
}

/** Each cabin's seat colour (3D and legend) and what kind of seat it draws. */
const STYLES = {
  Economy: { free: "#a2927f", seat: "Standard seats" },
  "Premium Economy": { free: "#7189a3", seat: "Wider seats with leg rests" },
  Business: { free: "#c9b18b", seat: "Private pods" },
  First: { free: "#e2d5bd", seat: "Suites with sliding doors" },
};
export const cabinStyle = (name) => STYLES[name] || STYLES.Economy;
/** "1-2-1": how the seats are split by the aisles. */
export const across = (layout) => layout.groups.map((g) => g.length).join("-");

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
