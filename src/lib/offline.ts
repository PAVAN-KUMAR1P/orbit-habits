/** Saves the app for offline use, without slowing down the first visit. */
export function registerOfflineHelper() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Not on https or localhost. The app works, but only while online.
    });
  };
  // The app starts in two steps, so the page has often finished loading by now and will not say so again.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
