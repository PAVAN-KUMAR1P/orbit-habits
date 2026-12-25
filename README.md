# Orbit habit tracker

A habit tracker for your phone that works offline. There is no account and no server: everything is saved in
the browser's `localStorage` under `habit_tracker_v1`. Your habits are planets around a black hole.

See [IMPLEMENTED.md](IMPLEMENTED.md) for everything the app does.

```bash
npm install
npm run dev       # development, http://localhost:5173
npm test          # automated tests
npm run build     # checks types and builds into dist/
npm run preview   # serves the build, http://localhost:4173
```

The service worker runs only in the built version, on `localhost` or an `https` address.

## Publishing

The app is hosted on Cloudflare Pages, which is free. Only the app's own files go online. Habits stay in each
person's browser.

```bash
npx wrangler@latest login    # once, opens the browser to sign in
npm run deploy               # tests, builds and publishes
```

Phones pick up a new version the next time they open the app while online. `public/_headers` holds the
security settings, and `wrangler.toml` holds the project's name.

## Where things are

| Path | What it holds |
|---|---|
| `src/types.ts` | The shared data contract. Start here. |
| `src/lib/storage.ts` | Loading, saving, checking, migrating, backup, `getWidgetSnapshot()` |
| `src/lib/streak.ts` | "Never miss twice" streaks and 30 day consistency |
| `src/lib/changes.ts` | Every user action, each with its undo |
| `src/lib/store.ts` | Keeps the screen and `localStorage` in step, also across tabs |
| `src/lib/focus.ts` | Timer math from timestamps |
| `src/three/` | The black hole, planets and sky. Knows nothing about React or storage. |
| `src/components/` | Screens and their parts |
| `public/sw.js`, `public/manifest.json` | Offline use and installing |

## Rules worth knowing

- One missed planned day is forgiven. A second one in a row resets the streak.
- Days are stored as plain local dates, so travelling does not move them.
- Changing a target or the planned days affects only today onwards.
- A focus session counts for the day it started.
- To change the shape of the saved data, raise `SCHEMA_VERSION` and add a step to `migrations`.

## Native widget

`window.habitTracker.getWidgetSnapshot()` returns plain JSON (`WidgetSnapshot` in `src/types.ts`). In a
Capacitor app, call it after each change and pass the result to the native widget.
