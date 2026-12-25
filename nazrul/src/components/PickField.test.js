import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PickField, { Picker, findOptions } from "./PickField";

const COUNTRIES = [
  { value: "AF", label: "Afghanistan" },
  { value: "CI", label: "Côte d’Ivoire", words: ["ivory coast"] },
  { value: "MY", label: "Malaysia", flag: "🇲🇾" },
  { value: "GB", label: "United Kingdom", words: ["uk"] },
];
const MONTHS = ["January", "February", "March", "April", "May", "June"].map((label, i) => ({ value: String(i + 1), label, short: label.slice(0, 3) }));

function Country({ onBlur }) {
  const [v, set] = useState("");
  return <PickField id="c" label="Nationality" placeholder="Choose a country" search="Search countries" popular={["MY"]} options={COUNTRIES} value={v} onChange={set} onBlur={onBlur} />;
}
function Month() {
  const [v, set] = useState("");
  return <Picker label="Month" placeholder="Month" columns={3} options={MONTHS} value={v} onChange={set} />;
}

test("typing finds a country by name, accent, short name or nationality", () => {
  const find = (q) => findOptions(COUNTRIES, q).map((c) => c.value);
  expect(find("uk")).toEqual(["GB"]);
  expect(find("cote")).toEqual(["CI"]);
  expect(find("Malaysian")).toEqual(["MY"]);
  expect(find("king")).toEqual(["GB"]);
  expect(find("zzz")).toEqual([]);
});

test("a country can be searched and chosen, and the field takes focus back", () => {
  const onBlur = jest.fn();
  render(<Country onBlur={onBlur} />);
  const button = screen.getByRole("combobox", { name: "Nationality Choose a country" });
  fireEvent.click(button);
  expect(screen.getAllByRole("option")).toHaveLength(5); // Malaysia is also in "Often chosen"
  const box = screen.getByRole("combobox", { name: "Search countries" });
  fireEvent.change(box, { target: { value: "united" } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(button).toHaveAccessibleName("Nationality United Kingdom");
  expect(button).toHaveFocus();
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onBlur).not.toHaveBeenCalled();
});

test("months work with the arrow keys and a first letter; Escape changes nothing", () => {
  render(<Month />);
  const button = screen.getByRole("combobox", { name: "Month: Month" });
  fireEvent.keyDown(button, { key: "m" });
  fireEvent.keyDown(button, { key: "m" });
  fireEvent.keyDown(button, { key: "Enter" });
  expect(button).toHaveAccessibleName("Month: May");
  fireEvent.click(button);
  fireEvent.keyDown(button, { key: "ArrowUp" });
  fireEvent.keyDown(button, { key: "Enter" });
  expect(button).toHaveAccessibleName("Month: February");
  fireEvent.click(button);
  fireEvent.keyDown(button, { key: "ArrowRight" });
  fireEvent.keyDown(button, { key: "Escape" });
  expect(button).toHaveAccessibleName("Month: February");
  expect(screen.queryByRole("listbox")).toBeNull();
});
