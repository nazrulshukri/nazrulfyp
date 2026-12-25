import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { formatPrice } from "../lib/currency";
import { WORLD_AIRPORTS, airportByCode, distanceKm, findAirport, fitFlightsToRoute, flightTimeLabel } from "../lib/airports";
import { generateMockFlights } from "../mockdata/flights";
import { PlacePicker } from "./searchControls";

const PAGE = 25;
const money = (v) => formatPrice(v, { whole: true });

/** Every airport in the world with the fare BookingFlex would quote to it. */
export default function AdminRoutes({ date }) {
  const [from, setFrom] = useState(airportByCode("KUL").value);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState("popular");
  const [count, setCount] = useState(PAGE);
  useEffect(() => setCount(PAGE), [from, query, country, sort]);

  const origin = findAirport(from) || airportByCode("KUL");
  const countries = useMemo(() => [...new Set(WORLD_AIRPORTS.map((a) => a.country))].sort((a, b) => a.localeCompare(b)), []);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = WORLD_AIRPORTS.filter(
      (a) =>
        a.code !== origin.code &&
        (!country || a.country === country) &&
        (!q || a.code.toLowerCase() === q || [a.city, a.name, a.country].some((v) => v.toLowerCase().includes(q))),
    );
    if (sort === "popular") return rows;
    if (sort === "name") return rows.sort((a, b) => a.city.localeCompare(b.city));
    return rows
      .map((a) => [distanceKm(origin.value, a.value), a])
      .sort((a, b) => (sort === "near" ? a[0] - b[0] : b[0] - a[0]))
      .map(([, a]) => a);
  }, [origin, query, country, sort]);
  // Fares are worked out only for the rows on screen.
  const rows = useMemo(
    () =>
      list.slice(0, count).map((a) => {
        const prices = fitFlightsToRoute(generateMockFlights(date, "", origin.value, a.value), origin.value, a.value).map((f) => f.price);
        return { ...a, km: distanceKm(origin.value, a.value), time: flightTimeLabel(origin.value, a.value), low: Math.min(...prices), high: Math.max(...prices) };
      }),
    [list, count, origin, date],
  );

  return (
    <>
      <div className="ap-add">
        <PlacePicker label="From" value={from} onChange={setFrom} options={WORLD_AIRPORTS} placeholder="Choose an airport" hint="Any airport" />
        <label className="ap-search">
          <Search size={16} />
          <input value={query} placeholder="Search a city, airport or code" aria-label="Search destinations" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="hub-input" value={country} aria-label="Country" onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="hub-input" value={sort} aria-label="Order" onChange={(e) => setSort(e.target.value)}>
          <option value="popular">Popular first</option>
          <option value="near">Nearest first</option>
          <option value="far">Farthest first</option>
          <option value="name">A to Z</option>
        </select>
      </div>
      <p className="ad-muted ap-note">
        {list.length.toLocaleString()} airports. These are estimated sample fares based on distance, not real prices, and not every route has a direct flight.
      </p>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>To</th>
              <th className="ad-num">Distance</th>
              <th className="ad-num">Time if direct</th>
              <th className="ad-num">From</th>
              <th className="ad-num">Up to</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code}>
                <td>
                  <strong>
                    {origin.code} → {r.code}
                  </strong>
                </td>
                <td>
                  {r.flag} {r.city} <small className="ad-muted">{r.country}</small>
                </td>
                <td className="ad-num">{r.km.toLocaleString()} km</td>
                <td className="ad-num">{r.time}</td>
                <td className="ad-num">
                  <strong>{money(r.low)}</strong>
                </td>
                <td className="ad-num">{money(r.high)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length === 0 && <p className="ad-muted">No airport matches that. Try the city name.</p>}
      {list.length > count && (
        <button type="button" className="hub-btn hub-btn-ghost ap-more" onClick={() => setCount((c) => c + PAGE * 2)}>
          Show more ({(list.length - count).toLocaleString()} left)
        </button>
      )}
    </>
  );
}
