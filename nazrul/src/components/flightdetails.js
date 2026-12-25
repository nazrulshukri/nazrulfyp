import TripExtras from "./TripExtras";
import React, { useEffect, useMemo, useState } from "react";
import { formatPrice } from "../lib/currency";
import {
  Plane,
  User,
  Mail,
  ShieldCheck,
  ShieldPlus,
  Shield,
  ShieldOff,
} from "lucide-react";
import { AirlineBadge } from "./AirlineBadge";
import { daysLater } from "../lib/liveFlights";
import PhoneField, { isValidPhone } from "./PhoneField";
import { airportMeta, formatDay, minutesToLabel } from "../lib/travelMeta";
import { cabinOf } from "../lib/cabins";
import FlightWeather from "./FlightWeather";
import SeatPicker from "./seatmap/SeatPicker";
import "./flightdetails.css";

const time = (value) =>
  new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

function LegCard({ label, flight }) {
  const from = airportMeta(flight.origin);
  const to = airportMeta(flight.destination);
  const mins = flight.minutes || Math.round((new Date(flight.arrival) - new Date(flight.departure)) / 60000);
  const later = daysLater(flight.departure, flight.arrival);
  return (
    <article className="bf26-leg">
      <header>
        <span className="bf26-leg-label">{label}</span>
        <span>{formatDay(flight.departure, { year: "numeric" })}</span>
      </header>
      <div className="bf26-leg-body">
        <div className="bf26-flight-airline">
          <AirlineBadge name={flight.airline} size={40} src={flight.logo} />
          <span>
            <strong>{flight.airline}</strong>
            <small>{flight.flightNumber || "—"} · {cabinOf(flight.cabin).id}</small>
          </span>
        </div>
        <div className="bf26-flight-times">
          <div>
            <strong>{time(flight.departure)}</strong>
            <span>{from.code}</span>
          </div>
          <div className="bf26-flight-path">
            <small>{minutesToLabel(mins)}</small>
            <span aria-hidden="true">
              <i />
              {flight.nonStop === false && <b />}
              <Plane size={14} />
            </span>
            <small className={flight.nonStop !== false ? "is-direct" : ""}>
              {flight.nonStop === false ? `${flight.stops || 1} stop${flight.stops > 1 ? "s" : ""} ${(flight.via || []).join(", ")}` : "Direct"}
            </small>
          </div>
          <div>
            <strong>
              {time(flight.arrival)}
              {later !== 0 && <sup>{later > 0 ? `+${later}` : later}</sup>}
            </strong>
            <span>{to.code}</span>
          </div>
        </div>
      </div>
      <footer>
        <span>{flight.origin}</span>
        <span>→</span>
        <span>{flight.destination}</span>
      </footer>
      <FlightWeather compact from={from.code} to={to.code} departs={flight.departure} arrives={flight.arrival} />
    </article>
  );
}

