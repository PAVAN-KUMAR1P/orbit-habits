# What is implemented

Orbit habit tracker, as of 25 December 2026. A mobile-first app that works offline and keeps everything on your own device.

Built with React 19, TypeScript, Tailwind CSS 4, Vite 8 and three.js, with Capacitor 9 for the Android app. There is no server and no login.

It comes in two forms from the same code: a website you can install, and an Android app (set up, but no installable file built yet, see section 9).

## 1. The idea

Your habits are planets around a black hole. Doing a habit lights its planet and feeds the black hole. When every habit of the day is done, the disk blazes and two jets of light shoot out.

## 2. Screens

| Screen | What it does |
|---|---|
| **Today** | The living system. Tap a planet to do the habit, tap its name to open it. Scroll up for the list, grouped by morning, afternoon, evening and anytime. |
| **Progress** | Done today, a check table for this week, a star chart of the last 17 weeks, and the streaks of every habit |
| **Focus** | A timer inside the black hole's shadow |
| **Quick view** | The compact widget: reading ring, one tap for +15 minutes, and the first three habits |
| **Settings** | Light or dark deck, moving or still, backup, archived habits, install help, erase everything |
| **Habit page** | A close-up of that habit's planet, streaks, history, editing any past day, move, archive, delete |

## 3. Habits

- [x] Three kinds: yes or no, amount (8 glasses), and time (30 minutes)
- [x] Reading as a built-in habit with its own planet, notes and totals
- [x] Pick days of the week, time of day, target, unit and planet
- [x] Four ready-made ideas for the first launch, shown as empty places in the orbit
- [x] Edit, reorder, archive, restore and delete
- [x] Undo for 5 seconds after ticks, additions, archiving, deleting, importing and erasing
- [x] Changing a target or the planned days never changes older days

## 4. Streaks and progress

- [x] **Never miss twice:** one missed day is forgiven, two in a row reset the streak
- [x] Days that are not planned are skipped, and today never counts as missed
- [x] 30-day consistency in percent
- [x] Best streak
- [x] Star chart in the style of the GitHub heatmap: fuller days are larger and brighter

## 5. Reading

- [x] One-tap +5, +15 and +30 minutes
- [x] Daily target with a progress bar
- [x] Totals for this week and this month
- [x] Optional book title and pages, and a list of what you read

## 6. Focus Mode

- [x] Countdown with a dial from 5 to 120 minutes, and shortcuts for 25 and 45
- [x] Stopwatch
- [x] Pause, resume, finish and log, discard
- [x] Survives reloads, a locked screen and closing the app, because it stores the start time and not a running number
- [x] A bar on every other screen while a session runs
- [x] Sound and vibration at the end while the app is open, and the screen stays on (where the browser allows it)
- [x] A session past midnight counts for the day it started

## 7. Data

- [x] Everything is saved in the browser's `localStorage` under `habit_tracker_v1`
- [x] Export to a JSON file, and import by adding to what is there or replacing it
- [x] Importing the same file twice changes nothing
- [x] Damaged data is set aside and can be downloaded, never thrown away
- [x] Clear messages when storage is full or blocked. A tick that could not be saved is not shown as done.
- [x] Two open tabs never overwrite each other
- [x] Saved data has a version number, ready for future changes
- [x] `getWidgetSnapshot()` gives plain JSON for a future native widget

## 8. Works like an app

- [x] Installs to the home screen and opens full screen
- [x] Works fully offline, 3D included
- [x] Ready to publish with one command (`npm run deploy`), with security settings included
- [x] The day changes by itself at midnight
- [x] If a screen crashes, a rescue screen offers a reload and a backup

## 9. Android app

Named **Orbit** (`com.orbithabits.app`), version 1.0.0, for Android 8 and newer.

- [x] Android project in `android/`, with its own app icons
- [x] The app has no internet permission, so it cannot go online
- [x] Back button: closes an open panel, then goes to Today, then minimizes the app
- [x] Backups are saved to Documents/Orbit on the phone, then offered to other apps such as Drive or mail
- [x] A safe copy of every change, because Android writes local storage to disk only after a few seconds
- [x] The screen stays on during a focus session
- [x] Habits are included in Android's encrypted backup and phone-to-phone transfer
- [x] Draws edge to edge, portrait only
- [x] Release signing set up, with the key in `android-signing/` (not in git)
- [x] Signed APK, about 3 MB, tested on a virtual phone (section 12)

**Keep a private copy of `android-signing/`.** Updates to an installed app must be signed with the same key.

## 10. The space

