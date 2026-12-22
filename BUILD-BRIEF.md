# CannonPulse: build brief

Status: **plan approved Dec 22 2026.** Stages 0 and 1 are built and on the test site. Stage 2 waits for Jeff's yes after the rink test. See `STATUS.md`.

A phone web app that measures how hard a kid shoots, with no radar gun. The phone hears the stick hit the puck, then the puck hit the boards, and works out the speed from the distance. It is for a family to compete on, so a wrong number is worse than no number.

## Decisions (Dec 22 2026)
| Topic | Decision |
|---|---|
| Name | CannonPulse. The repo stays `shotspeed-builds` |
| Where it's used first | An outdoor rink, 72 ft (22 m) long, with plywood on the end wall |
| Marks moved by hand | The shot stays in that player's history with a "fixed by hand" tag, but never counts for bests, trophies or boards (approved with the plan) |
| Logo | Logo 3, the scoreboard (`logo-options/`) |
| Sign-in | No email. Nicknames only, with a backup code to move to a new phone |
| Boards | One code per group (Family, Friends). The owner can remove people or change the code. No public list |
| Wild readings | Over 180 km/h never counts. A shot far above a player's best waits until a second one comes close |
| Test clip | Goes through the phone's share sheet. Never to a server |
| Look | Scoreboard-bulb amber on near-black, red goal light for "New best!". Light and dark themes |
| Addresses | All on shotpulse.app, none with "jeffscarcello" |

## Stages
Each stage is finished, tested and on the test site before the next one starts.
0. **Set up:** test site, database, updater, visible version, Check for updates.
1. **Prove it works:** one test page (below). **Stop for Jeff's yes.**
2. **Shoot:** three-step setup, shoot screen, shot types, history, charts, settings, help, backup.
3. **Players:** profiles, avatars with hockey gear, XP, levels, trophies, challenges.
4. **Family and friends boards.** Then the live site, only after Jeff's yes.

## Stage 1: the test page
### The maths
- Flight time = gap - (target-to-phone distance - stick-to-phone distance) / speed of sound.
- Speed of sound = 331.3 + 0.606 x temperature in C.
- Check: phone beside the shooter, 10 m, 20 C, gap 0.429 s gives 90.0 km/h.
- The gap is counted in sound samples from the microphone, not from a clock. If the phone drops any sound during a shot, that shot is thrown out.

### How it hears a shot
Ways considered:
- **Loudness only:** simple, but fooled by voices, scrapes and echoes. Rejected.
- **Trained on recordings:** needs hundreds of clips we don't have, and can't explain a mistake. Rejected for now.
- **Sharp-hit detector plus what the test shot taught it (picked):**
  1. Cut the low rumble (wind, footsteps, most of a voice).
  2. Look for sounds that start very suddenly across many pitches at once. A scrape or a voice starts slowly.
  3. Compare each with the test shot, which taught the app how loud and what kind of sound the stick and boards make here. Only numbers are kept, never the sound.
  4. Accept a pair only if the gap fits a possible speed for that distance.
  5. If two different answers are possible, or either hit is weak, say "Didn't catch that" with the reason. Never guess.

### On the page
- Distance in feet or metres, temperature (with - and + buttons, so below zero is easy), where the phone is, and a safety note.
- Speed, likely error, and a line saying this is the average over the distance, so it reads a bit lower than a radar gun.
- The sound wave with two marks. Drag a mark and the speed changes.
- Which microphone settings the phone really used (echo cancelling, noise removal and automatic volume should all be off). It warns if a Bluetooth headset is the microphone.
- Shot type buttons and a results list, so each type can be scored.
- **Send a test clip:** saves one short sound file through the share sheet, only when tapped.
- **Check with slow motion:** pick a video, step frame by frame, mark the stick hit and the boards hit, and compare. The video stays on the phone.

### Limits
- Refuse a distance under 3 m (10 ft) and speeds under 15 or over 180 km/h.
- Listening happens only on this page, with a clear "Listening" sign, and stops when the screen is left or locked.
- The microphone is ignored while the app plays its own sounds.

### What to expect (estimates, to be checked on the rink)
| Distance | Likely error | Slow-motion check is good to |
|---|---|---|
| 10 m (33 ft) | about 1.5% | about 1% |
| 15 m (49 ft) | about 1% | about 1% |

These assume the distance is right to 5 cm, the puck starts within 12 cm of its spot, and each mark is right to 2 ms. The reading is also a few percent under the top speed, because the blade stays on the puck for a moment and ice slows the puck.

### Known risks
1. **Wrist shots and backhands** may have no sharp first sound, because the puck starts on the blade. Stage 1 measures how often each type works. If a type can't be trusted, the app says so and we decide what to do with it.
2. **Wind, skates and a cold phone** outdoors.
3. **iPhone may not switch off every microphone clean-up.** Reports disagree, so the page shows what the phone did.
4. **A net in front of the plywood** hides the second sound. Shoot at bare plywood.
5. **Slow-motion videos** may be re-timed when picked from Photos. The steps will cover how to avoid it, and the page compares the video's length to catch it.

