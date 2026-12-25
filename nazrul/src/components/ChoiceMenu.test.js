import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import CabinMenu from "./ChoiceMenu";

function Page() {
  const [cabin, setCabin] = useState("Economy");
  return <CabinMenu value={cabin} onChange={setCabin} />;
}

test("the cabin can be chosen by mouse or keyboard, and Escape changes nothing", () => {
  render(<Page />);
  const button = screen.getByRole("combobox", { name: "Cabin class: Economy" });
  fireEvent.click(button);
  expect(screen.getAllByRole("option")).toHaveLength(4);
  fireEvent.click(screen.getByRole("option", { name: /Business/ }));
  expect(button).toHaveAccessibleName("Cabin class: Business");
  expect(screen.queryByRole("listbox")).toBeNull();

  fireEvent.keyDown(button, { key: "ArrowDown" });
  fireEvent.keyDown(button, { key: "ArrowDown" });
  fireEvent.keyDown(button, { key: "Enter" });
  expect(button).toHaveAccessibleName("Cabin class: First");

  fireEvent.keyDown(button, { key: "ArrowUp" });
  fireEvent.keyDown(button, { key: "Home" });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(button).toHaveAccessibleName("Cabin class: First");
  expect(screen.queryByRole("listbox")).toBeNull();
});
