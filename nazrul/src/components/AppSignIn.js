import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { signInWithPopup, signOut } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { auth, googleProvider } from "./firebase";
import { AuthLayout, GoogleMark } from "./AuthKit";
import { API_BASE } from "../lib/apiConfig";
import { errorMessage } from "../lib/auth";
import { t } from "../lib/i18n";
import london from "../img/assets/travel/london.jpg";

/** Opened by the phone app: sign in with Google here, then go back to the app. */
export default function AppSignIn() {
  const [params] = useSearchParams();
  const challenge = params.get("challenge") || "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const ready = auth && /^[a-f0-9]{64}$/.test(challenge);

  async function go() {
    setError("");
    setBusy(true);
    try {
      const { user } = await signInWithPopup(auth, googleProvider);
      const idToken = await user.getIdToken();
      const { data } = await axios.post(`${API_BASE}/auth/app/complete`, { idToken, challenge });
      signOut(auth).catch(() => {}); // the app keeps the session, not this browser
      const back = `bookingflex://signin?code=${data.code}`;
      setLink(back);
      window.location.assign(back);
    } catch (err) {
      if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err?.code)) {
        setError(
          err?.code === "auth/popup-blocked"
            ? "Your browser blocked the Google window. Tap the button again and choose Allow."
            : errorMessage(err, "Google sign-in didn't work. Please try again."),
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout image={london} kicker={t("Welcome back")} title={t("Your next trip starts here.")} text="">
      <header className="bf26-auth-head">
        <h1>{link ? "You're signed in" : "Sign in to the app"}</h1>
        <p>
          {link
            ? "Go back to the BookingFlex app to continue."
            : ready
              ? "Choose your Google account. You'll return to the BookingFlex app."
              : "Please open the BookingFlex app and tap Continue with Google again."}
        </p>
      </header>
      {link ? (
        <a className="bf26-primary bf26-cta" href={link}>
          Open BookingFlex
        </a>
      ) : (
        ready && (
          <button type="button" className="bf26-auth-google" onClick={go} disabled={busy}>
            {busy ? <Loader2 size={17} className="bf26-spin" /> : <GoogleMark />} {busy ? "Connecting…" : t("Continue with Google")}
          </button>
        )
      )}
      {error && (
        <p className="bf26-auth-alert" role="alert">
          {error}
        </p>
      )}
    </AuthLayout>
  );
}
