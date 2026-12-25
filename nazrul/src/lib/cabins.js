// The cabins a traveller can choose. Sample fares are the economy fare times
// `fare`; real prices (Compare page) come from the price service instead.
export const CABINS = [
  { id: "Economy", fare: 1, cabinBag: "7 kg cabin", checked: "30 kg checked" },
  { id: "Premium Economy", fare: 1.6, cabinBag: "7 kg cabin", checked: "35 kg checked" },
  { id: "Business", fare: 3.2, cabinBag: "14 kg cabin", checked: "40 kg checked" },
  { id: "First", fare: 5.4, cabinBag: "14 kg cabin", checked: "50 kg checked" },
];

/** The cabin with that name; anything unknown (old bookings) is Economy. */
export const cabinOf = (id) => CABINS.find((c) => c.id === id) || CABINS[0];

/** A sample economy fare in another cabin, ending in 9 like the others. */
export function cabinFare(price, id) {
  const { fare } = cabinOf(id);
  return fare === 1 ? price : Math.round((price * fare) / 10) * 10 - 1;
}

export const inCabin = (flights, id) =>
  flights.map((f) => ({ ...f, cabin: cabinOf(id).id, price: cabinFare(f.price, id) }));
