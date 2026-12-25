import ms from "./i18n.ms";
import zh from "./i18n.zh";
import it_ from "./i18n.it";
import de from "./i18n.de";
import fr from "./i18n.fr";
import es from "./i18n.es";
import pt from "./i18n.pt";
import pl from "./i18n.pl";
import { LANGUAGES, setLanguage, subscribeLanguage, t } from "./i18n";
import { FLAGS } from "./flags";

const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test.each(Object.entries({ zh, it: it_, de, fr, es, pt, pl }))("%s translates every phrase and keeps its placeholders", (_, dict) => {
  expect(Object.keys(dict).sort()).toEqual(Object.keys(ms).sort());
  for (const [en, text] of Object.entries(dict)) {
    expect(text.trim()).not.toBe("");
    expect(holes(text)).toBe(holes(en));
  }
});

test("every language has a flag", () => {
  LANGUAGES.forEach((l) => expect(FLAGS[l.code]).toBeTruthy());
});

test("a downloaded language shows up once it arrives", async () => {
  const arrived = new Promise((done) => {
    const stop = subscribeLanguage(() => t("Hotels") === "Hoteles" && (stop(), done()));
  });
  setLanguage("es");
  await arrived;
  expect(t("Fly to {name}", { name: "Bali" })).toBe("Volar a Bali");
});
