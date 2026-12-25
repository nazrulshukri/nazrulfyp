import axios from "axios";
import { codeFromLink, finishAppSignIn, takeAppSignInError } from "./appSignIn";

jest.mock("axios", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("@capacitor/app", () => ({ App: { addListener: jest.fn() } }));

const code = "a".repeat(64);
const link = `bookingflex://signin?code=${code}`;
const pending = (redirectTo) => localStorage.setItem("appSignIn", JSON.stringify({ secret: "s", redirectTo }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  axios.post.mockReset();
});

test("reads the code only from the app's own sign-in link", () => {
  expect(codeFromLink(link)).toBe(code);
  expect(codeFromLink(`https://example.com/signin?code=${code}`)).toBeNull();
  expect(codeFromLink("bookingflex://signin?code=short")).toBeNull();
  expect(codeFromLink("bookingflex://other")).toBeNull();
});

test("ignores a link this app did not ask for", async () => {
  expect(await finishAppSignIn(link)).toBeNull();
  expect(axios.post).not.toHaveBeenCalled();
});

test("saves the session, uses the request once and stays inside the app", async () => {
  axios.post.mockResolvedValue({ data: { token: "t", user: { email: "a@test.local" } } });
  pending("/track");
  expect(await finishAppSignIn(link)).toBe("/track");
  expect(localStorage.getItem("userEmail")).toBe("a@test.local");
  expect(await finishAppSignIn(link)).toBeNull();
  pending("//evil.example");
  expect(await finishAppSignIn(link)).toBe("/dashboard");
});

test("a refused code goes back to sign-in with the reason", async () => {
  axios.post.mockRejectedValue({ response: { data: { message: "Expired" } } });
  pending("/dashboard");
  expect(await finishAppSignIn(link)).toBe("/signin");
  expect(takeAppSignInError()).toBe("Expired");
  expect(takeAppSignInError()).toBeNull();
});
