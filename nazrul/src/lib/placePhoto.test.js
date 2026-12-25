import { airportFor, photoTitles, readPhoto } from "./placePhoto";

const page = (title, pageimage, more) => ({ title, pageimage, thumbnail: { source: `https://thumb.wikimedia.org/x/960px-${pageimage}` }, ...more });

test("a country or state with a flag gets a city photo instead", () => {
  expect(photoTitles("Germany")[0]).toBe("Berlin");
  expect(photoTitles("penang")[0]).toBe("George Town, Penang");
  expect(airportFor("Germany").code).toBe("BER");
});

test("small letters and longer texts still find the city", () => {
  expect(photoTitles("berlin")).toContain("Berlin");
  expect(photoTitles("trip to seoul with mum")).toContain("Seoul");
  expect(photoTitles("  ")).toEqual([]);
  expect(airportFor("")).toBeNull();
});

test("flags, unclear pages and other websites are skipped", () => {
  const reply = {
    query: {
      normalized: [{ from: "berlin", to: "Berlin" }],
      redirects: [{ from: "Big Apple", to: "New York City" }],
      pages: {
        1: page("Germany", "Flag_of_Germany.svg"),
        2: page("Berlin", "Museum.jpg"),
        3: page("Georgia", "Hills.jpg", { pageprops: { disambiguation: "" } }),
        4: page("New York City", "Skyline.jpg"),
        5: { ...page("Bad", "Bad.jpg"), thumbnail: { source: "https://example.com/a.jpg" } },
      },
    },
  };
  expect(readPhoto(reply, ["Germany", "Georgia", "Bad", "berlin"]).src).toContain("Museum.jpg");
  expect(readPhoto(reply, ["Big Apple"]).credit).toBe("https://commons.wikimedia.org/wiki/File:Skyline.jpg");
  expect(readPhoto(reply, ["Germany"])).toBeNull();
  expect(readPhoto({}, ["Berlin"])).toBeNull();
});
