// "Continue with Google" for the phone app. The app opens the website in the
// phone's browser; the website sends a one-time code back through
// bookingflex://signin, and the app swaps it (plus a secret only the app
// knows) for a session.
import axios from "axios";
import { App as NativeApp } from "@capacitor/app";
import { API_BASE } from "./apiConfig";
import { errorMessage, saveSession } from "./auth";
import { SITE_URL, isNativeApp } from "./native";

const PENDING = "appSignIn";
const FAILED = "appSignInError";

export async function startAppGoogleSignIn(redirectTo = "/dashboard") {
  const { data } = await axios.post(`${API_BASE}/auth/app/start`);
  localStorage.setItem(PENDING, JSON.stringify({ secret: data.secret, redirectTo }));
  // Capacitor hands addresses outside the app to the phone's browser.
  window.location.assign(`${SITE_URL}/app-signin?challenge=${data.challenge}`);
}

/** The one-time code in a bookingflex://signin link, or null. */
export function codeFromLink(link) {
  const match = /^bookingflex:\/\/signin\/?\?(.*)$/i.exec(String(link || ""));
  const code = match && new URLSearchParams(match[1]).get("code");
  return code && /^[a-f0-9]{64}$/.test(code) ? code : null;
}

export async function finishAppSignIn(link) {
  const code = codeFromLink(link);
  const pending = JSON.parse(localStorage.getItem(PENDING) || "null");
  if (!code || !pending) return null;
  localStorage.removeItem(PENDING);
  try {
    const { data } = await axios.post(`${API_BASE}/auth/app/exchange`, { code, secret: pending.secret });
    saveSession(data);
    // Only pages of this app, never another address.
    return /^\/(?![/\\])/.test(pending.redirectTo) ? pending.redirectTo : "/dashboard";
  } catch (err) {
    sessionStorage.setItem(FAILED, errorMessage(err, "Google sign-in didn't work. Please try again."));
    return "/signin";
  }
}

export function takeAppSignInError() {
  const message = sessionStorage.getItem(FAILED);
  sessionStorage.removeItem(FAILED);
  return message;
}

/** Call once at start-up. Does nothing on the website. */
export function listenForAppSignIn() {
  if (!isNativeApp) return;
  NativeApp.addListener("appUrlOpen", async ({ url }) => {
    const next = await finishAppSignIn(url);
    if (next) window.location.replace(next);
  });
}
