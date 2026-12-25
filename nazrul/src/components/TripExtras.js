import React from "react";
import { Armchair, Info, Luggage, ShieldCheck, Utensils } from "lucide-react";
import { EXTRAS, chosenExtras } from "../lib/tripExtras";
import SeatChooser from "./seatmap/SeatChooser";
import "./TripExtras.css";

const ICONS = { seat: Armchair, bag: Luggage, food: Utensils, insurance: ShieldCheck };

/** Seat, bag, food and insurance wishes for a real flight. */
export default function TripExtras({ value = {}, onChange, people = 1, flights = [] }) {
  return (
    <div className="tx">
      {EXTRAS.map(({ id, label, none, options }) => {
        const Icon = ICONS[id];
        return (
          <fieldset key={id}>
            <legend>
              <Icon size={17} /> {label}
            </legend>
            <div className="tx-options">
              {["", ...options].map((option) => (
                <label key={option || "none"}>
                  <input type="radio" name={`extra-${id}`} checked={(value[id] || "") === option} onChange={() => onChange({ ...value, [id]: option })} />
                  <span>{option || none}</span>
                </label>
              ))}
            </div>
            {id === "seat" && <SeatChooser flights={flights} value={value.seats} onChange={(seats) => onChange({ ...value, seats })} people={people} />}
          </fieldset>
        );
      })}
      <p className="tx-note">
        <Info size={16} />
        <span>
          <strong>These are requests{people > 1 ? " for all travellers" : ""}, not in your total.</strong> Each airline sets its own price for seats, bags and food, and an insurance company sets the price for cover.
        </span>
      </p>
    </div>
  );
}

/** The chosen extras as price-summary rows. */
export function ExtrasRows({ extras }) {
  return chosenExtras(extras).map(([label, value]) => (
    <p key={label}>
      <span>{label}</span>
      <strong className="tx-asked">
        {value}
        <small>Price not confirmed</small>
      </strong>
    </p>
  ));
}