export function FlightDetails({ outboundFlight, returnFlight }) {
  if (!outboundFlight) return <p>No flight details available.</p>;
  return (
    <div className="bf26-legs">
      <LegCard label="Outbound" flight={outboundFlight} />
      {returnFlight && <LegCard label="Return" flight={returnFlight} />}
    </div>
  );
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Field({ id, label, icon: Icon, error, ...props }) {
  return (
    <label className={`bf26-input ${error ? "has-error" : ""}`} htmlFor={id}>
      <span>{label}</span>
      <div>
        <Icon size={17} aria-hidden="true" />
        <input id={id} aria-invalid={!!error} {...props} />
      </div>
      {error && <small role="alert">{error}</small>}
    </label>
  );
}

const PassengerForm = ({ setPassengerDetails, initialPassengerDetails = {}, real }) => {
  const [values, setValues] = useState({
    firstName: initialPassengerDetails.firstName || "",
    lastName: initialPassengerDetails.lastName || "",
    email: initialPassengerDetails.email || "",
    phone: initialPassengerDetails.phone || "",
  });
  const [touched, setTouched] = useState({});

  useEffect(() => {
    setPassengerDetails(values);
  }, [values, setPassengerDetails]);

  const errors = {
    firstName: !values.firstName.trim() && "Enter a first name",
    lastName: !values.lastName.trim() && "Enter a last name",
    email: !emailPattern.test(values.email) && "Enter a valid email address",
    phone: !isValidPhone(values.phone) && "Enter a valid mobile number",
  };
  const bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues((v) => ({ ...v, [key]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
    error: touched[key] ? errors[key] : "",
  });

  return (
    <div className="bf26-form-grid">
      <Field
        id="passenger-first"
        label="First name"
        icon={User}
        placeholder="As shown on passport"
        autoComplete="given-name"
        {...bind("firstName")}
      />
      <Field
        id="passenger-last"
        label="Last name"
        icon={User}
        placeholder="As shown on passport"
        autoComplete="family-name"
        {...bind("lastName")}
      />
      <Field
        id="passenger-email"
        label="Email"
        icon={Mail}
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
        {...bind("email")}
      />
      <PhoneField
        id="passenger-phone"
        value={values.phone}
        onChange={(phone) => setValues((v) => ({ ...v, phone }))}
        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
        error={touched.phone ? errors.phone : ""}
      />
      <p className="bf26-note bf26-form-note">
        {real ? "Used only for this booking request." : "We’ll send your e-ticket and trip updates to this email."}
      </p>
    </div>
  );
};

const insuranceOptions = [
  {
    id: 4,
    name: "No protection",
    description: "Travel without cover.",
    price: 0,
    icon: ShieldOff,
  },
  {
    id: 1,
    name: "Basic",
    description: "Trip cancellation and lost luggage.",
    price: 20,
    icon: Shield,
  },
  {
    id: 2,
    name: "Standard",
    description: "Adds medical and emergency assistance.",
    price: 50,
    icon: ShieldCheck,
    badge: "Popular",
  },
  {
    id: 3,
    name: "Premium",
    description: "Full cover incl. interruption and delay.",
    price: 80,
    icon: ShieldPlus,
  },
];

const InsuranceSelection = ({ setSelectedInsurance, initialSelectedInsurance = null }) => {
  const [chosen, setChosen] = useState(initialSelectedInsurance);
  return (
    <div className="bf26-protect" role="radiogroup" aria-label="Travel protection">
      {insuranceOptions.map((option) => {
        const Icon = option.icon;
        const active = chosen?.id === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={active ? "is-active" : ""}
            onClick={() => {
              const value = {
                id: option.id,
                name: option.name,
                description: option.description,
                price: option.price,
              };
              setChosen(value);
              setSelectedInsurance(value);
            }}
          >
            {option.badge && <em>{option.badge}</em>}
            <Icon size={22} />
            <strong>{option.name}</strong>
            <small>{option.description}</small>
            <span>{option.price ? formatPrice(option.price, { whole: true }) : "Free"}</span>
          </button>
        );
      })}
    </div>
  );
};

const FlightDetailsPage = ({
  outboundFlight,
  returnFlight,
  initialPassengerDetails = {},
  initialSelectedSeats = [],
  initialSelectedInsurance = null,
  onPassengerDetailsChange,
  onSelectedSeatsChange,
  onSelectedInsuranceChange,
  people = 1,
  extras,
  onExtrasChange,
}) => {
  const noop = () => {};
  const flights = useMemo(() => [outboundFlight, returnFlight].filter(Boolean), [outboundFlight, returnFlight]);
  return (
    <div className="bf26-checkout-sections">
      <section className="bf26-panel">
        <div className="bf26-panel-head">
          <span className="bf26-step-no">1</span>
          <div>
            <h2>Your trip</h2>
            <p>Check the flights and times before you continue.</p>
          </div>
        </div>
        <FlightDetails outboundFlight={outboundFlight} returnFlight={returnFlight} />
      </section>

      <section className="bf26-panel">
        <div className="bf26-panel-head">
          <span className="bf26-step-no">2</span>
          <div>
            <h2>Lead traveller</h2>
            <p>
              Booking for {people} {people === 1 ? "traveller" : "travellers"}.
              Names must match travel documents.
            </p>
          </div>
        </div>
        <PassengerForm
          setPassengerDetails={onPassengerDetailsChange || noop}
          initialPassengerDetails={initialPassengerDetails}
          real={outboundFlight?.real}
        />
      </section>

      {outboundFlight?.real && (
        <section className="bf26-panel">
          <div className="bf26-panel-head">
            <span className="bf26-step-no">3</span>
            <div>
              <h2>Seat, bags, food and insurance</h2>
              <p>Tell us what you'd like. You can skip this.</p>
            </div>
          </div>
          <TripExtras value={extras} onChange={onExtrasChange || noop} people={people} flights={flights} />
        </section>
      )}

      {!outboundFlight?.real && (
        <>

      <section className="bf26-panel">
        <div className="bf26-panel-head">
          <span className="bf26-step-no">3</span>
          <div>
            <h2>Seats</h2>
            <p>Sit together, or pick the window. Up to {people} seat{people > 1 ? "s" : ""}.</p>
          </div>
        </div>
        <SeatPicker
          setSelectedSeats={onSelectedSeatsChange || noop}
          initialSelectedSeats={initialSelectedSeats}
          maxSeats={people}
          route={outboundFlight ? `${airportMeta(outboundFlight.origin).code} → ${airportMeta(outboundFlight.destination).code}` : undefined}
        />
      </section>

      <section className="bf26-panel">
        <div className="bf26-panel-head">
          <span className="bf26-step-no">4</span>
          <div>
            <h2>Travel protection</h2>
            <p>Cover for the unexpected. You can skip this.</p>
          </div>
        </div>
        <InsuranceSelection
          setSelectedInsurance={onSelectedInsuranceChange || noop}
          initialSelectedInsurance={initialSelectedInsurance}
        />
      </section>
        </>
      )}
    </div>
  );
};

export default FlightDetailsPage;
