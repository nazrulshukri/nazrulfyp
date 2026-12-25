import { API_BASE } from "./apiConfig";
import { authHeaders } from "./adminAccess";

async function call(path, body) {
  const res = await fetch(`${API_BASE}/news/vouchers/${path}`, {
    method: body ? "POST" : "GET",
    headers: { ...authHeaders(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data.vouchers;
}

/** The vouchers this traveller collected, newest first. */
export const myVouchers = () => call("mine");
/** Adds vouchers to the traveller's own list and returns the whole list. */
export const collectVouchers = (ids) => call("collect", { ids });
export const hasEnded = (v) => Boolean(v.validUntil) && new Date(v.validUntil) < new Date();
