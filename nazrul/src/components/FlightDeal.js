import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, ExternalLink, Loader2, Luggage, Plane, ShieldCheck, Users } from "lucide-react";
import { formatMoney } from "../lib/bookingStorage";
import { cabinOf } from "../lib/cabins";
import { t } from "../lib/i18n";
import { clock, daysLater } from "../lib/liveFlights";
import { formatDay, minutesToLabel } from "../lib/travelMeta";
import { AirlineBadge } from "./AirlineBadge";
import { Sellers, dealUrl, peopleIn, post, sellerUrl } from "./ComparePage";
import { FlightLegs } from "./LiveFlights";

const money = (n) => formatMoney(n).replace(".00", "");

/** One chosen flight: its details, the cheapest site, and every other site that sells it. */
export default function FlightDeal() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const signedIn = Boolean(localStorage.getItem("token"));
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
  const [lowest, setLowest] = useState(null); // { seller, link }

  // Opened from a saved link: look the flight up again.
  useEffect(() => {
    if (offer || !signedIn) return undefined;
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
  }, [offer, signedIn, search, id]);
  const onLowest = useCallback((seller, link) => setLowest({ seller, link }), []);

  const people = peopleIn(search);
  const later = offer ? daysLater(offer.departs, offer.arrives) : 0;
  const best = lowest?.seller;
  const url = best && sellerUrl(best, lowest.link);
  const compare = `/compare?${new URLSearchParams({ mode: "flight", go: "1", from: search.from, to: search.to, date: search.date, cabin: search.cabin, adults: search.adults, children: search.children, infants: search.infants })}`;

  return (
    <section className="bf26-results fd">
      <div className="bf26-results-top">
        <button type="button" className="bf-back" onClick={() => (state?.offer ? navigate(-1) : navigate(compare))}>
          <ArrowLeft size={15} /> {t("Back to all flights")}
        </button>
      </div>

      {!signedIn ? (
        <div className="bf26-empty-card">
          <Plane size={28} />
          <h2>{t("Sign in to see real prices")}</h2>
          <Link className="bf26-primary" to="/signin" state={{ from: dealUrl(search, id) }}>
            {t("Sign in")} <ArrowRight size={16} />
          </Link>
        </div>
      ) : error ? (
        <div className="bf26-empty-card">
          <Plane size={28} />
          <h2>{error}</h2>
          <Link className="bf26-primary" to={compare}>
            {t("Search flights")} <ArrowRight size={16} />
          </Link>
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
                {url && (
                  <a className="bf26-primary" href={url} target="_blank" rel="noopener noreferrer">
                    {t("Book on {name}", { name: best.name })} <ExternalLink size={15} />
                  </a>
                )}
              </div>
            </div>
          </header>

          <div className="fd-grid">
            <div className="fd-card">
              <h2>{t("Choose where to book")}</h2>
              {offer.sellers ? <Sellers kind="flight" search={search} offer={offer} onLowest={onLowest} /> : <p className="hub-muted">No site sells this flight online right now.</p>}
              <p className="fd-safe">
                <ShieldCheck size={16} /> You book and pay on the site you choose, and it sets the final price.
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
