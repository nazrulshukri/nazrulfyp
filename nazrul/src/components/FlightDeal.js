import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Loader2, Luggage, Plane, ShieldCheck, Users } from "lucide-react";
import { formatMoney } from "../lib/bookingStorage";
import { cabinOf } from "../lib/cabins";
import { t } from "../lib/i18n";
import { clock, daysLater } from "../lib/liveFlights";
import { formatDay, minutesToLabel } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";
import { checkoutFlight, fitsTogether } from "../lib/realFlight";
import { Sellers, dealUrl, peopleIn, post } from "./ComparePage";
import FlightWeather from "./FlightWeather";
import { FlightLegs } from "./LiveFlights";

const money = (n) => formatMoney(n).replace(".00", "");

/** One chosen flight: its details, the cheapest site, and the price at every other site. Booking stays inside BookingFlex. */
export default function FlightDeal() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const id = params.get("id") || "";
  const search = useMemo(() => {
    const number = (key, fallback) => (/^\d$/.test(params.get(key) || "") ? Number(params.get(key)) : fallback);
    return {
      from: params.get("from") || "",
      to: params.get("to") || "",
      date: params.get("date") || "",
      cabin: cabinOf(params.get("cabin")).id,
      adults: number("adults", 1),
      children: number("children", 0),
      infants: number("infants", 0),
    };
  }, [params]);
  const [offer, setOffer] = useState(state?.offer?.id === id ? state.offer : null);
  const [error, setError] = useState(null);
  const [best, setBest] = useState(null); // the cheapest site
  const [clash, setClash] = useState(false);
  const trip = state?.trip;
  const needsOther = Boolean(trip?.isReturn && !trip.other);

  // Opened from a saved link: look the flight up again.
  useEffect(() => {
    if (offer) return undefined;
    let current = true;
    post("flights", search)
      .then((d) => {
        if (!current) return;
        const found = d.offers.find((o) => o.id === id);
        if (found) setOffer(found);
        else setError("This flight isn't on sale any more. Please search again.");
      })
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [offer, search, id]);
  const onLowest = useCallback((seller) => setBest(seller), []);

  /** Next step at one site's price: the other way of a return trip, or traveller details. */
  function book(seller) {
    const flight = checkoutFlight(offer, search, seller);
    if (needsOther) {
      navigate("/flight-results", { state: { flightParams: trip.params, picked: { leg: trip.leg, flight } } });
      return;
    }
    const isBack = trip?.isReturn && trip.leg === "back";
    const outboundFlight = isBack ? trip.other : flight;
    const returnFlight = isBack ? flight : trip?.isReturn ? trip.other : null;
    if (returnFlight && !fitsTogether(outboundFlight, returnFlight)) {
      setClash(true);
      return;
    }
    navigate("/payment", {
      state: {
        outboundFlight,
        returnFlight,
        people: peopleIn(search),
        passengers: { adults: search.adults, children: search.children, infants: search.infants },
        tripType: returnFlight ? "return" : "oneway",
        vacation: trip?.params?.vacation,
      },
    });
  }

  const people = peopleIn(search);
  const later = offer ? daysLater(offer.departs, offer.arrives) : 0;
  const action = needsOther ? (trip.leg === "out" ? "Choose your return flight" : "Choose your outbound flight") : "Book this flight";
  const compare = `/compare?${new URLSearchParams({ mode: "flight", go: "1", from: search.from, to: search.to, date: search.date, cabin: search.cabin, adults: search.adults, children: search.children, infants: search.infants })}`;

  return (
    <section className="bf26-results fd">
      <div className="bf26-results-top">
        <button type="button" className="bf-back" onClick={() => (state?.offer ? navigate(-1) : navigate(compare))}>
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
            <Link className="bf26-primary" to={compare}>
              {t("Search flights")} <ArrowRight size={16} />
            </Link>
          )}
        </div>
      ) : !offer ? (
        <p className="fd-wait" role="status">
          <Loader2 size={18} className="hub-spin" /> {t("Looking for real prices. This can take up to 20 seconds.")}
        </p>
      ) : (
        <>
          <header className="bf26-route">
            <div className="bf26-route-main">
              <span className="bf26-kicker">{t("Your flight")}</span>
              <div className="bf26-route-cities">
                <div>
                  <strong>{clock(offer.departs)}</strong>
                  <span>{offer.from}</span>
                </div>
                <div className="bf26-route-line" aria-hidden="true">
                  <i />
                  <Plane size={20} />
                  <i />
                </div>
                <div>
                  <strong>
                    {clock(offer.arrives)}
                    {later !== 0 && <sup>{later > 0 ? `+${later}` : later}</sup>}
                  </strong>
                  <span>{offer.to}</span>
                </div>
              </div>
              <p className="bf26-route-meta">
                <span>
                  <CalendarDays size={15} /> {formatDay(search.date, { year: "numeric" })}
                </span>
                <span>
                  <Users size={15} /> {people}
                </span>
                <span>{t(search.cabin)}</span>
                <span>
                  {offer.minutes ? `${minutesToLabel(offer.minutes)} · ` : ""}
                  {offer.stops ? `${offer.stops} stop${offer.stops > 1 ? "s" : ""} ${(offer.via || []).join(", ")}` : t("Direct")}
                </span>
              </p>
            </div>
            <div className="bf26-route-side">
              <div className="bf26-from-price">
                <span className="bf26-kicker">{t("Cheapest")}</span>
                <strong>{money(best ? best.price : offer.price)}</strong>
                <small>
                  {people > 1 ? t("total for {count} travellers", { count: people }) : t("per traveller")}
                  {best && ` · ${best.name}`}
                </small>
                {offer.sellers && (
                  <button type="button" className="bf26-primary" onClick={() => book(best)}>
                    {t(action)} <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </header>

          {clash && <p className="hub-error" role="alert">{t("Your return flight leaves before you arrive. Choose a later one.")}</p>}
          <FlightWeather from={offer.from} to={offer.to} departs={offer.departs} arrives={offer.arrives} />
          <div className="fd-grid">
            <div className="fd-card">
              <h2>{t("Choose your price")}</h2>
              {offer.sellers ? <Sellers kind="flight" search={search} offer={offer} onLowest={onLowest} onBook={book} /> : <p className="hub-muted">No site sells this flight online right now.</p>}
              <p className="fd-safe">
                <ShieldCheck size={16} /> You stay on BookingFlex for every step. Prices can change until a ticket is issued.
              </p>
            </div>
            <aside className="fd-card">
              <h2>{t("Flight details")}</h2>
              <div className="bf26-flight-airline">
                <AirlineBadge name={offer.airlines[0]} src={offer.legs?.[0]?.logo} />
                <span>
                  <strong>{offer.airlines.join(" + ")}</strong>
                  <small>{(offer.legs || []).map((l) => l.no).join(", ")}</small>
                </span>
              </div>
              <FlightLegs o={offer} />
              {(offer.bags || []).map((b) => (
                <p key={b} className="fd-safe">
                  <Luggage size={16} /> {b}
                </p>
              ))}
              {offer.co2 < 0 && (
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
