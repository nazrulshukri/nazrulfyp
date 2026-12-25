import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye } from "lucide-react";
import CabinScene from "./CabinScene";
import { hasLegroom, seatKind } from "./seats";

/** The 3D cabin. Drag to walk along it, tap a seat, or look out from a seat. */
export default function SeatMap3D({ layout, cabin, selected, occupied, route, onPick, onFail }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const pins = useRef(null);
  const slider = useRef(null);
  const pick = useRef(onPick);
  const fail = useRef(onFail);
  pick.current = onPick;
  fail.current = onFail;
  const [sitting, setSitting] = useState(null);
  const last = selected[selected.length - 1];
  const start = useRef(last);
  start.current = last;

  useEffect(() => {
    let s;
    try {
      s = new CabinScene(canvas.current, {
        layout,
        cabin,
        occupied,
        route,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onHover: (id) => {
          canvas.current.style.cursor = !id ? "grab" : occupied.includes(id) ? "not-allowed" : "pointer";
        },
        onPick: (id) => pick.current(id),
        // Written straight to the page: this runs on every animation frame.
        onFrame: ({ pins: list, progress }) => {
          if (slider.current && document.activeElement !== slider.current) slider.current.value = Math.round(progress * 100);
          const box = pins.current;
          if (!box) return;
          while (box.children.length < list.length) box.appendChild(document.createElement("span"));
          [...box.children].forEach((el, i) => {
            const p = list[i];
            el.hidden = !p;
            if (!p) return;
            const taken = occupied.includes(p.id);
            el.textContent = taken ? `${p.id} · Taken` : `${p.id} · ${seatKind(p.id, layout)}${hasLegroom(p.id, layout) ? " · Extra legroom" : ""}`;
            el.className = taken ? "is-taken" : "";
            // Keep the whole label inside the view, even at the edges.
            const half = el.offsetWidth / 2 + 4;
            const x = Math.max(half, Math.min(box.clientWidth - half, p.x));
            const off = p.x < -20 || p.x > box.clientWidth + 20;
            el.style.visibility = off ? "hidden" : "visible";
            el.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(30, p.y).toFixed(1)}px) translate(-50%, -100%)`;
          });
        },
      });
    } catch (error) {
      // No WebGL (old phone, blocked GPU): the flat map takes over.
      fail.current(error);
      return undefined;
    }
    scene.current = s;
    if (start.current) s.showSeat(start.current, true); // reopen at the seat already chosen
    const lost = (e) => {
      e.preventDefault();
      fail.current(new Error("The 3D view stopped."));
    };
    const el = canvas.current;
    el.addEventListener("webglcontextlost", lost);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      scene.current = null;
      s.dispose();
    };
  }, [layout, cabin, occupied, route]);

  useEffect(() => {
    if (scene.current) scene.current.setSelected(selected);
  }, [selected]);

  const sit = (id) => {
    setSitting(id);
    scene.current.sitIn(id);
  };
  const stand = () => {
    scene.current.showSeat(sitting);
    scene.current.standUp();
    setSitting(null);
  };

  return (
    <>
      <div className={`sm3 ${sitting ? "is-sitting" : ""}`}>
        <canvas ref={canvas} role="img" aria-label="3D aircraft cabin. Use the flat map to choose seats with a keyboard or screen reader." />
        <div className="sm3-pins" ref={pins} aria-hidden="true" />
      </div>
      <p className="sm3-hint">{sitting ? `View from ${sitting}. Drag to look around.` : "Drag to move along the cabin. Tap a seat to choose it."}</p>
      <div className="sm3-controls">
        {sitting ? (
          <button type="button" className="sm3-view" onClick={stand}>
            <ArrowLeft size={16} /> Back to cabin
          </button>
        ) : (
          <>
            <label className="sm3-slide">
              <span>Front</span>
              <input ref={slider} type="range" min="0" max="100" defaultValue="0" aria-label="Move along the cabin" onChange={(e) => scene.current.goTo(e.target.value / 100)} />
              <span>Back</span>
            </label>
            <button type="button" className="sm3-view" disabled={!last} onClick={() => sit(last)}>
              <Eye size={16} /> {last ? `View from ${last}` : "Seat view"}
            </button>
          </>
        )}
      </div>
    </>
  );
}
