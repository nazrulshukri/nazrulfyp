import React from "react";
import markLight from "../img/brand/mark-light.svg";
import markDark from "../img/brand/mark-dark.svg";

/**
 * The BookingFlex logo: globe, wave and plane beside the "Booking FLEX" name.
 * The plane is navy on light backgrounds and white on dark ones; pass onDark
 * when the logo always sits on a dark panel, whatever the theme.
 */
export default function BrandLogo({ onDark = false, stacked = false }) {
  return (
    <span className={`bf-logo ${onDark ? "is-on-dark" : ""} ${stacked ? "is-stacked" : ""}`}>
      <img className="bf-logo-mark for-light" src={markLight} alt="" width="46" height="46" />
      <img className="bf-logo-mark for-dark" src={markDark} alt="" width="46" height="46" />
      <span className="bf-logo-name">
        <b>Booking</b>
        <small>FLEX</small>
      </span>
    </span>
  );
}
