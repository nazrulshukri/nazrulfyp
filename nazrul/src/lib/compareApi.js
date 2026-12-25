import { API_BASE } from "./apiConfig";
import { authHeaders } from "./adminAccess";

// Shared by the pages that show real prices.
/** Asks our price service. Throws with a message the traveller can read. */
export async function post(path, body) {
  const res = await fetch(`${API_BASE}/compare/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

/** How many people a flight price is for. */
export const peopleIn = (s) => (s?.adults || 1) + (s?.children || 0) + (s?.infants || 0);

/** The page for one flight: every site that sells it, with its price. */
export const dealUrl = (search, id, backId) => {
  const { from, to, date, returnDate, cabin, adults, children, infants } = search;
  return `/flight-deal?${new URLSearchParams({ from, to, date, ...(returnDate ? { return: returnDate, back: backId } : {}), cabin, adults, children, infants, id })}`;
};
