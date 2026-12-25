import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Loader2, Luggage, Plane, ShieldCheck, Users } from "lucide-react";
import { formatMoney } from "../lib/bookingStorage";
import { cabinOf } from "../lib/cabins";
import { t } from "../lib/i18n";
import { clock, daysLater } from "../lib/liveFlights";
import { formatDay, minutesToLabel } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";
import { checkoutFlight, checkoutReturn } from "../lib/realFlight";
import { dealUrl, peopleIn, post } from "../lib/compareApi";
import { Sellers } from "./ComparePage";
import FlightWeather from "./FlightWeather";
import { FlightLegs } from "./LiveFlights";

/** Times of one flight, large, in the page header. */
function HeadTimes({ o }) {
  const later = daysLater(o.departs, o.arrives);
  return (
    <div className="bf26-route-cities">
      <div>
        <strong>{clock(o.departs)}</strong>
        <span>{o.from}</span>
      </div>
      <div className="bf26-route-line" aria-hidden="true">
        <i />
        <Plane size={20} />
        <i />
      </div>
      <div>
        <strong>
          {clock(o.arrives)}
          {later !== 0 && <sup>{later > 0 ? `+${later}` : later}</sup>}
        </strong>
        <span>{o.to}</span>
      </div>
    </div>
  );
}

const stopsOf = (o) => (o.stops ? `${o.stops} stop${o.stops > 1 ? "s" : ""} ${(o.via || []).join(", ")}` : t("Direct"));
const money = (n) => formatMoney(n).replace(".00", "");

