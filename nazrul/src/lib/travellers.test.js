import { ageOn, bornFrom, fullName, namesOnly, travellerErrors, travellersFor } from "./travellers";

const ok = { type: "adult", title: "Mr", firstName: "Ali", lastName: "Bin Abu", born: "1990-05-10", nationality: "MY", loyalty: "" };

test("one traveller per person, adults first", () => {
  expect(travellersFor({ adults: 2, children: 1, infants: 1 }, 4).map((t) => t.type)).toEqual(["adult", "adult", "child", "infant"]);
  expect(travellersFor(undefined, 2).map((t) => t.type)).toEqual(["adult", "adult"]);
  expect(travellersFor({ adults: 1 }, 3)).toHaveLength(3);
});

test("only real days are accepted", () => {
  expect(bornFrom("5", "2", "1990")).toBe("1990-02-05");
  expect(bornFrom("31", "2", "1990")).toBe("");
  expect(bornFrom("1", "", "1990")).toBe("");
  expect(ageOn("2025-03-18", "2027-03-17")).toBe(1);
  expect(ageOn("2025-03-17", "2027-03-17")).toBe(2);
});

test("a complete traveller has no errors", () => {
  expect(travellerErrors(ok, "2027-03-27")).toEqual({});
  expect(Object.keys(travellerErrors(travellersFor(undefined, 1)[0], "2027-03-27"))).toEqual(["title", "firstName", "lastName", "born", "nationality"]);
  expect(travellerErrors({ ...ok, lastName: "A/L Raju" }, "2027-03-27")).toHaveProperty("lastName");
});

test("the age must fit the ticket on the last flight", () => {
  const baby = { ...ok, type: "infant", title: "Miss", born: "2025-03-20" };
  expect(travellerErrors(baby, "2027-03-17")).toEqual({});
  expect(travellerErrors(baby, "2027-03-27")).toHaveProperty("born");
  expect(travellerErrors({ ...baby, type: "child" }, "2027-03-27")).toEqual({});
  expect(travellerErrors({ ...ok, born: "2020-01-01" }, "2027-03-27")).toHaveProperty("born");
});

test("only names are kept in the browser", () => {
  expect(namesOnly([ok])).toEqual([{ type: "adult", title: "Mr", firstName: "Ali", lastName: "Bin Abu" }]);
  expect(fullName(ok)).toBe("Mr Ali Bin Abu");
});
