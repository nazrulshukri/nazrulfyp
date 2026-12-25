import { ExtrasRows } from "./TripExtras";
import { chargeNote } from "../lib/currency";
import { API_BASE } from "../lib/apiConfig";
import axios from "axios";
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, CircleAlert, Mail, Users, Armchair, ShieldCheck, Plane } from "lucide-react";
import PaymentPanel, { ProcessingOverlay } from "./PaymentPanel";
import { AirlineBadge } from "./AirlineBadge";
import { BookingSteps } from "./flightresults";
import { saveBookingForUser, formatMoney } from "../lib/bookingStorage";
import { recordOrder } from "../lib/orders";
import { namesOnly } from "../lib/travellers";
import { cabinLook } from "./CabinLook";
import { cabinOf } from "../lib/cabins";
import { airportMeta, formatDay } from "../lib/travelMeta";
import "./paymentmethod.css";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const time = (value) =>
  new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function Leg({ label, flight }) {
  if (!flight) return null;
  const from = airportMeta(flight.origin);
  const to = airportMeta(flight.destination);
  return (
    <div className="bf26-mini-leg">
      <AirlineBadge name={flight.airline} size={36} src={flight.logo} />
      <span>
        <small>
          {label} · {formatDay(flight.departure)}
        </small>
        <strong>
          {from.code} {time(flight.departure)} <ArrowRight size={13} /> {to.code} {time(flight.arrival)}
        </strong>
        <small>
          {flight.airline} · {flight.flightNumber} · {cabinOf(flight.cabin).id}
        </small>
      </span>
    </div>
  );
}

const PaymentMethodPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState(-1);
  const [failed, setFailed] = useState(false);

  const {
    bookingId,
    totalAmount,
    outboundFlight,
    returnFlight,
    passengerDetails,
    selectedSeats = [],
    selectedInsurance,
    extras,
    travellers,
    people = 1,
  } = location.state || {};

  if (!location.state) {
    return (
      <section className="bf-empty">
        <Plane size={36} />
        <h1>Your checkout has expired.</h1>
        <p>This can happen after a refresh. Choose your flights again to continue.</p>
        <Link className="bf-primary" to="/">
          Search flights <ArrowRight size={16} />
        </Link>
      </section>
    );
  }

  const email = passengerDetails?.email;
  const real = Boolean(outboundFlight?.real);
  const steps = real ? ["Checking your details", "Sending your booking request"] : ["Authorising payment", "Issuing your e-ticket", `Emailing your ticket to ${email}`];

  // A real flight: nothing is charged and no ticket is issued, so it is saved as a request.
  async function sendRequest() {
    setFailed(false);
    setStep(1);
    const request = {
      kind: "flight", bookingId, amount: totalAmount, status: "Requested", paymentMethod: "Not paid", email,
      outboundFlight, returnFlight, passengerDetails, extras, people, paidAt: new Date().toISOString(),
    };
    // Birth dates go to BookingFlex only. This browser keeps just the names.
    if (!(await recordOrder(email, { ...request, travellers }))) {
      setStep(-1);
      setFailed(true);
      return;
    }
    saveBookingForUser(localStorage.getItem("userEmail") || email, request);
    const { email: sentTo, ...rest } = request;
    const ticket = { ...rest, sentTo, travellers: namesOnly(travellers) };
    sessionStorage.setItem("lastFlightTicket", JSON.stringify(ticket));
    navigate("/ticketpage", { state: ticket, replace: true });
  }

  async function pay({ method, label, detail }) {
    if (real) return sendRequest();
    setStep(0);
    await wait(1100);
    setStep(1);
    await wait(700);
    setStep(2);

    const paidAt = new Date().toISOString();
    const paymentData = {
      bookingId,
      paymentMethod: label,
      paymentDetail: detail,
      amount: totalAmount,
      status: "Confirmed",
      // Never send or persist raw card, CVV or bank details.
      paymentDetails: { method },
      email,
      outboundFlight,
      returnFlight,
      passengerDetails,
      selectedSeats,
      selectedInsurance,
      people,
      paidAt,
    };

    let emailStatus = "sent";
    try {
      const response = await axios.post(`${API_BASE}/submit-payment`, paymentData, { timeout: 25000 });
      if (!response.data?.success) emailStatus = "failed";
    } catch (error) {
      console.warn("Ticket email could not be sent:", error?.response?.data || error.message);
      emailStatus = "failed";
    }

    const userEmail = localStorage.getItem("userEmail") || email;
    if (userEmail) saveBookingForUser(userEmail, { ...paymentData, kind: "flight", emailStatus });

    // "email" at the top level of route state is read by the header as a sign-in,
    // so the ticket keeps the address under "sentTo" instead.
    const { email: sentTo, ...rest } = paymentData;
    const ticket = { ...rest, sentTo, emailStatus };
    sessionStorage.setItem("lastFlightTicket", JSON.stringify(ticket));
    setStep(3);
    await wait(500);
    navigate("/ticketpage", { state: ticket });
    return undefined;
  }

  const seatsTotal = selectedSeats.length * 20;
  const insurance = Number(selectedInsurance?.price) || 0;

  return (
    <div className={`bf26-page bf26-checkout ${cabinLook(outboundFlight?.cabin)}`}>
      <div className="bf26-results-top">
        <button type="button" className="bf-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Back to traveller details
        </button>
        <BookingSteps current="Payment" tripType={returnFlight ? "return" : "oneway"} />
      </div>

      <header className="bf26-checkout-head">
        <span className="bf26-kicker">Final step</span>
        <h1>Secure payment</h1>
      </header>

      <div className="bf26-checkout-layout">
        <section className="bf26-panel">
          <div className="bf26-panel-head">
            <span className="bf26-step-no">
              <ShieldCheck size={17} />
            </span>
            <div>
              <h2>How would you like to pay?</h2>
              <p>{real ? "Choose a method to finish your booking request." : "Choose a method. Your e-ticket is issued as soon as payment is confirmed."}</p>
            </div>
          </div>
          {real && (
            <p className="fr-warn" role="note">
              <CircleAlert size={20} />
              <span>
                <strong>Test payment.</strong> No money is taken and no airline ticket is bought. Please don't type your real card number.
              </span>
            </p>
          )}
          {failed && <p className="hub-error" role="alert">Your request wasn't saved. Please try again.</p>}
          <PaymentPanel
            test={real}
            amountLabel={formatMoney(totalAmount)} amountNote={chargeNote(totalAmount)}
            defaultEmail={email}
            onPay={pay}
            disabled={step >= 0}
          />
        </section>

        <aside className="bf26-summary">
          <div className="bf26-summary-card">
            <span className="bf26-kicker">Your trip</span>
            <Leg label="Outbound" flight={outboundFlight} />
            <Leg label="Return" flight={returnFlight} />
            <div className="bf26-summary-rows">
              <p>
                <span>
                  <Users size={13} /> {people} {people === 1 ? "traveller" : "travellers"} ·{" "}
                  {passengerDetails?.firstName} {passengerDetails?.lastName}
                </span>
              </p>
              {real && <ExtrasRows extras={extras} />}
              {!real && (
                <>
              <p>
                <span>
                  <Armchair size={13} /> Seats {selectedSeats.length ? `(${selectedSeats.join(", ")})` : ""}
                </span>
                <strong>{formatMoney(seatsTotal)}</strong>
              </p>
              <p>
                <span>
                  <ShieldCheck size={13} /> {selectedInsurance?.name ? `${selectedInsurance.name} protection` : "No protection"}
                </span>
                <strong>{formatMoney(insurance)}</strong>
              </p>
                </>
              )}
              <p>
                <span>Booking reference</span>
                <strong className="bf26-mono">{bookingId}</strong>
              </p>
            </div>
            <div className="bf26-summary-total">
              <span>Total to pay</span>
              <strong>{formatMoney(totalAmount)}</strong>
            </div>
            {!real && (
            <p className="bf26-email-note">
              <Mail size={15} />
              <span>
                Your e-ticket and boarding passes will be emailed to <strong>{email}</strong>
              </span>
            </p>
            )}
          </div>
        </aside>
      </div>

      {step >= 0 && <ProcessingOverlay steps={steps} current={step} title={real ? "Sending your request" : undefined} />}
    </div>
  );
};

export default PaymentMethodPage;
