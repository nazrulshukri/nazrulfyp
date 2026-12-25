import React, { useEffect, useState } from "react";
import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Moon, PlaneLanding, PlaneTakeoff, Snowflake, Sun } from "lucide-react";
import { t } from "../lib/i18n";
import { airportMeta, formatDay } from "../lib/travelMeta";
import { airportByCode } from "../lib/airports";
import { weatherAt } from "../lib/weather";
import "./FlightWeather.css";

const DAY = { clear: Sun, partly: CloudSun, cloudy: Cloud, fog: CloudFog, rain: CloudRain, snow: Snowflake, storm: CloudLightning };
const NIGHT = { ...DAY, clear: Moon, partly: CloudMoon };

/**
 * The weather where and when a flight takes off and lands. `from` and `to` are
 * airport codes; the times are local there. `compact` is the version inside a card.
 */
export default function FlightWeather({ from, to, departs, arrives, compact = false }) {
  const [data, setData] = useState(null); // [take-off, landing]
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setData(null);
    setFailed(false);
    Promise.allSettled([weatherAt(from, departs), weatherAt(to, arrives)]).then((both) => {
      if (!live) return;
      setData(both.map((r) => r.value || null));
      setFailed(both.some((r) => r.status === "rejected"));
    });
    return () => {
      live = false;
    };
  }, [from, to, departs, arrives]);

  const nothing = data && !data.some(Boolean);
  if (nothing && (compact || !failed)) return null;
  const usual = data?.some((w) => w?.kind === "usual");
  const stops = [
    ["Take-off", PlaneTakeoff, from, departs],
    ["Landing", PlaneLanding, to, arrives],
  ];
  return (
    <section className={`fw ${compact ? "is-compact" : ""}`} aria-label={t("Weather at your flight times")} aria-busy={!data}>
      {!compact && <h2>{t("Weather at your flight times")}</h2>}
      {nothing ? (
        <p className="fw-note">{t("The weather isn't available right now.")}</p>
      ) : (
        <div className="fw-row">
          {stops.map(([label, When, code, at], i) => {
            const w = data?.[i];
            const Icon = w && (w.night ? NIGHT : DAY)[w.icon];
            const airport = airportByCode(code);
            return (
              <div key={label} className="fw-stop">
                <small>
                  <When size={14} /> {t(label)} · {airport ? airport.city : airportMeta(code).city} · {at.slice(11, 16)}
                  {!compact && ` · ${formatDay(at)}`}
                </small>
                {w ? (
                  <>
                    <div className="fw-now">
                      <Icon size={compact ? 24 : 34} aria-hidden="true" />
                      <strong>{w.temp}°C</strong>
                      <b className={`is-${w.kind}`}>{t(w.kind === "forecast" ? "Forecast" : "Usual weather")}</b>
                    </div>
                    <span>
                      {w.kind === "forecast"
                        ? [t(w.words), w.rain != null && t("{n}% chance of rain", { n: w.rain })].filter(Boolean).join(" · ")
                        : t("Rain on about {n} of 7 days", { n: w.wetDays })}
                    </span>
                  </>
                ) : (
                  <span>{data ? "—" : t("Checking the weather…")}</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!compact && !nothing && (
        <p className="fw-note">
          {usual && `${t("It's too early for a forecast. This is how it was around this date in the last 3 years. The forecast shows about 2 weeks before you fly.")} `}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
            {t("Weather data by Open-Meteo")}
          </a>
        </p>
      )}
      {compact && data && (
        <a className="fw-credit" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
          {t("Weather data by Open-Meteo")}
        </a>
      )}
    </section>
  );
}
