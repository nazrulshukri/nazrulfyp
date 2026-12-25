// Site language: English, Bahasa Melayu, 中文 and six European languages.
// Text is looked up by its English wording, so anything without a
// translation simply stays in English. Picked from the browser language
// until the visitor chooses one; the choice is remembered.
import { useSyncExternalStore } from "react";
import ms from "./i18n.ms";
import zh from "./i18n.zh";

export const LANGUAGES = [
  { code: "en", label: "English", short: "EN", locale: "en-GB" },
  { code: "ms", label: "Bahasa Melayu", short: "BM", locale: "ms-MY" },
  { code: "zh", label: "中文", short: "中文", locale: "zh-CN" },
  { code: "it", label: "Italiano", short: "IT", locale: "it-IT" },
  { code: "de", label: "Deutsch", short: "DE", locale: "de-DE" },
  { code: "fr", label: "Français", short: "FR", locale: "fr-FR" },
  { code: "es", label: "Español", short: "ES", locale: "es-ES" },
  { code: "pt", label: "Português", short: "PT", locale: "pt-PT" },
  { code: "pl", label: "Polski", short: "PL", locale: "pl-PL" },
];
const DICTS = { ms, zh };
// Downloaded only when someone picks the language, to keep the first load light.
const LOADERS = {
  it: () => import("./i18n.it"),
  de: () => import("./i18n.de"),
  fr: () => import("./i18n.fr"),
  es: () => import("./i18n.es"),
  pt: () => import("./i18n.pt"),
  pl: () => import("./i18n.pl"),
};
const KEY = "bookingflexLanguage";

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const fromBrowser = () => {
  const langs = (typeof navigator !== "undefined" && (navigator.languages || [navigator.language])) || [];
  for (const l of langs) {
    const code = String(l || "").toLowerCase();
    if (code.startsWith("ms") || code.startsWith("id")) return "ms";
    if (code.startsWith("zh")) return "zh";
    if (code.startsWith("en")) return "en";
    if (LOADERS[code.slice(0, 2)]) return code.slice(0, 2);
  }
  return "en";
};
const valid = (c) => LANGUAGES.some((l) => l.code === c);

let state = { code: valid(read()) ? read() : fromBrowser(), chosen: valid(read()) };
const listeners = new Set();
const apply = () => {
  if (typeof document !== "undefined") document.documentElement.lang = state.code === "zh" ? "zh-Hans" : state.code;
};
apply();

/** Fetches a language's words if needed, then re-renders; English shows until then. */
async function loadWords(code) {
  if (DICTS[code] || !LOADERS[code]) return;
  try {
    DICTS[code] = (await LOADERS[code]()).default;
  } catch {
    return; // offline: stay in English, choosing the language again retries
  }
  if (state.code !== code) return;
  state = { ...state };
  listeners.forEach((fn) => fn());
}
loadWords(state.code);

export const getLanguage = () => state;
export const subscribeLanguage = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** Re-renders the calling component when the language changes. */
export const useLanguage = () => useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);

export function setLanguage(code) {
  if (!valid(code)) return;
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* private mode */
  }
  state = { code, chosen: true };
  apply();
  listeners.forEach((fn) => fn());
  loadWords(code);
}

export const currentLanguage = () => LANGUAGES.find((l) => l.code === state.code) || LANGUAGES[0];
/** Locale for dates and numbers, e.g. toLocaleDateString(dateLocale(), …). */
export const dateLocale = () => currentLanguage().locale;

/**
 * Translates English text. Placeholders like {name} are filled from vars:
 * t("Fly to {name}", { name: "Bali" }).
 */
export function t(text, vars) {
  if (typeof text !== "string") return text;
  const dict = DICTS[state.code];
  let out = (dict && dict[text]) || text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return out;
}
