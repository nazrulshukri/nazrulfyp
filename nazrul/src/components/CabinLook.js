import React from "react";
import { BadgeCheck, Briefcase, Crown, HandPlatter, Luggage, Sofa, Utensils, Wine } from "lucide-react";
import { cabinOf } from "../lib/cabins";
import { LegroomIcon } from "./TripIcons";
import "./CabinLook.css";

const LOOKS = {
  "Premium Economy": {
    tone: "is-premium",
    Icon: Sofa,
    line: "More space, more comfort.",
    perks: [
      [Sofa, "Wider seat"],
      [LegroomIcon, "More legroom"],
      [Utensils, "Better meals"],
    ],
  },
  Business: {
    tone: "is-business",
    Icon: Briefcase,
    line: "Room to work, rest and arrive fresh.",
    perks: [
      [Sofa, "Large seat, often a flat bed"],
      [Wine, "Airport lounge"],
      [BadgeCheck, "Priority check-in"],
      [Luggage, "More baggage"],
    ],
  },
  First: {
    tone: "is-first",
    Icon: Crown,
    line: "The most space, privacy and care.",
    perks: [
      [Sofa, "Private seat or suite"],
      [Wine, "First class lounge"],
      [HandPlatter, "Fine dining"],
      [BadgeCheck, "Priority all the way"],
    ],
  },
};

/** Class names for a checkout page: "cabin-lux is-first", or "" in Economy. */
export const cabinLook = (cabin) => {
  const look = LOOKS[cabinOf(cabin).id];
  return look ? `cabin-lux ${look.tone}` : "";
};

/** The band above a Premium Economy, Business or First checkout. */
export default function CabinBand({ cabin }) {
  const { id } = cabinOf(cabin);
  const look = LOOKS[id];
  if (!look) return null;
  return (
    <section className="cl-band" aria-label={`${id} cabin`}>
      <span className="cl-crest" aria-hidden="true">
        <look.Icon size={26} strokeWidth={1.5} />
      </span>
      <div className="cl-words">
        <small>Your cabin</small>
        <h2>{id}</h2>
        <p>{look.line}</p>
      </div>
      <ul>
        {look.perks.map(([Icon, words]) => (
          <li key={words}>
            <Icon size={18} strokeWidth={1.5} /> {words}
          </li>
        ))}
      </ul>
      <p className="cl-small">Usually included. Each airline is different, so check with yours.</p>
    </section>
  );
}
