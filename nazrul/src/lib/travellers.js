// Who is flying, as an airline needs it on the ticket. Passport numbers are not
// asked for: nothing is ticketed yet, so there is no reason to keep them.
export const TITLES = { adult: ["Mr", "Ms", "Mrs"], child: ["Master", "Miss"], infant: ["Master", "Miss"] };
export const TYPES = {
  adult: { label: "Adult", ages: "12 or older" },
  child: { label: "Child", ages: "2 to 11" },
  infant: { label: "Infant", ages: "under 2" },
};
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** One empty traveller per person on the trip: adults first. */
export function travellersFor(passengers, people = 1) {
  const n = (v) => Math.max(0, Number(v) || 0);
  let [adult, child, infant] = [n(passengers?.adults), n(passengers?.children), n(passengers?.infants)];
  if (!adult || adult + child + infant !== people) [adult, child, infant] = [Math.max(1, people), 0, 0];
  const make = (type, count) => Array.from({ length: count }, () => ({ type, title: "", firstName: "", lastName: "", born: "", nationality: "", loyalty: "" }));
  return [...make("adult", adult), ...make("child", child), ...make("infant", infant)];
}

/** "YYYY-MM-DD" from what was typed, or "" when it isn't a real day. */
export function bornFrom(day, month, year) {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return "";
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}

/** Full years old on a day, both "YYYY-MM-DD". */
export function ageOn(born, day) {
  const years = Number(day.slice(0, 4)) - Number(born.slice(0, 4));
  return day.slice(5) < born.slice(5) ? years - 1 : years;
}

// The letters an airline ticket can hold.
const NAME = /^[A-Za-z][A-Za-z' -]*$/;
const nameError = (value, which) => {
  const v = String(value || "").trim();
  if (!v) return `Enter the ${which}`;
  return NAME.test(v) ? "" : "Use A to Z only, without / or @";
};

/** What still needs fixing, by field. Empty when the traveller is complete. */
export function travellerErrors(t, lastFlightDay) {
  const errors = {
    title: TITLES[t.type].includes(t.title) ? "" : "Choose a title",
    firstName: nameError(t.firstName, "first name"),
    lastName: nameError(t.lastName, "last name"),
    born: "",
    nationality: /^[A-Z]{2}$/.test(t.nationality) ? "" : "Choose a nationality",
  };
  const day = /^\d{4}-\d{2}-\d{2}$/.test(lastFlightDay || "") ? lastFlightDay : new Date().toISOString().slice(0, 10);
  if (!t.born) errors.born = "Enter a full date of birth";
  else {
    const age = ageOn(t.born, day);
    const fits = { adult: age >= 12 && age < 120, child: age >= 2 && age < 12, infant: age >= 0 && age < 2 }[t.type];
    if (!fits || t.born > new Date().toISOString().slice(0, 10)) errors.born = `This traveller must be ${TYPES[t.type].ages} on the last flight`;
  }
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
}

export const fullName = (t) => [t.title, t.firstName, t.lastName].map((v) => String(v || "").trim()).filter(Boolean).join(" ");

/** Only the names, for pages and storage in the browser. */
export const namesOnly = (travellers = []) => travellers.map((t) => ({ type: t.type, title: t.title, firstName: t.firstName.trim(), lastName: t.lastName.trim() }));
