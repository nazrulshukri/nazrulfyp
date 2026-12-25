import React, { useEffect, useState } from "react";
import axios from "axios";
import { Check, KeyRound, Loader2, Lock } from "lucide-react";
import { AuthField, StrengthMeter } from "../AuthKit";
import { API_BASE } from "../../lib/apiConfig";
import { errorMessage, getSession, passwordStrength } from "../../lib/auth";

const URL = `${API_BASE}/account/password`;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` } });

/** Add a password to a Google or code account, or change an existing one. */
export default function PasswordCard() {
  const [has, setHas] = useState(null);
  const [form, setForm] = useState({ current: "", next: "", again: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    let live = true;
    axios
      .get(URL, auth())
      .then(({ data }) => live && setHas(data.hasPassword))
      .catch((err) => live && setMsg({ error: true, text: errorMessage(err, "Could not check your password. Please refresh.") }));
    return () => {
      live = false;
    };
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const errors = {
    current: has && !form.current && "Type your current password",
    next: !passwordStrength(form.next).checks.length && "Use at least 8 characters",
    again: form.again !== form.next && "Passwords don't match",
  };

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (errors.current || errors.next || errors.again) return;
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await axios.post(URL, { currentPassword: form.current, password: form.next }, auth());
      setHas(true);
      setForm({ current: "", next: "", again: "" });
      setTouched(false);
      setMsg({ text: data.message });
    } catch (err) {
      setMsg({ error: true, text: errorMessage(err, "Could not save your password. Please try again.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="hub-card" id="password">
      <div className="hub-card-head">
        <h2>
          <KeyRound size={18} /> Password
        </h2>
      </div>
      {has !== null && (
        <>
          <p className="hub-muted">
            {has
              ? "Change the password you use on the website and in the iPhone app."
              : "Your account has no password yet. Add one to sign in with your email on the website and in the iPhone app."}
          </p>
          <form className="bf26-auth-form hub-password" onSubmit={submit} noValidate>
            <input type="email" autoComplete="username" value={getSession()?.email || ""} readOnly hidden />
            {has && (
              <AuthField
                id="password-current"
                label="Current password"
                icon={Lock}
                type="password"
                autoComplete="current-password"
                value={form.current}
                onChange={set("current")}
                error={touched && errors.current}
              />
            )}
            <AuthField
              id="password-new"
              label="New password"
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={form.next}
              onChange={set("next")}
              error={touched && errors.next}
            />
            <StrengthMeter password={form.next} />
            <AuthField
              id="password-again"
              label="Type it again"
              icon={Lock}
              type="password"
              autoComplete="new-password"
              value={form.again}
              onChange={set("again")}
              error={touched && errors.again}
            />
            <button type="submit" className="hub-btn" disabled={busy}>
              {busy ? <Loader2 size={16} className="hub-spin" /> : <Check size={16} />} {has ? "Change password" : "Set password"}
            </button>
          </form>
        </>
      )}
      {msg && (
        <p className={msg.error ? "hub-error" : "hub-muted"} role={msg.error ? "alert" : "status"}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
