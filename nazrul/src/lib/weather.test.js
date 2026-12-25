import { skyFor, usualFrom, weatherAt } from "./weather";

const reply = (status, hourly) => ({ status, ok: status === 200, json: async () => ({ hourly }) });
const soon = { temperature_2m: [30.6], weather_code: [95], precipitation_probability: [80], is_day: [0] };
const week = { time: ["2026-01-24T17:00", "2026-01-24T18:00", "2026-01-25T18:00"], temperature_2m: [20, 8, 6], cloud_cover: [0, 90, 90], precipitation: [2, 0, 0], is_day: [1, 0, 0] };

afterEach(() => delete global.fetch);

test("a flight within two weeks gets the forecast for its hour", async () => {
  global.fetch = jest.fn(async () => reply(200, soon));
  expect(await weatherAt("KUL", "2027-01-02T09:35:00", "2026-12-25")).toEqual({ kind: "forecast", temp: 31, icon: "storm", words: "Thunderstorm", rain: 80, night: true });
  expect(global.fetch.mock.calls).toHaveLength(1);
  expect(global.fetch.mock.calls[0][0]).toContain("start_hour=2027-01-02T09%3A00");
});

test("a later flight gets the usual weather, never called a forecast", async () => {
  global.fetch = jest.fn(async () => reply(200, week));
  expect(await weatherAt("LHR", "2027-01-24 18:25", "2026-12-25")).toMatchObject({ kind: "usual", temp: 7, icon: "rain", night: true });
  const asked = global.fetch.mock.calls.map(([url]) => new URL(url).searchParams.get("start_date"));
  expect(asked).toEqual(["2026-01-21", "2025-01-21", "2024-01-21"]);
});

test("falls back to the usual weather when the forecast doesn't reach the date", async () => {
  global.fetch = jest.fn(async (url) => (url.includes("archive") ? reply(200, week) : reply(400)));
  expect((await weatherAt("SIN", "2027-01-09T18:00", "2026-12-25")).kind).toBe("usual");
});

test("asks again after a failure, and not at all for past flights or unknown places", async () => {
  global.fetch = jest.fn(async () => reply(500));
  await expect(weatherAt("BKK", "2027-01-02T09:35", "2026-12-25")).rejects.toThrow();
  global.fetch = jest.fn(async () => reply(200, soon));
  expect((await weatherAt("BKK", "2027-01-02T09:35", "2026-12-25")).temp).toBe(31);
  global.fetch.mockClear();
  expect(await weatherAt("BKK", "2026-11-02T09:35", "2026-12-25")).toBeNull();
  expect(await weatherAt("???", "2027-01-02T09:35", "2026-12-25")).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test("reads weather codes and copes with missing years", () => {
  expect([0, 2, 3, 45, 51, 65, 75, 99].map((c) => skyFor(c)[1])).toEqual(["Clear sky", "Partly cloudy", "Cloudy", "Fog", "Light rain", "Rain", "Snow", "Thunderstorm"]);
  expect(usualFrom([null, null], "18")).toBeNull();
  expect(usualFrom([week, null], "18").wetDays).toBe(4);
});
