import React, { Suspense, lazy, useMemo, useState } from "react";
import { Box, Check, DoorOpen, Grid3x3, Plane } from "lucide-react";
import { across, cabinStyle, hasLegroom, pickSeat, seatKind, takenIn } from "./seats";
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

function FlatMap({ layout, selected, maxSeats, onPick }) {
  const seat = (row, letter) => {
    const id = `${row.n}${letter}`;
    if (!row.seats[letter]) return <span key={id} />;
    const { taken } = row.seats[letter];
    const mine = selected.includes(id);
    return (
      <button
        key={id}
        type="button"
        className={`bf26-seat ${mine ? "is-selected" : ""} ${taken ? "is-taken" : ""}`}
        onClick={() => onPick(id)}
        disabled={taken || (!mine && maxSeats > 1 && selected.length >= maxSeats)}
        aria-pressed={mine}
        aria-label={`Seat ${id}, ${seatKind(id, layout).toLowerCase()}${row.exit ? ", extra legroom" : ""}${taken ? ", taken" : ""}`}
      >
        {mine ? <Check size={14} /> : letter}
      </button>
    );
  };
  const wide = layout.groups.flat().length > 6;
  return (
    <div className={`bf26-cabin ${wide ? "is-wide" : ""}`}>
      <div className="bf26-cabin-nose">
        <Plane size={18} /> Front of aircraft
      </div>
      <div className="bf26-cabin-grid" style={{ gridTemplateColumns: layout.groups.map((g) => `repeat(${g.length}, minmax(0, 1fr))`).join(wide ? " 20px " : " 28px ") }}>
        {layout.rows.map((row) => (
          <React.Fragment key={row.n}>
            {row.exit && (
              <div className="bf26-cabin-exit">
                <span>
                  <DoorOpen size={13} /> Exit
                </span>
                <span>
                  Exit <DoorOpen size={13} />
                </span>
              </div>
            )}
            {layout.groups.map((group, i) => (
              <React.Fragment key={group.join("")}>
                {i > 0 && <span className="bf26-cabin-row">{row.n}</span>}
                {group.map((l) => seat(row, l))}
              </React.Fragment>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/** One cabin, in 3D or as a flat map. `onChange` gets the seats chosen in it. */
export default function SeatCabin({ layout, cabin = "Economy", selected, onChange, maxSeats = 1, route }) {
  const [view, setView] = useState("3d");
  const [no3d, setNo3d] = useState(false);
  const [note, setNote] = useState("");
  const taken = useMemo(() => takenIn(layout), [layout]);

  function choose(id) {
    const next = pickSeat(selected, id, maxSeats, taken);
    if (next) {
      onChange(next);
      setNote("");
    } else if (taken.includes(id)) setNote(`Seat ${id} is already taken.`);
    else setNote(`You've chosen all ${maxSeats} seats. Tap one of yours to free it first.`);
  }
  const fail = (error) => {
    console.warn("3D seat map unavailable:", error && error.message);
    setNo3d(true);
    setView("map");
  };

  return (
    <>
      <p className="sm-kind">
        <strong>{cabin}</strong> {cabinStyle(cabin).seat} · {across(layout)} across
      </p>
      <div className="sm-bar">
        <div className="bf26-seat-legend">
          <span>
            <i className="is-free" style={view === "3d" ? { background: cabinStyle(cabin).free } : undefined} /> {taken.length ? "Available" : "Seat"}
          </span>
          <span>
            <i className="is-selected" /> Yours
          </span>
          {taken.length > 0 && (
            <span>
              <i className="is-taken" /> Taken
            </span>
          )}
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
            <SeatMap3D layout={layout} cabin={cabin} occupied={taken} selected={selected} route={route} onPick={choose} onFail={fail} />
          </Suspense>
        </Safe>
      ) : (
        <FlatMap layout={layout} selected={selected} maxSeats={maxSeats} onPick={choose} />
      )}
      <p className="sm-note" role="status">
        {note}
      </p>
    </>
  );
}

/** The chosen seats, each with a button to remove it. */
export function ChosenSeats({ seats, layout, price, onRemove, children }) {
  if (!seats.length) return null;
  return (
    <ul className="sm-chosen" aria-label="Your seats">
      {seats.map((id) => (
        <li key={id}>
          <strong>{id}</strong>
          <span>
            {seatKind(id, layout)}
            {hasLegroom(id, layout) ? " · extra legroom" : ""}
          </span>
          {price && <span>{price}</span>}
          <button type="button" aria-label={`Remove seat ${id}`} onClick={() => onRemove(id)}>
            {children}
          </button>
        </li>
      ))}
    </ul>
  );
}