Everything is drawn live by the app. There are no stock pictures or videos.

| Part | How it works |
|---|---|
| **Black hole** | Follows bent light rays for every pixel near the hole (Schwarzschild solution). The arc over the top, the thin photon ring and the stretched stars all come out of that calculation. |
| **Glowing disk** | Inner gas moves faster, and the side spinning toward you is brighter. It brightens as habits are done. |
| **Jets** | Appear when the whole day is complete |
| **Seven kinds of planet** | Golden, blue and violet gas giants, a red desert, a pink moon, an ice world and a living world with seas and clouds. Reading has rings. |
| **Planet light** | Planets are lit by the disk. A habit not done yet is a dark, sleeping world. |
| **Sky** | Nebulas, the band of a galaxy, thousands of stars and drifting dust |
| **Travel** | Changing tabs flies you to another part of space |
| **Focus** | The disk grows as time passes, and dust streams by |
| **Falling matter** | A glowing trail flies from your finger into the hole |

It saves power by itself: half speed when nothing happens, a pause when the app is hidden, and lower sharpness on slow phones. **Settings, Motion, Still** stops all movement. The phone's own "reduce motion" setting does the same.

## 11. Design tools used

| Tool | How it was used |
|---|---|
| **3D World** ([3d-world-building](https://github.com/haseeb090/3d-world-building)) | One scene for the whole app that every page travels through, with content sliding over it. The name in the picture was "3D World", and this was the closest match. |
| **Impeccable** | The critique that led to this redesign, and its rules on contrast, motion and one signature idea |
| **UI UX Pro Max** | Its habit tracker advice: one-tap check-in, warm color for streaks, green for done, at most 5 tabs |
| **React Bits** | Five components: ClickSpark, Counter, RubberSegment, CometDial and SloshGauge |
| **Designlang** | Read its Duolingo analysis for ideas. It only analyses live websites, so it could not be used on a picture. |
| **NASA's black hole visualization** | What a real one looks like: [svs.gsfc.nasa.gov/13326](https://svs.gsfc.nasa.gov/13326/) |

The first four were read as guides. Their own scripts were not run or installed.

The project structure follows [streaky-todo](https://github.com/sharmadhiraj/streaky-todo) (MIT). Credits and licenses are in [NOTICE.md](NOTICE.md).

## 12. Checked

The first three and the offline check were run again after the Android code was added. The rest are from earlier
checks of the website.

| Check | Result |
|---|---|
| Automated tests | 64 of 64 pass |
| TypeScript | No errors |
| Known security problems in packages | None |
| Offline reload of the final build | Works, 3D included |
| Test under Cloudflare's own hosting rules | Installs, works offline, and the timer survives |
| Speed while changing tabs, on this laptop | 58 frames per second, and 49 with the processor slowed 4 times |
| Reduced motion | The picture stays completely still |
| Size of the download | About 300 KB of code, half of it 3D that loads after the app is usable |

The Android app, on a virtual phone with Android 16:

| Check | Result |
|---|---|
| Tap, then force-close 0.4 seconds later | 5 of 5 taps kept. With local storage alone, 0 of 3 were. |
| Restart the phone, update the app, airplane mode | Everything kept |
| Local storage wiped or damaged | Repaired from the safe copy |
| Focus timer after closing the app | Correct |
| Uninstall, reinstall, restore from Android's backup | Everything back |
| Five years of heavy use, 18,250 entries | Works, a tap takes about 0.2 seconds |

A force-close within about 0.15 seconds of a tap can still lose that tap.

**Not checked:** a real phone, iPhone Safari, and a screen reader.

## 13. Not implemented

- Automatic sync between devices. Move data with a backup file.
- Reminders and notifications
- A real home screen widget. Quick view shows what it would look like, and the data for it is ready.
- "Three times a week on any day" habits. Habits use fixed days.
- Cloud sync, login and friends
- Play Store or App Store release, and an iPhone app

## 14. Where things are

| Path | What it holds |
|---|---|
| `src/types.ts` | The shared data contract. Start here. |
| `src/lib/` | Storage, streaks, timer, actions and undo. No screens, fully tested. |
| `src/components/` | Screens and their parts |
| `src/three/cosmos.ts` | The black hole and the sky |
| `src/three/planets.ts` | The planets |
| `src/three/world.ts` | Puts the space behind the pages and flies between them |
| `public/planets/` | Small portraits made by the planet shader, for lists |
| `src/native/` | The parts that run only inside the Android app |
| `android/`, `capacitor.config.json` | The Android project and its settings |
