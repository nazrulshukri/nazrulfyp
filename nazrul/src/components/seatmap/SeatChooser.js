import React, { useEffect, useMemo, useState } from "react";
import { Box, ChevronDown, Info, X } from "lucide-react";
import { API_BASE } from "../../lib/apiConfig";
import { airportMeta } from "../../lib/travelMeta";
import SeatCabin, { ChosenSeats } from "./SeatCabin";
import { exampleCabin } from "./seats";

/** Seat maps for one direction from our flight partner, or {} when there are none. */
async function loadMaps(flight) {
  const res = await fetch(`${API_BASE}/duffel/seats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      from: airportMeta(flight.origin).code,
      to: airportMeta(flight.destination).code,
      date: String(flight.departure).slice(0, 10),
      cabin: flight.cabin || "Economy",
      flights: flight.legs.map((l) => l.no),
    }),
    signal: AbortSignal.timeout(28_000),
  });
  const data = await res.json();
  return res.ok && data.maps ? data : {};
}

/**
 * Ask for exact seats on a real flight, one cabin per plane.
 * `value` is { "WY 822": ["12A"], … }.
 */
export default function SeatChooser({ flights, value = {}, onChange, people = 1 }) {
  const legs = useMemo(() => flights.filter((f) => f?.legs?.length).flatMap((f, trip) => f.legs.map((l) => ({ ...l, trip, flight: f }))), [flights]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [maps, setMaps] = useState({}); // by trip: { maps, exact }; missing while it loads
  const leg = legs[at];
  const trip = leg?.trip;
  const flight = leg?.flight;
  const got = maps[trip];

  useEffect(() => {
    if (!open || !flight || got) return undefined;
    let on = true;
    loadMaps(flight)
      .catch(() => ({}))
      .then((data) => on && setMaps((m) => ({ ...m, [trip]: data })));
    return () => {
      on = false;
    };
  }, [open, flight, trip, got]);

  const real = got?.maps && (got.maps[leg.no] || got.maps["*"]);
  const layout = useMemo(() => real || exampleCabin(leg?.plane, leg?.flight.cabin), [real, leg]);
  if (!legs.length) return null;

  const mine = value[leg.no] || [];
  const all = legs.flatMap((l) => value[l.no] || []);
  const set = (seats) => {
    const { [leg.no]: _old, ...rest } = value;
    onChange(seats.length ? { ...rest, [leg.no]: seats } : rest);
  };

  return (
    <div className="bf26-seats">
      <button type="button" className="bf26-seats-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Box size={20} />
        <span>
          <strong>Pick a seat in the 3D cabin</strong>
          <small>
            {legs.length} {legs.length === 1 ? "flight" : "flights"} · tap a seat, then see the view from it
          </small>
        </span>
        {all.length > 0 && <em>{all.join(", ")}</em>}
        <ChevronDown size={18} className="bf26-chev" />
      </button>
      {open && (
        <div className="bf26-cabin-wrap">
          {legs.length > 1 && (
            <div className="sm-legs" role="group" aria-label="Which flight">
              {legs.map((l, i) => (
                <button key={`${l.trip}-${l.no}`} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                  <strong>
                    {l.from} → {l.to}
                  </strong>
                  <small>{value[l.no]?.length ? `Seat ${value[l.no].join(", ")}` : l.no}</small>
                </button>
              ))}
            </div>
          )}
          {got ? (
            <SeatCabin key={`${at}-${real ? "map" : "example"}`} layout={layout} cabin={leg.flight.cabin || "Economy"} selected={mine} onChange={set} maxSeats={people} route={`${leg.from} → ${leg.to}`} />
          ) : (
            <div className="sm3 is-loading" role="status">
              Preparing your cabin…
            </div>
          )}
          <ChosenSeats seats={mine} layout={layout} onRemove={(id) => set(mine.filter((s) => s !== id))}>
            <X size={15} />
          </ChosenSeats>
          {got && (
            <p className="tx-note sm-about">
              <Info size={16} />
              <span>
                {real ? (
                  <>
                    <strong>Test seat map.</strong> {got.exact ? "It's for this flight, but which seats are taken is test data." : "It's from our flight partner's test airline, not your plane."}
                  </>
                ) : (
                  <>
                    <strong>Example {leg.plane ? `${leg.plane} ` : ""}cabin.</strong> Your plane may have a different layout, and we can't see which seats are free yet.
                  </>
                )}{" "}
                Your seat is a request. The airline decides.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
