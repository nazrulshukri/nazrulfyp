// Client for customer service (backend/support.js).
import { API_BASE } from "./apiConfig";
import { authHeaders } from "./adminAccess";

export async function supportApi(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: { ...authHeaders(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

export const TOPICS = { flight: "Flight", train: "Train", hotel: "Hotel", payment: "Payment", account: "My account", other: "Something else" };
export const STATUS = { open: "Waiting for us", answered: "Answered", closed: "Closed" };

export const when = (at) =>
  new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
