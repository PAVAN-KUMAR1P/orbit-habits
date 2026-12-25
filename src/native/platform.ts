declare global {
  interface Window {
    /** Put there by the Android app before the page starts. Missing in a browser. */
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

/** True inside the Android app, false on the website. */
export const isAndroidApp = (): boolean => window.Capacitor?.isNativePlatform?.() === true;
