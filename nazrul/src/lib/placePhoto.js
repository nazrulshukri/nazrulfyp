import { useEffect, useState } from "react";
import { WORLD_AIRPORTS } from "./airports";

// Finds a photo for any place a traveller types, from Wikipedia. Countries and
// states mostly have a flag there, so we show one of their cities instead.
const INSTEAD = {
  australia: "Sydney", austria: "Vienna", brazil: "Rio de Janeiro", canada: "Vancouver", china: "Shanghai", egypt: "Cairo",
  france: "Paris", germany: "Berlin", greece: "Santorini", india: "Taj Mahal", indonesia: "Jakarta", italy: "Rome", japan: "Kyoto",
  jeju: "Jeju City", korea: "Seoul", "south korea": "Seoul", malaysia: "Kuala Lumpur", mecca: "Mecca", melaka: "Malacca City", malacca: "Malacca City",
  netherlands: "Amsterdam", "new york": "New York City", "new zealand": "Queenstown, New Zealand", penang: "George Town, Penang", portugal: "Lisbon",
  "saudi arabia": "Mecca", singapore: "Singapore", spain: "Barcelona", switzerland: "Zurich", taiwan: "Taipei", thailand: "Bangkok",
  turkey: "Istanbul", uk: "London", "united kingdom": "London", england: "London", usa: "New York City", "united states": "New York City", america: "New York City",
  "united arab emirates": "Dubai", vietnam: "Hanoi",
};
const clean = (s) => String(s || "").replace(/[|#<>[\]{}_]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
const titled = (s) => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

/** The airport for a city, code or country name, or for a longer text that mentions a city. */
export function airportFor(place) {
  const q = clean(place).toLowerCase();
  if (!q) return null;
  const is = (city) => (a) => a.city.toLowerCase() === city;
  return (
    WORLD_AIRPORTS.find((a) => is(q)(a) || a.code.toLowerCase() === q) ||
    (INSTEAD[q] && WORLD_AIRPORTS.find(is(INSTEAD[q].split(",")[0].toLowerCase()))) ||
    WORLD_AIRPORTS.find((a) => a.country.toLowerCase() === q) ||
    WORLD_AIRPORTS.find((a) => a.city.length > 3 && ` ${q} `.includes(` ${a.city.toLowerCase()} `)) ||
    null
  );
}

/** Wikipedia pages to try for a place, best first. */
export function photoTitles(place) {
  const q = clean(place);
  if (!q) return [];
  const airport = airportFor(q);
  const city = airport && (INSTEAD[airport.city.toLowerCase()] || airport.city);
  return [...new Set([INSTEAD[q.toLowerCase()], titled(q), city, city && `${airport.city}, ${airport.country}`].filter(Boolean))];
}

/** The first real photo (not a flag or map drawing) in a Wikipedia reply. */
export function readPhoto(reply, titles) {
  const { pages = {}, normalized = [], redirects = [] } = (reply && reply.query) || {};
  const step = (list, title) => (list.find((x) => x.from === title) || {}).to || title;
  for (const title of titles) {
    const end = step(redirects, step(normalized, title));
    const page = Object.values(pages).find((p) => p.title === end);
    const src = page && !page.pageprops && page.thumbnail && page.thumbnail.source;
    if (src && /^https:\/\/[a-z]+\.wikimedia\.org\//.test(src) && !/\.svg/i.test(page.pageimage)) {
      return { src, credit: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}` };
    }
  }
  return null;
}

const asked = new Map(); // place → promise, so each place is asked for once
function fetchPhoto(place) {
  const key = `bf-photo:${clean(place).toLowerCase()}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) return Promise.resolve(saved);
  } catch {
    // Private browsing or an old value: ask again.
  }
  if (!asked.has(key)) {
    const titles = photoTitles(place);
    const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", origin: "*", redirects: "1", prop: "pageimages|pageprops", ppprop: "disambiguation", piprop: "thumbnail|name", pithumbsize: "960", titles: titles.join("|") })}`;
    asked.set(
      key,
      fetch(url)
        .then((r) => r.json())
        .then((reply) => {
          const photo = readPhoto(reply, titles);
          if (photo) {
            try {
              localStorage.setItem(key, JSON.stringify(photo));
            } catch {
              // Storage is full; the photo still shows this time.
            }
          }
          return photo;
        })
        .catch(() => {
          asked.delete(key);
          return null;
        }),
    );
  }
  return asked.get(key);
}

/** { src, credit } for a place, or null while loading or when there is none. */
export function usePlacePhoto(place, off) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let on = true;
    setPhoto(null);
    if (!off && clean(place)) fetchPhoto(place).then((p) => on && setPhoto(p));
    return () => {
      on = false;
    };
  }, [place, off]);
  return photo;
}
