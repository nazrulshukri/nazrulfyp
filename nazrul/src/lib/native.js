// Is this the iPhone/Android app (Capacitor), or the website?
import { Capacitor } from "@capacitor/core";

export const isNativeApp = Capacitor.isNativePlatform();

// The app's own pages live at capacitor://localhost, which friends can't
// open, so shared links always point at the website.
export const SITE_URL = isNativeApp
  ? process.env.REACT_APP_SITE_URL || "https://nazrulfyp.vercel.app"
  : window.location.origin;
