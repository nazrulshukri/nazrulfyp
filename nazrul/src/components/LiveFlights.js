import React, { useEffect, useMemo, useState } from "react";
import { Clock, Loader2, Plane } from "lucide-react";
import { API_BASE } from "../lib/apiConfig";
import { t } from "../lib/i18n";
import { ChoiceMenu } from "./ChoiceMenu";
import { Results, peopleIn, post } from "./ComparePage";

/** Whether real prices are switched on: null while we ask. */
export function useLiveStatus() {
  const [live, setLive] = useState(null);
  useEffect(() => {
    let on = true;
    fetch(`${API_BASE}/compare/status`)
      .then((r) => r.json())
      .then((d) => on && setLive(Boolean(d.live)))
      .catch(() => on && setLive(false));
    return () => {
      on = false;
    };
  }, []);
  return live;
}

/** Real flights for { from, to, date, cabin, adults, children, infants }: { data } or { error }, both empty while loading. */
export function useLiveFlights({ from, to, date, cabin, adults, children, infants }, on) {
  const key = [from, to, date, cabin, adults, children, infants].join("|");
  const [got, setGot] = useState({});
  useEffect(() => {
    if (!on) return undefined;
    let current = true;
    post("flights", { from, to, date, cabin, adults, children, infants })
      .then((data) => current && setGot({ key, data }))
      .catch((e) => current && setGot({ key, error: e.message }));
    return () => {
      current = false;
    };
  }, [on, key, from, to, date, cabin, adults, children, infants]);
  return got.key === key ? got : {};
}

/** The list of real flights. Travellers book them on the site they choose. */
export default function LiveFlights({ data, error, search }) {
  const [direct, setDirect] = useState(false);
  const [airline, setAirline] = useState("");
  const airlines = useMemo(() => [...new Set((data?.offers || []).flatMap((o) => o.airlines))].sort(), [data]);
  const offers = useMemo(
    () => (data?.offers || []).filter((o) => (!direct || !o.stops) && (!airline || o.airlines.includes(airline))),
    [data, direct, airline],
  );
  if (error) return <p className="hub-error" role="alert">{error}</p>;
  if (!data)
    return (
      <p className="cp-wait lf-wait" role="status">
        <Loader2 size={18} className="hub-spin" /> {t("Looking for real prices. This can take up to 20 seconds.")}
      </p>
    );
  return (
    <div className="cp lf">
      <div className="lf-filters">
        <label>
          <input type="checkbox" checked={direct} onChange={(e) => setDirect(e.target.checked)} /> {t("Direct only")}
        </label>
        <ChoiceMenu label={t("Airlines")} Icon={Plane} value={airline} onChange={setAirline} options={[{ value: "", label: t("All airlines") }, ...airlines.map((a) => ({ value: a, label: a }))]} />
      </div>
      {offers.length ? (
        <Results key={`${direct}|${airline}`} kind="flight" data={{ offers }} search={search} lazy />
      ) : (
        <div className="hub-card">
          <p>
            <Plane size={16} /> {t("No flights match these filters.")}
          </p>
        </div>
      )}
      <p className="hub-muted cp-foot">
        <Clock size={14} /> Real prices from Google Flights for {peopleIn(search) > 1 ? `all ${peopleIn(search)} travellers` : "1 adult"}, one way, checked{" "}
        {new Date(data.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. You book and pay on the site you choose, and it sets the final price.
      </p>
    </div>
  );
}