/** One chosen flight or return ticket: details, weather, our price and what other sites charge. Booking stays inside BookingFlex. */
export default function FlightDeal() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const id = params.get("id") || "";
  const backId = params.get("back") || "";
  const search = useMemo(() => {
    const number = (key, fallback) => (/^\d$/.test(params.get(key) || "") ? Number(params.get(key)) : fallback);
    return {
      from: params.get("from") || "",
      to: params.get("to") || "",
      date: params.get("date") || "",
      returnDate: params.get("return") || undefined,
      cabin: cabinOf(params.get("cabin")).id,
      adults: number("adults", 1),
      children: number("children", 0),
      infants: number("infants", 0),
    };
  }, [params]);
  const [offer, setOffer] = useState(state?.offer?.id === id ? state.offer : null);
  const [error, setError] = useState(null);
  const [best, setBest] = useState(null); // the cheapest site
  const [back, setBack] = useState(state?.back?.id === backId ? state.back : null); // the way back of a return ticket
  const isReturn = Boolean(search.returnDate);
  const ready = offer && (back || !isReturn);

  // Opened from a saved link: look the flight up again.
  useEffect(() => {
    if (ready) return undefined;
    let current = true;
    const gone = "This flight isn't on sale any more. Please search again.";
    const pick = (list, wanted) => {
      const found = list.find((o) => o.id === wanted);
      if (!found) throw new Error(gone);
      return found;
    };
    (async () => {
      try {
        const out = pick((await post("flights", search)).offers, id);
        const home = isReturn ? pick((await post("flights/returns", { ...search, id })).offers, backId) : null;
        if (!current) return;
        setOffer(out);
        setBack(home);
      } catch (e) {
        if (current) setError(e.message);
      }
    })();
    return () => {
      current = false;
    };
  }, [ready, isReturn, search, id, backId]);
  const onLowest = useCallback((seller) => setBest(seller), []);

  /** On to traveller details, at the lowest price found. */
  function book(seller) {
    const flights = isReturn ? checkoutReturn(offer, back, search, seller) : { outboundFlight: checkoutFlight(offer, search, seller), returnFlight: null };
    navigate("/payment", {
      state: {
        ...flights,
        people: peopleIn(search),
        passengers: { adults: search.adults, children: search.children, infants: search.infants },
        tripType: isReturn ? "return" : "oneway",
        vacation: state?.vacation,
      },
    });
  }

  const priced = back || offer; // on a return ticket the way back carries the price of both
  const sold = useMemo(() => (offer ? { id: offer.id, backId: back?.id } : null), [offer, back]);
  const people = peopleIn(search);
  const again = `/compare?${new URLSearchParams({ mode: "flight", go: "1", from: search.from, to: search.to, date: search.date, ...(isReturn ? { return: search.returnDate } : {}), cabin: search.cabin, adults: search.adults, children: search.children, infants: search.infants })}`;

  return (
    <section className="bf26-results fd">
      <div className="bf26-results-top">
        <button type="button" className="bf-back" onClick={() => (state?.offer ? navigate(-1) : navigate(again))}>
          <ArrowLeft size={15} /> {t("Back to all flights")}
        </button>
      </div>

      {error ? (
        <div className="bf26-empty-card">
          <Plane size={28} />
          <h2>{error}</h2>
          {/sign in/i.test(error) ? (
            <Link className="bf26-primary" to="/signin" state={{ from: dealUrl(search, id) }}>
              {t("Sign in")} <ArrowRight size={16} />
            </Link>
          ) : (
            <Link className="bf26-primary" to={again}>
              {t("Search flights")} <ArrowRight size={16} />
            </Link>
          )}
        </div>
      ) : !ready ? (
        <p className="fd-wait" role="status">
          <Loader2 size={18} className="hub-spin" /> {t("Looking for real prices. This can take up to 20 seconds.")}
        </p>
      ) : (
        <>
          <header className="bf26-route">
            <div className="bf26-route-main">
              <span className="bf26-kicker">{t(isReturn ? "Your return trip" : "Your flight")}</span>
              <HeadTimes o={offer} />
              {back && <HeadTimes o={back} />}
              <p className="bf26-route-meta">
                <span>
                  <CalendarDays size={15} /> {formatDay(search.date, { year: "numeric" })}
                  {isReturn && ` – ${formatDay(search.returnDate, { year: "numeric" })}`}
                </span>
                <span>
                  <Users size={15} /> {people}
                </span>
                <span>{t(search.cabin)}</span>
                {[offer, back].filter(Boolean).map((o) => (
                  <span key={o.id + o.departs}>
                    {isReturn && `${o.from} → ${o.to}: `}
                    {o.minutes ? `${minutesToLabel(o.minutes)} · ` : ""}
                    {stopsOf(o)}
                  </span>
                ))}
              </p>
            </div>
            <div className="bf26-route-side">
              <div className="bf26-from-price">
                <span className="bf26-kicker">{t("BookingFlex price")}</span>
                <strong>{money(best ? best.price : priced.price)}</strong>
                <small>
                  {isReturn && `${t("return ticket, both flights")} · `}
                  {people > 1 ? t("total for {count} travellers", { count: people }) : t("per traveller")}
                </small>
                {priced.sellers && (
                  <button type="button" className="bf26-primary" onClick={() => book(best)}>
                    {t(isReturn ? "Book these flights" : "Book this flight")} <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </header>

          <FlightWeather from={offer.from} to={offer.to} departs={offer.departs} arrives={offer.arrives} />
          {back && <FlightWeather title="Weather for your return flight" from={back.from} to={back.to} departs={back.departs} arrives={back.arrives} />}
          <div className="fd-grid">
            <div className="fd-card">
              <h2>{t("Compare prices")}</h2>
              {priced.sellers ? <Sellers kind="flight" search={search} offer={sold} onLowest={onLowest} onBook={book} /> : <p className="hub-muted">No site sells this flight online right now.</p>}
              <p className="fd-safe">
                <ShieldCheck size={16} /> You stay on BookingFlex for every step. Prices can change until a ticket is issued.
              </p>
            </div>
            <aside className="fd-card">
              <h2>{t("Flight details")}</h2>
              {[offer, back].filter(Boolean).map((o, i) => (
                <React.Fragment key={o.id + o.departs}>
                  {isReturn && <h3>{t(i ? "Return" : "Outbound")}</h3>}
                  <div className="bf26-flight-airline">
                    <AirlineBadge name={o.airlines[0]} src={o.legs?.[0]?.logo} />
                    <span>
                      <strong>{o.airlines.join(" + ")}</strong>
                      <small>{(o.legs || []).map((l) => l.no).join(", ")}</small>
                    </span>
                  </div>
                  <FlightLegs o={o} />
                </React.Fragment>
              ))}
              {(priced.bags || []).map((b) => (
                <p key={b} className="fd-safe">
                  <Luggage size={16} /> {b}
                </p>
              ))}
              {!isReturn && offer.co2 < 0 && (
                <p className="fd-safe">
                  <BadgeCheck size={16} /> {Math.abs(offer.co2)}% less CO₂ than usual on this route
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
