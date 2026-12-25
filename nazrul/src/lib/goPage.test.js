// public/go.html sends flight buyers to the seller through Google's form.
import fs from "fs";
import path from "path";
import { TextDecoder, TextEncoder } from "util";

Object.assign(global, { TextDecoder, TextEncoder }); // jsdom needs them
const { JSDOM } = require("jsdom");

const html = fs.readFileSync(path.join(process.cwd(), "public/go.html"), "utf8");

function open(hash) {
  let sent = null;
  const dom = new JSDOM(html, {
    url: `https://bookingflex.test/go.html#${new URLSearchParams(hash)}`,
    runScripts: "dangerously",
    beforeParse(window) {
      window.HTMLFormElement.prototype.submit = function () {
        sent = { to: this.action, method: this.method, fields: [...this.elements].map((e) => [e.name, e.value]) };
      };
    },
  });
  return { sent, title: dom.window.document.getElementById("title").textContent };
}

test("sends the form unchanged to Google and names the site", () => {
  const { sent, title } = open({ to: "https://www.google.com/travel/clk/f", form: "u=Evsv_-abc%3D%3D&x=a%2Bb", site: "eDreams" });
  expect(sent).toEqual({ to: "https://www.google.com/travel/clk/f", method: "post", fields: [["u", "Evsv_-abc=="], ["x", "a+b"]] });
  expect(title).toBe("Taking you to eDreams…");
});

test.each([
  ["another site", { to: "https://evil.example/travel/clk/f", form: "u=x" }],
  ["a lookalike", { to: "https://www.google.com.evil.example/travel/clk/f", form: "u=x" }],
  ["another Google page", { to: "https://www.google.com/url?q=x", form: "u=x" }],
  ["a script", { to: "javascript:alert(1)", form: "u=x" }],
  ["no form", { to: "https://www.google.com/travel/clk/f" }],
  ["nothing", {}],
])("refuses %s", (_, hash) => {
  const { sent, title } = open({ ...hash, site: "<img src=x onerror=alert(1)>" });
  expect(sent).toBe(null);
  expect(title).toMatch(/doesn't work/);
});
