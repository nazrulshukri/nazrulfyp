import React, { useId, useRef, useState } from "react";
import { Armchair, Briefcase, Check, ChevronDown, Crown, Sofa } from "lucide-react";
import { t } from "../lib/i18n";
import { CABINS } from "../lib/cabins";
import { useDismiss } from "./searchControls";

/** Our own dropdown: a button and a list of { value, label, hint, Icon }. */
export function ChoiceMenu({ label, value, onChange, options, Icon }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const id = useId();
  useDismiss(open, () => setOpen(false), wrap, true);
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const picked = options[at];
  const Lead = picked.Icon || Icon;

  const show = () => {
    setActive(at);
    setOpen(true);
  };
  const choose = (o) => {
    onChange(o.value);
    setOpen(false);
  };
  const onKeyDown = (e) => {
    const move = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 }[e.key];
    if (e.key === "Tab") setOpen(false);
    if (move === undefined && !(open && (e.key === "Enter" || e.key === " "))) return;
    e.preventDefault();
    if (!open) show();
    else if (move === undefined) choose(options[active]);
    else setActive(Math.min(options.length - 1, Math.max(0, move)));
  };

  return (
    <div className="bf26-choice" ref={wrap}>
      <button
        type="button"
        role="combobox"
        className={`bf26-trav-btn ${open ? "is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-label={`${label}: ${picked.label}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        {Lead && <Lead size={17} />}
        <span>
          <strong>{picked.label}</strong>
          <small>{label}</small>
        </span>
        <ChevronDown size={16} className="bf26-choice-chev" />
      </button>
      {open && (
        <div className="bf26-pop bf26-choice-pop">
          <div className="bf26-choice-title">{label}</div>
          <ul role="listbox" id={id} aria-label={label}>
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === at}
                className={`${i === active ? "is-active" : ""} ${i === at ? "is-selected" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o)}
              >
                {o.Icon && (
                  <span className="bf26-choice-icon">
                    <o.Icon size={19} />
                  </span>
                )}
                <span>
                  <strong>{o.label}</strong>
                  {o.hint && <small>{o.hint}</small>}
                </span>
                {i === at && <Check size={18} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const ABOUT = {
  Economy: ["Standard seat, lowest price", Armchair],
  "Premium Economy": ["Wider seat, more legroom", Sofa],
  Business: ["Extra space and lounge access", Briefcase],
  First: ["The most space and privacy", Crown],
};

/** Economy, Premium Economy, Business or First. */
export default function CabinMenu({ value, onChange }) {
  const options = CABINS.map((c) => ({ value: c.id, label: t(c.id), hint: t(ABOUT[c.id][0]), Icon: ABOUT[c.id][1] }));
  return <ChoiceMenu label={t("Cabin class")} value={value} onChange={onChange} options={options} />;
}
