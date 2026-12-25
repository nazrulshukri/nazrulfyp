import React, { useEffect, useState } from "react";
import { CircleCheck, Loader2, Plane } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { authHeaders } from "../lib/adminAccess";

async function call(path = "", method = "GET") {
  const res = await fetch(`${API_BASE}/admin/duffel${path}`, { method, headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

/** Is the flight partner connected? Shows the steps until it is. */
export default function AdminDuffel() {
  const [state, setState] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    call().then(setState).catch((e) => setError(e.message));
  }, []);
  const check = async () => {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await call("/check", "POST"));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  return (
    <section className="ad-card ad-card-wide">
      <div className="ad-card-head">
        <h2>
          <Plane size={17} /> Duffel, flight partner
        </h2>
        <small>{!state ? "" : state.test ? "Test key added · no real bookings or money" : "Not connected"}</small>
      </div>
      {state && !state.test && (
        <>
          {state.set && <p className="ad-error">This isn't a test key. BookingFlex only accepts keys that start with duffel_test_ for now.</p>}
          <ol className="ad-steps">
            <li>In Duffel, keep Test mode on and open Developers, then Access tokens.</li>
            <li>Create a test token with read and write access, and copy it.</li>
            <li>In Vercel, open the project's Settings, then Environment Variables. Add DUFFEL_ACCESS_TOKEN and paste the token.</li>
            <li>Redeploy, then come back here and press Check Duffel.</li>
          </ol>
        </>
      )}
      {state?.test && (
        <button type="button" className="hub-btn" disabled={busy} onClick={check}>
          {busy ? <Loader2 size={16} className="hub-spin" /> : <Plane size={16} />} Check Duffel
        </button>
      )}
      {result && (
        <p role="status">
          <CircleCheck size={16} /> {result.offers ? `Duffel works: ${result.offers} test flights from ${result.airlines.join(", ")}.` : "The key works, but this search found no test flights."}{" "}
          {result.seats ? `The seat map has ${result.seats} seats.` : "No seat map came back."}
        </p>
      )}
      {error && <p className="ad-error" role="alert">{error}</p>}
    </section>
  );
}
