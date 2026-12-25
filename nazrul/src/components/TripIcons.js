import React from "react";

// Seat icons the icon set doesn't have, drawn to match it.
const icon = (paths) =>
  function TripIcon({ size = 24, strokeWidth = 2 }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
      </svg>
    );
  };

// A seat from the front, 8 wide.
const seat = (x) => (
  <>
    <rect x={x + 1} y="4" width="6" height="10" rx="2" />
    <path d={`M${x} 11v5a1.5 1.5 0 0 0 1.5 1.5h5a1.5 1.5 0 0 0 1.5-1.5v-5M${x + 1.5} 17.5V20M${x + 6.5} 17.5V20`} />
  </>
);

export const WindowIcon = icon(
  <>
    <rect x="5" y="2" width="14" height="20" rx="7" />
    <path d="M5 14.5c2.3-1.8 4.7-1.8 7 0s4.7 1.8 7 0" />
    <circle cx="14.5" cy="8.3" r="1.7" />
  </>,
);
export const AisleIcon = icon(
  <>
    {seat(1)}
    <path d="M13 4v3M13 10.5v3M13 17v3M17 12h5M19.5 9.5L22 12l-2.5 2.5" />
  </>,
);
export const TogetherIcon = icon(
  <>
    {seat(2)}
    {seat(14)}
  </>,
);
export const LegroomIcon = icon(
  <>
    <path d="M4 3l1.6 9.2A2.2 2.2 0 0 0 7.8 14H13M7 14v6M12 14v6" />
    <path d="M12.5 8H21M18 5l3 3-3 3" />
  </>,
);
export const TwoBagsIcon = icon(
  <>
    <rect x="2" y="8" width="9" height="12" rx="2" />
    <path d="M4.5 8V4.5h4V8M5 12v4M8 12v4" />
    <rect x="13" y="11" width="9" height="9" rx="2" />
    <path d="M15.5 11V8.5h4V11M16 14.5v2.5M19 14.5v2.5" />
  </>,
);
