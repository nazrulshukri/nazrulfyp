import React from "react";
import { Armchair, Baby, CircleCheck, Info, Leaf, Luggage, MoonStar, ShieldCheck, ShieldOff, Ticket, Utensils, Vegan, WheatOff } from "lucide-react";
import { EXTRAS, chosenExtras } from "../lib/tripExtras";
import SeatChooser from "./seatmap/SeatChooser";
import { AisleIcon, LegroomIcon, TogetherIcon, TwoBagsIcon, WindowIcon } from "./TripIcons";
import "./TripExtras.css";

const ICONS = { seat: Armchair, bag: Luggage, food: Utensils, insurance: ShieldCheck };

// The cards of Premium Economy, Business and First: icon, one line, icon size.
const CARDS = {
  "Any seat": [Armchair, "The airline chooses"],
  Window: [WindowIcon, "A view and a quiet side"],
  Aisle: [AisleIcon, "Easy to stand up"],
  "Seats together": [TogetherIcon, "Side by side"],
  "Extra legroom": [LegroomIcon, "Room to stretch"],
  "Only what's included": [Ticket, "Your ticket's allowance"],
  "Add up to 20 kg": [Luggage, "One medium suitcase", 18],
  "Add up to 25 kg": [Luggage, "One large suitcase", 22],
  "Add up to 30 kg": [Luggage, "One very large suitcase", 27],
  "Add 2 bags": [TwoBagsIcon, "Two suitcases", 26],
  "Standard meal, if included": [Utensils, "From the airline's menu"],
  Halal: [MoonStar, "Prepared the halal way"],
  Vegetarian: [Leaf, "No meat or fish"],
  Vegan: [Vegan, "Nothing from animals"],
  "Gluten free": [WheatOff, "No wheat, barley or rye"],
  "Child meal": [Baby, "Simple food for children"],
  "No insurance": [ShieldOff, "Travel without cover"],
  "Ask for a price": [ShieldCheck, "We add it to your request"],
};

function Choice({ words, cards }) {
  if (!cards) return <span>{words}</span>;
  const [Icon, line, size = 24] = CARDS[words];
  return (
    <span className="tx-card">
      <i>
        <Icon size={size} strokeWidth={1.5} />
      </i>
      <strong>{words}</strong>
      <small>{line}</small>
      <CircleCheck size={18} />
    </span>
  );
}

/** Seat, bag, food and insurance wishes for a real flight. `cards` is the look of the higher cabins. */
export default function TripExtras({ value = {}, onChange, people = 1, flights = [], cards = false }) {
  return (
    <div className="tx">
      {EXTRAS.map(({ id, label, none, options }) => {
        const Icon = ICONS[id];
        return (
          <fieldset key={id}>
            <legend>
              <Icon size={17} /> {label}
            </legend>
            <div className={cards ? `tx-cards has-${options.length + 1}` : "tx-options"}>
              {["", ...options].map((option) => (
                <label key={option || "none"}>
                  <input type="radio" name={`extra-${id}`} checked={(value[id] || "") === option} onChange={() => onChange({ ...value, [id]: option })} />
                  <Choice words={option || none} cards={cards} />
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
