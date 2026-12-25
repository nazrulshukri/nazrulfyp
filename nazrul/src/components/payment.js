import { API_BASE } from "../lib/apiConfig";
import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ArrowRight, Lock, BedDouble, Plane } from "lucide-react";

import FlightDetails from "./flightdetails";
import { contactErrors } from "./flightdetails";
import CabinBand, { cabinLook } from "./CabinLook";
import { ExtrasRows } from "./TripExtras";
import { travellerErrors, travellersFor } from "../lib/travellers";
import { BookingSteps } from "./flightresults";
import { formatMoney } from "../lib/bookingStorage";

import "./payment.css";
import { flightTotals } from "../lib/flightPricing";

const Payment = ({ user }) => {
  const navigate = useNavigate();
  const { state } = useLocation();

  const {
    selectedOutboundFlight,
    selectedReturnFlight,


    outboundFlight: outboundFlightOld,
    returnFlight: returnFlightOld,


    passengerDetails: passengerDetailsFromState,
    selectedInsurance: selectedInsuranceFromState,
    selectedSeats: selectedSeatsFromState = [],
  } = state || {};

  const outboundFlight = outboundFlightOld || selectedOutboundFlight;
  const returnFlight = returnFlightOld || selectedReturnFlight;

  const people = Number(state?.people || state?.totalPeople) || 1;
  const totals = flightTotals(outboundFlight, returnFlight, people, selectedSeatsFromState.length, selectedInsuranceFromState?.price);

  const [travellers, setTravellers] = useState(() => state?.travellers || travellersFor(state?.passengers, people));
  const [contact, setContact] = useState({ email: passengerDetailsFromState?.email || "", phone: passengerDetailsFromState?.phone || "" });
  const [openTraveller, setOpenTraveller] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [selectedInsurance, setSelectedInsurance] = useState(selectedInsuranceFromState || null);
  const [selectedSeats, setSelectedSeats] = useState(selectedSeatsFromState || []);
  const [extras, setExtras] = useState(state?.extras || {}); // real flights only
  const returnPrice = totals.returning;

  const insurancePrice = Number(selectedInsurance?.price) || 0;
  const totalSeatPrice = (selectedSeats?.length || 0) * 20;

  if (!outboundFlight) {
    return (
      <section className="bf-empty">
        <Plane size={36} />
        <h1>No flight selected yet.</h1>
        <p>Choose your flights first, then come back to add traveller details.</p>
        <Link className="bf-primary" to="/">
          Search flights <ArrowRight size={16} />
        </Link>
      </section>
    );
  }

  const outboundPrice = totals.outbound;
  const real = Boolean(outboundFlight.real);
  const taxes = real ? 0 : 50;

  const totalAmount = {
    flightPrice: outboundPrice + returnPrice,
    taxes,
    serviceCharges: totalSeatPrice + insurancePrice,
    total:
      outboundPrice +
      returnPrice +
      taxes +
      totalSeatPrice +
      insurancePrice,
  };

  const lastFlightDay = String((returnFlight || outboundFlight).departure || "").slice(0, 10);

  /** Opens the first thing that still needs fixing. */
  const firstProblem = () => {
    const at = travellers.findIndex((t) => Object.keys(travellerErrors(t, lastFlightDay)).length);
    if (at >= 0) {
      setOpenTraveller(at);
      return `traveller-${at}-${Object.keys(travellerErrors(travellers[at], lastFlightDay))[0]}`;
    }
    const [field] = Object.keys(contactErrors(contact));
    return field ? `passenger-${field}` : "";
  };

  const handleBooking = async () => {
    const problem = firstProblem();
    if (problem) {
      setShowErrors(true);
      setTimeout(() => {
        const field = document.getElementById(problem);
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: "center" });
      }, 60);
      return;
    }
    const [lead] = travellers;
    const passengerDetails = { firstName: lead.firstName.trim(), lastName: lead.lastName.trim(), email: contact.email.trim(), phone: contact.phone };

    const bookingData = {
      outboundFlight,
      returnFlight,
      passengerDetails,
      selectedSeats,
      selectedInsurance,
      returnPrice,
      totalAmount,
      userId: passengerDetails.email,
      people,
    };

    let bookingId = (real ? "REQ-" : "TEMP-") + Date.now() + (real ? Math.random().toString(36).slice(2, 8) : "");

    // A real flight is only saved once the traveller finishes the last step.
    if (!real) try {
      const response = await axios.post(
        `${API_BASE}/process-payment`,
        bookingData,
        { timeout: 10000 }
      );

      if (response.data?.success) {
        bookingId = response.data.bookingId || bookingId;
      }
    } catch (error) {
      console.error("Backend error:", error);
    }

    // So that going back shows what was typed.
    navigate("/payment", { replace: true, state: { ...state, passengerDetails, travellers, extras, selectedSeats, selectedInsurance } });
    navigate("/paymentmethod", {
      state: {
        bookingId,
        people,
        totalAmount: totalAmount.total,
        outboundFlight,
        returnFlight,
        passengerDetails,
        selectedSeats,
        selectedInsurance,
        returnPrice,
        ...(real ? { extras, travellers } : {}),
      },
    });
  };

  const legs = [
    [returnFlight?.included ? "Return ticket, both flights" : "Outbound flight", outboundPrice],
    ...(returnFlight && !returnFlight.included ? [["Return flight", returnPrice]] : []),
  ];

  return (
    <div className={`bf26-page bf26-checkout ${cabinLook(outboundFlight.cabin)}`}>
      <div className="bf26-results-top">
        <button type="button" className="bf-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Back to flights
        </button>
        <BookingSteps
          current="Traveller details"
          tripType={returnFlight ? "return" : "oneway"}
        />
      </div>

      <header className="bf26-checkout-head">
        <span className="bf26-kicker">Almost there</span>
        <h1>Review and add traveller details</h1>
      </header>
      <CabinBand cabin={outboundFlight.cabin} />

      <div className="bf26-checkout-layout">
        <FlightDetails
          outboundFlight={outboundFlight}
          returnFlight={returnFlight}
          returnPrice={returnPrice}
          travellers={travellers}
          onTravellersChange={setTravellers}
          contact={contact}
          onContactChange={setContact}
          lastFlightDay={lastFlightDay}
          showErrors={showErrors}
          openTraveller={openTraveller}
          onOpenTraveller={setOpenTraveller}
          initialSelectedSeats={selectedSeats}
          initialSelectedInsurance={selectedInsurance}
          onSelectedSeatsChange={setSelectedSeats}
          onSelectedInsuranceChange={setSelectedInsurance}
          people={people}
          extras={extras}
          onExtrasChange={setExtras}
        />

        <aside className="bf26-summary">
          <div className="bf26-summary-card">
            <span className="bf26-kicker">
              Price summary · {people} {people === 1 ? "traveller" : "travellers"}
            </span>
            <div className="bf26-summary-rows">
              {legs.map(([label, amount]) => (
                <p key={label}>
                  <span>{label}</span>
                  <strong>{formatMoney(amount)}</strong>
                </p>
              ))}
              <p>
                <span>Taxes & fees</span>
                <strong>{real ? "Included" : formatMoney(totalAmount.taxes)}</strong>
              </p>
              {real && <ExtrasRows extras={extras} />}
              {!real && (
                <>
              <p>
                <span>
                  Seats{selectedSeats?.length ? ` (${selectedSeats.join(", ")})` : ""}
                </span>
                <strong>{formatMoney(totalSeatPrice)}</strong>
              </p>
              <p>
                <span>{selectedInsurance?.name ? `Protection · ${selectedInsurance.name}` : "Travel protection"}</span>
                <strong>{formatMoney(insurancePrice)}</strong>
              </p>
                </>
              )}
            </div>
            <div className="bf26-summary-total">
              <span>Total to pay</span>
              <strong>{formatMoney(totalAmount.total)}</strong>
            </div>
            <button type="button" className="bf26-primary bf26-cta" onClick={handleBooking}>
              Continue to payment <ArrowRight size={17} />
            </button>
            <p className="bf26-note">
              <Lock size={14} /> {real ? "Real price. Nothing is charged: you send a booking request." : "Sample booking. No real payment is taken on this page."}
            </p>
          </div>
          {state?.vacation?.city && (
            <Link to="/hotel" className="bf26-summary-extra">
              <BedDouble size={18} />
              <span>
                <strong>Add a stay in {state.vacation.city}</strong>
                <small>Complete your vacation package</small>
              </span>
              <ArrowRight size={16} />
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
};

export default Payment;
