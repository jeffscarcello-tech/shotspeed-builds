# CannonPulse

A phone web app that measures hockey shot speed by sound: the stick hit, then the puck hitting the boards. Test site: https://cannontest.shotpulse.app

- `STATUS.md`: where things stand. Read this first.
- `BUILD-BRIEF.md`: the approved plan, decisions, stages and resources.

## How it works
- Flight time = gap between the two hits - (target-to-phone - stick-to-phone) / speed of sound. Speed of sound = 331.3 + 0.606 x temperature in C.
- The gap is counted in microphone samples, never with a clock. If the phone drops sound during a shot, there is no speed.
- The test shot teaches the app what the stick and the boards sound like here. Only numbers are kept, never sound.
- When two answers are possible, or a hit is weak, it says "Didn't catch that". It never guesses.
- Sound stays on the phone. One clip leaves only through the share sheet, when tapped.

## Files
| File | What it does |
|---|---|
| `source/index.html` | The page and its styles (layout copied from CrankPulse) |
| `source/js/shot.js` | The maths and the listening: `Listener` finds hits, `Judge` decides which two are the shot. Limits are named at the top of `Judge` |
| `source/js/mic.js` | The microphone: echo cancelling, noise removal and automatic volume off |
| `source/js/board.js`, `wave.js` | The scoreboard and puck; the sound picture with its two lines |
| `source/js/video.js` | The slow-motion check |
| `source/js/steps.js` | "How to test it", the rink steps |
| `source/js/app.js` | Set up, results, pop-ups, settings, updates. Test hook: `window.__CNP` |
| `source/sw.js` | Offline copy, `cannonpulse-<build>` |
| `source/workers/loader.js` | The site's server (Worker `cannonpulsetest`, version c1) |
| `source/workers/updater.js` | Installs new builds (Worker `cannonpulse-updater`, version u1) |
| `test/` | The build the test site installs: `app.json` and `build.txt` |

## Build, test, ship
- **What's new** (Dec 31 2026): every new version needs an entry at the top of `source/news.json`: none to three short, plain lines on what users can now do or what is fixed. Behind-the-scenes changes: leave the list empty (`"t": []`). The build stops when the entry is missing. The lines show above Update now, and once after updating (`source/whatsnew.js`); new people see nothing. No server part: the build adds the lines to the end of `sw.js`, and an older page reads them there. Test: `node source/tests/browser/whatsnew.test.mjs`; the other tests switch the list off. Nobody reads a list twice (Dec 31, Jeff's report): what was shown above Update now does not come again after the update (`<key>_told`), and an older build named by a server copy that lags is not offered as new (`WhatsNew.now`).
1. Change `source/` only. Give `source/version.json` a new build name: `can-<date><letter>`.
2. `node source/build.mjs` writes `dist/`.
3. `node source/tests/all.mjs` builds and runs every test, about 2 minutes. `STEP=0` to `4` runs one part.
4. `node source/tests/shot.test.mjs` is the sound test. `N` = shots per kind, `SEED` = different shots, `ONLY` = one kind, `WHY=1` = reasons for misses.
5. Copy `dist/app.json` and `dist/build.txt` into `test/`, search the changes for private details, then push to `main`.
6. Check https://cannontest.shotpulse.app/api/health shows the new build. The timer takes up to 5 minutes; with the webhook, about 20 seconds.

Changing a Worker's own code does not go through GitHub. Upload it with `keep_bindings: ['secret_text']`, or the webhook secret is lost, then check the bindings and the `*/5 * * * *` timer.

## Tests
| File | What it checks |
|---|---|
| `tests/shot.test.mjs`, `sounds.mjs` | Made-up shots with known gaps: clean, echo, music, talking, wind, taps, scrapes, quiet, missed, two people shooting at once |
| `tests/server.test.mjs` | The real Worker code: routes, refusals, installs, webhook signature |
| `tests/browser/sound.test.mjs` | The sounds played through the real page as a fake microphone |
| `tests/browser/buttons`, `sheet`, `update`, `a11y` | Every button, pop-ups, updating and offline, tap sizes, names and contrast |
| `tests/browser/tour.mjs` | Every screen at 375, 393, 430 and 1280 px, both ways up, both themes, fake notch, Large and Largest text |

## Recent changes
- Dec 31 2026, `can-20261231a` (v0.1.1): **what's new**. Up to three plain lines above Update now, and once after updating.
- Dec 22 2026, `can-20261222b` (v0.1): two people shooting at almost the same time could give a mixed-up speed. Limits for echoes, bounces, taps and rival hits are stricter. The rink steps now say one shooter at a time.
- Dec 22 2026, `can-20261222a` (v0.1): first build. Test page that times a shot by sound.
