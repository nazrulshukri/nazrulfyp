// Extras a traveller can ask for with a real flight. The airline (or insurer)
// sets the price and we don't have it, so a choice never changes the total.
export const EXTRAS = [
  { id: "seat", label: "Seat", none: "Any seat", options: ["Window", "Aisle", "Seats together", "Extra legroom"] },
  { id: "bag", label: "Checked bag", none: "Only what's included", options: ["Add up to 20 kg", "Add up to 25 kg", "Add up to 30 kg", "Add 2 bags"] },
  { id: "food", label: "Food", none: "Standard meal, if included", options: ["Halal", "Vegetarian", "Vegan", "Gluten free", "Child meal"] },
  { id: "insurance", label: "Travel insurance", none: "No insurance", options: ["Ask for a price"] },
];

const SEAT = /^\d{1,3}[A-Z]$/;

/** What the traveller asked for: [["Seat", "Window"], …]. Unknown values are dropped. */
export function chosenExtras(extras) {
  const seats = Object.entries(extras?.seats || {})
    .map(([flight, ids]) => [`Seat on ${flight}`, ids.filter((id) => SEAT.test(id)).join(", ")])
    .filter(([, ids]) => ids);
  return [...EXTRAS.filter((x) => x.options.includes(extras?.[x.id])).map((x) => [x.label, extras[x.id]]), ...seats];
}

/** One line for the saved order: "Seat: Window · Food: Halal". */
export const extrasText = (extras) => chosenExtras(extras).map(([label, value]) => `${label}: ${value}`).join(" · ");
