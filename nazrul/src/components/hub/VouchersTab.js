import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TicketPercent } from "lucide-react";
import { hasEnded, myVouchers } from "../../lib/vouchers";
import { Voucher } from "../NewsPage";

/** The vouchers a traveller collected on the News & deals page. */
export default function VouchersTab() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    myVouchers()
      .then(setList)
      .catch((e) => setError(e.message));
  }, []);
  const sorted = [...(list || [])].sort((a, b) => hasEnded(a) - hasEnded(b));
  return (
    <section className="hub-card">
      <div className="hub-card-head">
        <h2>
          <TicketPercent size={18} /> My vouchers
        </h2>
        <Link to="/news?tab=voucher" className="hub-btn hub-btn-ghost">
          Find more
        </Link>
      </div>
      {error && <p className="hub-error">{error}</p>}
      {!list && !error && <p className="hub-muted">Loading…</p>}
      {list && !list.length && <p className="hub-muted">You haven't collected any vouchers yet. Open News & deals and press Collect.</p>}
      <div className="nw-vouchers">
        {sorted.map((v) => (
          <Voucher key={v.id} p={v} />
        ))}
      </div>
    </section>
  );
}
