import React, { useState } from "react";
import { t } from "../lib/i18n";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import axios from "axios";
import { Mail, ArrowLeft, Send, MailCheck, Loader2 } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { EMAIL_RE, errorMessage } from "../lib/auth";
import { isNativeApp, SITE_URL } from "../lib/native";
import { auth } from "./firebase";
import { AuthLayout, AuthField, GoogleMark } from "./AuthKit";
import london from "../img/assets/travel/london.jpg";

const ForgotPassword = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [google, setGoogle] = useState(false);
  const [email, setEmail] = useState(location.state?.email || "");
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const invalid = !EMAIL_RE.test(email.trim()) && "Enter a valid email address";

  // Google confirms who owns the address, so no email is needed.
  async function resetWithGoogle() {
    setError("");
    // Google refuses to run inside apps, so the app does this in the browser.
    if (isNativeApp) return window.location.assign(`${SITE_URL}/forgotpassword`);
    setGoogle(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const { user } = await signInWithPopup(auth, provider);
      const idToken = await user.getIdToken();
      signOut(auth).catch(() => {});
      const { data } = await axios.post(`${API_BASE}/auth/google-reset`, { idToken });
      navigate(`/reset-password/${data.token}`);
    } catch (err) {
      if (err?.code !== "auth/popup-closed-by-user" && err?.code !== "auth/cancelled-popup-request") {
        setError(
          err?.code === "auth/popup-blocked"
            ? "Your browser blocked the Google window. Allow pop-ups for this site, then try again."
            : errorMessage(err, "Google couldn't confirm it's you. Please try again."),
        );
      }
    } finally {
      setGoogle(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setError("");
    setLoading(true);
    try {
      const { data } = await axios.post(`${API_BASE}/forgotpassword`, { email: email.trim() });
      setSent(data.message);
    } catch (err) {
      setError(errorMessage(err, "We couldn't send the email. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      image={london}
      kicker="Account help"
      title={t("Back on track in a minute.")}
      text="Reset it with Google in seconds, or get a secure link by email."
    >
      <header className="bf26-auth-head">
        <h1>{t("Forgot your password?")}</h1>
        <p>{auth || isNativeApp ? "Use Google to choose a new password now. No email needed." : t("Enter the email you signed up with.")}</p>
      </header>
      {sent ? (
        <div className="bf26-auth-done">
          <MailCheck size={30} />
          <h2>{t("Check your inbox")}</h2>
          <p>{sent} The link works for 1 hour. Look in your spam folder if it doesn't arrive.</p>
          <Link className="bf26-primary bf26-cta" to="/signin" state={{ prefillEmail: email.trim() }}>
            {t("Back to sign in")}
          </Link>
        </div>
      ) : (
        <form className="bf26-auth-form" onSubmit={submit} noValidate>
          {(auth || isNativeApp) && (
            <>
              <button type="button" className="bf26-auth-google" onClick={resetWithGoogle} disabled={google}>
                {google ? <Loader2 size={17} className="bf26-spin" /> : <GoogleMark />} {google ? "Connecting…" : "Reset with Google"}
              </button>
              <div className="bf26-auth-or">
                <span>or by email</span>
              </div>
            </>
          )}
          <AuthField
            id="forgot-email"
            label={t("Email")}
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched && invalid}
          />
          {error && (
            <p className="bf26-auth-alert" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="bf26-primary bf26-cta" disabled={loading}>
            {loading ? <Loader2 size={17} className="bf26-spin" /> : <Send size={16} />}
            {loading ? "Sending…" : "Send reset link"}
          </button>
          <Link className="bf26-auth-back" to="/signin">
            <ArrowLeft size={15} /> {t("Back to sign in")}
          </Link>
        </form>
      )}
    </AuthLayout>
  );
};

export default ForgotPassword;
