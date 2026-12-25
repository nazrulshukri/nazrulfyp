import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, SearchX } from "lucide-react";
import { useDismiss } from "./searchControls";
import "./PickField.css";

const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** The options that fit what was typed, best first. "malaysian" still finds Malaysia. */
export function findOptions(options, typed) {
  const q = plain(typed);
  if (!q) return options;
  const score = (o) => {
    const name = plain(o.label);
    if (plain(o.value) === q || (o.words || []).some((w) => plain(w) === q)) return 0;
    if (name.startsWith(q)) return 1;
    if (name.split(/[\s(&-]+/).some((w) => w.startsWith(q)) || (name.length > 3 && q.startsWith(name))) return 2;
    return name.includes(q) ? 3 : 9;
  };
  return options
    .map((o) => [score(o), o])
    .filter(([s]) => s < 9)
    .sort((a, b) => a[0] - b[0])
    .map(([, o]) => o);
}

/**
 * Our own list in place of the browser's <select>: a button for inside a field, and a panel
 * (a sheet from the bottom on phones). Options are { value, label, flag?, Icon?, hint?, short?, words? }.
 * `popular` values come first. `columns` shows a grid of short names, such as months.
 */
export function Picker({ id, label, labelId, value, onChange, onBlur, options, placeholder, search, popular = [], columns = 0, invalid }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const listId = useId();
  useDismiss(open, () => setOpen(false), wrap, true);

  const picked = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    if (query.trim()) return findOptions(options, query);
    return [...popular.map((v) => options.find((o) => o.value === v)).filter(Boolean), ...options];
  }, [options, query, popular]);
  const headed = popular.length > 0 && !query.trim();

  // The highlighted row stays in sight, without moving the page.
  useEffect(() => {
    const row = open && list.current?.querySelector(`[data-at="${active}"]`);
    if (!row) return;
    const box = list.current;
    if (row.offsetTop < box.scrollTop + 40) box.scrollTop = row.offsetTop - 40;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight + 6;
  }, [open, active]);

  const show = () => {
    setQuery("");
    setActive(Math.max(0, [...(popular.length ? popular : []), ...options.map((o) => o.value)].indexOf(value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };
  const choose = (o) => {
    onChange(o.value);
    close();
  };
  const onKeyDown = (e) => {
    const typing = e.target.tagName === "INPUT";
    const step = columns || 1;
    const move = { ArrowDown: active + step, ArrowUp: active - step, ...(columns ? { ArrowRight: active + 1, ArrowLeft: active - 1 } : {}), ...(typing ? {} : { Home: 0, End: shown.length - 1 }) }[e.key];
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") setOpen(false);
    else if (move !== undefined) {
      e.preventDefault();
      if (!open) show();
      else setActive(Math.min(shown.length - 1, Math.max(0, move)));
    } else if (open && (e.key === "Enter" || (e.key === " " && !typing))) {
      e.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (!search && /^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // A letter jumps to the next option that starts with it, as in the browser's list.
      const from = open ? active + 1 : 0;
      const at = shown.map((_, i) => (from + i) % shown.length).find((i) => plain(shown[i].label).startsWith(e.key.toLowerCase()));
      if (!open) show();
      if (at !== undefined) setActive(at);
    }
  };
  const current = open && shown[active] ? `${listId}-${active}` : undefined;

  return (
    <div className={`pf ${open ? "is-open" : ""}`} ref={wrap} onKeyDown={onKeyDown} onBlur={(e) => onBlur && !e.currentTarget.contains(e.relatedTarget) && onBlur()}>
      <button
        type="button"
        ref={button}
        id={id}
        className={`pf-btn ${picked ? "" : "is-empty"}`}
        aria-label={labelId ? undefined : `${label}: ${picked?.label || placeholder}`}
        aria-labelledby={labelId ? `${labelId} ${listId}-value` : undefined}
        aria-invalid={!!invalid}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={search ? undefined : current}
        onClick={() => (open ? setOpen(false) : show())}
      >
        {picked?.flag && <em aria-hidden="true">{picked.flag}</em>}
        <span id={`${listId}-value`} data-short={picked?.short}>
          {picked?.label || placeholder}
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {open && (
        <div className="bf26-pop pf-pop">
          {search && (
            <div className="pf-search">
              <Search size={17} aria-hidden="true" />
              <input
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={current}
                aria-label={search}
                aria-autocomplete="list"
                autoComplete="off"
                autoFocus={!window.matchMedia?.("(pointer: coarse)")?.matches}
                placeholder={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                  if (list.current) list.current.scrollTop = 0;
                }}
              />
            </div>
          )}
          <ul
            role="listbox"
            id={listId}
            ref={list}
            aria-label={label}
            className={columns ? "is-grid" : ""}
            style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
            onMouseDown={(e) => e.preventDefault()}
          >
            {shown.map((o, i) => (
              <React.Fragment key={`${o.value}-${i}`}>
                {headed && (i === 0 || i === popular.length) && (
                  <li role="presentation" className="pf-head">
                    {i ? "A to Z" : "Often chosen"}
                  </li>
                )}
                <li
                  id={`${listId}-${i}`}
                  data-at={i}
                  role="option"
                  aria-selected={o.value === value}
                  aria-label={o.label}
                  className={`${i === active ? "is-active" : ""} ${o.value === value ? "is-picked" : ""}`}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={() => choose(o)}
                >
                  {o.flag && <em aria-hidden="true">{o.flag}</em>}
                  {o.Icon && (
                    <i>
                      <o.Icon size={18} />
                    </i>
                  )}
                  <span>
                    <strong>{(columns && o.short) || o.label}</strong>
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                  {o.value === value && !columns && <Check size={18} aria-hidden="true" />}
                </li>
              </React.Fragment>
            ))}
          </ul>
          {!shown.length && (
            <p className="pf-none" role="status">
              <SearchX size={20} /> Nothing found for “{query.trim()}”
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** A Picker with a label, an icon and an error, like the other fields of a form. */
export default function PickField({ id, label, icon: Icon, error, ...props }) {
  return (
    <div className={`bf26-input ${error ? "has-error" : ""}`}>
      <label htmlFor={id} id={`${id}-label`}>
        {label}
      </label>
      <div className="pf-box">
        {Icon && <Icon size={17} aria-hidden="true" />}
        <Picker id={id} label={label} labelId={`${id}-label`} invalid={error} {...props} />
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