### Pass marks (my pick)
Ten shots of each type, at 33 ft and again at 50 ft:
- Slap and snap: at least 8 of 10 caught.
- Every reading checked on video is within 5%.
- No made-up speeds from talking, skating, stick taps or a missed shot.

### Tests before Jeff sees it
Made-up sound files with known gaps, played through the real page as a fake microphone: clean, echo, music, talking, wind, stick taps, scrapes, bounces, quiet shots, a miss with no second hit, and two shots close together. Each must give the right speed (within its shown error) or "Didn't catch that".

## Reuse
| Part | Copied from (read only) | New here |
|---|---|---|
| Layout, pop-ups, settings, help, updates, report a problem | CrankPulse `index.html`, `app.js`, `help.js` | Scoreboard look, big number, puck streak |
| Avatars | CrankPulse `avatar.js` | Helmet, jersey, gloves, stick |
| Players, backup code, friend codes, trophies, XP | StackPulse `players.js`, `loader.js`, `meta.js` | Hockey trophies, group boards, no Everyone board |
| Server, updater, offline | Both | Score checks |
| Microphone | StrokePulse v3.23 lesson: automatic volume off | Shot listening, sound wave, marks |
| Tests | CrankPulse tour, a11y, buttons, sheet, harness | Made-up shot sounds |

Every copied file starts with a line saying where it came from. The other apps are only read, never changed.

## Resources (approved and created Dec 22 2026)
For the test site:
1. Cloudflare Worker `cannonpulsetest`, at https://cannontest.shotpulse.app
2. Cloudflare database (D1) `cannonpulsetest`
3. Cloudflare Worker `cannonpulse-updater`, at https://cannon-updater.shotpulse.app, checking every 5 minutes, with one secret (`HOOK_SECRET`)
4. Permission for Claude to push to the `main` branch of `shotspeed-builds`, which is where the updater looks
5. A Claude cloud environment `CannonPulse` that can open those two addresses, so the real site can be tested

Jeff adds one GitHub webhook himself, with steps given in the chat. Until then the 5-minute check installs each build. The default workers.dev addresses are switched off.

Later, asked again first: live Worker `cannonpulse`, live database `cannonpulse`, https://cannonpulse.shotpulse.app, a daily problem-reports task, and a line in the weekly health check.

No domain to buy, no emails sent, no paid service added.

## Data and safety
- Sound stays on the phone and is never saved, unless Jeff taps to send one test clip.
- Boards show nickname, avatar, level and best speeds only. No real names, emails, photos or places.
- The server works out the speed again from the gap, distances and temperature, and refuses anything that doesn't add up, is out of range or is sent too fast. It can't hear the shot, so someone skilled could still fake a believable score. Boards by code keep that among people who know each other.
- "Far above a player's best" starts as 25% over their best for that shot type, once they have 5 shots. The second shot must be within 10% of it.
- Problem reports go to support@shotpulse.app and hold counts only.
- Safety note in setup: clear area, a proper backstop, nobody near the target, and the phone behind or beside the shooter.
- The repo is public: no keys, real names, emails or anything about real kids. Made-up test data only.

## House rules
- Test site first. Live only after Jeff says yes in the chat.
- No terminal steps for Jeff. Plain steps and direct links.
- Look and layout: CrankPulse's structure and the `app-house-style-layout` rules. Every screen at 375, 393 and 430 px, portrait and landscape, and 1280 px, in both themes, with a fake notch and home bar, long names, zero and many items, and Largest text.
- Main tabs (my pick): Shoot, Progress, Challenges, Boards, Settings.
- Every button tapped by a test. Any page or console error fails. Each bug gets a test that fails without the fix.
- Names in code: app `cannonpulse`, builds `can-<date><letter>`, phone storage `cnp_`, offline cache `cannonpulse-<build>`.

## Name check (Dec 22 2026)
Web searches only. The US and Canadian trademark registers and the full App Store were not searched. Nothing bought.

| Name | Finding |
|---|---|
| **CannonPulse** (chosen) | No match found. Shares results with cannon games. .com, .app and .ca were free |
| ThwackPulse, ClangPulse | No match found. Not chosen |
| PuckPulse | Several hockey apps, domains taken. Rejected |
| ClapperPulse | Close to Clapometer and Clapo, both shot speed apps. Rejected |
| BiscuitPulse | Biscuit: The Hockey App, and Green Biscuit pucks. Rejected |
| TwigPulse | Twig Sports sells hockey training gear. Rejected |

## Parked
A phone at each end of the rink, App Store version, own domain.
