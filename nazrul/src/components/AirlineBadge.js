import React, { useState } from "react";
import { airlineMeta } from "../lib/travelMeta";

/** The airline's logo, or its letters on its colour. `src` is used for airlines we have no logo for. */
export function AirlineBadge({ name, size = 44, src }) {
  const { code, color, logo = src } = airlineMeta(name);
  const [failed, setFailed] = useState(false);
  if (logo && !failed) {
    return (
      <span className="bf26-airline has-logo" style={{ width: size, height: size }} aria-hidden="true">
        <img src={logo} alt="" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span className="bf26-airline" style={{ "--airline": color, width: size, height: size }} aria-hidden="true">
      {code}
    </span>
  );
}
