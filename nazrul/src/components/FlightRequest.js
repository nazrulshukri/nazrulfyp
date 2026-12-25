import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CircleAlert, Clock, Receipt, Users } from "lucide-react";
import { formatMoney } from "../lib/bookingStorage";
import { pnrFor } from "../lib/ticketMeta";
import { airportMeta, formatDay } from "../lib/travelMeta";
import { FlightDetails } from "./flightdetails";
import { ExtrasRows } from "./TripExtras";
import { cabinLook } from "./CabinLook";
import { fullName } from "../lib/travellers";

/** The last page after booking a real flight. It is a request, so no boarding pass is shown. */
export default function FlightRequest({ ticket }) {
  const { outboundFlight, returnFlight, passengerDetails = {}, people = 1, amount, bookingId, paidAt, extras, travellers = [] } = ticket;
  const signedIn = Boolean(localStorage.getItem("token"));
  return (
    <div className={`bf26-page bf26-checkout fr ${cabinLook(outboundFlight.cabin)}`}>
      <header className="fr-head">
        <Clock size={34} />
        <span className="bf26-kicker">Request {pnrFor(bookingId)}</span>
        <h1>Booking request received</h1>
        <p>
          {airportMeta(outboundFlight.origin).city} to {airportMeta(outboundFlight.destination).city} · {formatDay(outboundFlight.departure, { year: "numeric" })}
        </p>
      </header>
      <p className="fr-warn" role="status">
        <CircleAlert size={20} />
        <span>
          <strong>This is not a ticket yet.</strong> No money was taken and no seat is held with the airline. Please don't go to the airport until you have an airline ticket.
        </span>
      </p>
      <div className="bf26-checkout-layout">
        <section className="bf26-panel">
          <FlightDetails outboundFlight={outboundFlight} returnFlight={returnFlight} />
        </section>
        <aside className="bf26-summary">
          <div className="bf26-summary-card">
            <span className="bf26-kicker">
              <Receipt size={14} /> Your request
            </span>
            <div className="bf26-summary-rows">
              <p>
                <span>Lead traveller</span>
                <strong>
                  {passengerDetails.firstName} {passengerDetails.lastName}
                </strong>
              </p>
              <p>
                <span>
                  <Users size={13} /> Travellers
                </span>
                <strong>{people}</strong>
              </p>
              {travellers.slice(1).map((t, i) => (
                <p key={i}>
                  <span>Traveller {i + 2}</span>
                  <strong>{fullName(t)}</strong>
                </p>
              ))}
              <ExtrasRows extras={extras} />
              <p>
                <span>Sent</span>
                <strong>{paidAt ? new Date(paidAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—"}</strong>
              </p>
              <p>
                <span>Paid</span>
                <strong>{formatMoney(0)}</strong>
              </p>
            </div>
            <div className="bf26-summary-total">
              <span>Flight price</span>
              <strong>{formatMoney(amount)}</strong>
            </div>
            <Link className="bf26-primary bf26-cta" to={signedIn ? "/dashboard?tab=bookings" : "/"}>
              {signedIn ? "My bookings" : "Back to home"} <ArrowRight size={17} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
