import React, { Suspense, lazy, useEffect, useState } from "react";
import { Armchair, Box, Check, ChevronDown, DoorOpen, Grid3x3, Plane, X } from "lucide-react";
import { formatPrice } from "../../lib/currency";
import { EXIT_ROWS, OCCUPIED, ROWS, SEAT_PRICE, hasLegroom, pickSeat, seatKind } from "./seats";
import "./seatmap.css";

// three.js is large, so it's only downloaded when someone opens the seat map.
const SeatMap3D = lazy(() => import("./SeatMap3D"));

/** If the 3D part can't load or crashes, fall back to the flat map. */
class Safe extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    this.props.onFail(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function FlatMap({ selected, maxSeats, onPick }) {
  const seat = (row, letter) => {
    const id = `${row}${letter}`;
    const taken = OCCUPIED.includes(id);
    const mine = selected.includes(id);
    return (
      <button
        key={id}
        type="button"
        className={`bf26-seat ${mine ? "is-selected" : ""} ${taken ? "is-taken" : ""}`}
        onClick={() => onPick(id)}
        disabled={taken || (!mine && maxSeats > 1 && selected.length >= maxSeats)}
        aria-pressed={mine}
        aria-label={`Seat ${id}, ${seatKind(id).toLowerCase()}${hasLegroom(id) ? ", extra legroom" : ""}${taken ? ", taken" : ""}`}
      >
        {mine ? <Check size={14} /> : letter}
      </button>
    );
  };
  return (
    <div className="bf26-cabin">
      <div className="bf26-cabin-nose">
        <Plane size={18} /> Front of aircraft
      </div>
      <div className="bf26-cabin-grid">
        {ROWS.map((row) => (
          <React.Fragment key={row}>
            {EXIT_ROWS.includes(row) && (
              <div className="bf26-cabin-exit">
                <span>
                  <DoorOpen size={13} /> Exit
                </span>
                <span>
                  Exit <DoorOpen size={13} />
                </span>
              </div>
            )}
            {["A", "B", "C"].map((l) => seat(row, l))}
            <span className="bf26-cabin-row">{row}</span>
            {["D", "E", "F"].map((l) => seat(row, l))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/** Choose seats in a 3D cabin, or on a flat map. Reports the seat ids chosen. */
export default function SeatPicker({ setSelectedSeats, initialSelectedSeats = [], maxSeats = 9, route }) {
  const [selected, setSelected] = useState(initialSelectedSeats);
  const [open, setOpen] = useState(initialSelectedSeats.length > 0);
  const [view, setView] = useState("3d");
  const [no3d, setNo3d] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setSelectedSeats(selected);
  }, [selected, setSelectedSeats]);

  function choose(id) {
    const next = pickSeat(selected, id, maxSeats);
    if (next) {
      setSelected(next);
      setNote("");
    } else if (OCCUPIED.includes(id)) setNote(`Seat ${id} is already taken.`);
    else setNote(`You've chosen all ${maxSeats} seats. Tap one of yours to free it first.`);
  }
  const fail = (error) => {
    console.warn("3D seat map unavailable:", error && error.message);
    setNo3d(true);
    setView("map");
  };

  return (
    <div className="bf26-seats">
      <button type="button" className="bf26-seats-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Armchair size={20} />
        <span>
          <strong>{selected.length ? `${selected.length} of ${maxSeats} seat${maxSeats > 1 ? "s" : ""} chosen` : "Choose your seats"}</strong>
          <small>{formatPrice(SEAT_PRICE, { whole: true })} per seat · or get one assigned free at check-in</small>
        </span>
        {selected.length > 0 && <em>{selected.join(", ")}</em>}
        <ChevronDown size={18} className="bf26-chev" />
      </button>

      {open && (
        <div className="bf26-cabin-wrap">
          <div className="sm-bar">
            <div className="bf26-seat-legend">
              <span>
                <i className="is-free" /> Available
              </span>
              <span>
                <i className="is-selected" /> Yours
              </span>
              <span>
                <i className="is-taken" /> Taken
              </span>
            </div>
            {!no3d && (
              <div className="sm-switch" role="group" aria-label="Seat map style">
                <button type="button" aria-pressed={view === "3d"} onClick={() => setView("3d")}>
                  <Box size={15} /> 3D cabin
                </button>
                <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>
                  <Grid3x3 size={15} /> Flat map
                </button>
              </div>
            )}
          </div>

          {view === "3d" ? (
            <Safe onFail={fail}>
              <Suspense fallback={<div className="sm3 is-loading">Preparing your cabin…</div>}>
                <SeatMap3D selected={selected} occupied={OCCUPIED} route={route} onPick={choose} onFail={fail} />
              </Suspense>
            </Safe>
          ) : (
            <FlatMap selected={selected} maxSeats={maxSeats} onPick={choose} />
          )}

          <p className="sm-note" role="status">
            {note}
          </p>
          {selected.length > 0 && (
            <ul className="sm-chosen" aria-label="Your seats">
              {selected.map((id) => (
                <li key={id}>
                  <strong>{id}</strong>
                  <span>
                    {seatKind(id)}
                    {hasLegroom(id) ? " · extra legroom" : ""}
                  </span>
                  <span>{formatPrice(SEAT_PRICE, { whole: true })}</span>
                  <button type="button" aria-label={`Remove seat ${id}`} onClick={() => choose(id)}>
                    <X size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
