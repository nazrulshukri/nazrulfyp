import React, { useEffect, useState } from "react";
import { Armchair, ChevronDown, X } from "lucide-react";
import { formatPrice } from "../../lib/currency";
import SeatCabin, { ChosenSeats } from "./SeatCabin";
import { SEAT_PRICE, sampleCabin } from "./seats";

/** Choose seats on one of our sample flights. Reports the seat ids chosen. */
export default function SeatPicker({ setSelectedSeats, initialSelectedSeats = [], maxSeats = 9, route, cabin = "Economy" }) {
  const layout = sampleCabin(cabin);
  const [selected, setSelected] = useState(initialSelectedSeats);
  const [open, setOpen] = useState(initialSelectedSeats.length > 0);
  const price = formatPrice(SEAT_PRICE, { whole: true });

  useEffect(() => {
    setSelectedSeats(selected);
  }, [selected, setSelectedSeats]);

  return (
    <div className="bf26-seats">
      <button type="button" className="bf26-seats-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Armchair size={20} />
        <span>
          <strong>{selected.length ? `${selected.length} of ${maxSeats} seat${maxSeats > 1 ? "s" : ""} chosen` : "Choose your seats"}</strong>
          <small>{price} per seat · or get one assigned free at check-in</small>
        </span>
        {selected.length > 0 && <em>{selected.join(", ")}</em>}
        <ChevronDown size={18} className="bf26-chev" />
      </button>
      {open && (
        <div className="bf26-cabin-wrap">
          <SeatCabin layout={layout} cabin={cabin} selected={selected} onChange={setSelected} maxSeats={maxSeats} route={route} />
          <ChosenSeats seats={selected} layout={layout} price={price} onRemove={(id) => setSelected(selected.filter((s) => s !== id))}>
            <X size={15} />
          </ChosenSeats>
        </div>
      )}
    </div>
  );
}
