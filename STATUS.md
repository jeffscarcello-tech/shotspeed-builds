# CannonPulse: status

Last updated: Dec 31 2026. Stages 0 and 1 are done and on the test site. **Stopped for Jeff's rink test. Stage 2 starts only after his yes.**

## Installed
| Site | Address | App build | Server |
|---|---|---|---|
| Test | https://cannontest.shotpulse.app | can-20261231b (v0.1.2: what's new shows once) | loader c1, updater u1 |
| Live | later: https://cannonpulse.shotpulse.app | none | none |

How to check: https://cannontest.shotpulse.app/api/health shows the build. https://cannon-updater.shotpulse.app shows the last install.

## Cloudflare (test only)
| What | Name | Notes |
|---|---|---|
| Worker | `cannonpulsetest` | binding `DB` |
| Worker | `cannonpulse-updater` | bindings `TEST_DB`, secret `HOOK_SECRET`; timer `*/5 * * * *` |
| Database (D1) | `cannonpulsetest` | id `0c4820e6-f3d3-4788-800c-cb59cf5848a8` |

workers.dev addresses are off for both. Jeff added the GitHub webhook on Dec 22 2026. To check it: after a push to `main`, `lastCheck` on the updater page changes within seconds. The 5-minute timer is the backup. The Claude cloud environment `CannonPulse` may open those two addresses.

## Newest files
- `source/`: all source and tests. `test/`: the installed build. `BUILD-BRIEF.md`: the approved plan. `README.md`: how it works and how to ship.

## Done in Stage 1
Setup in three steps with a test shot, listening, shot types, speed with its likely error, the sound wave with two lines to drag, slow-motion check, results by shot type, one test clip through the share sheet, rink steps, check for updates, report a problem, text size, light and dark.

Not in yet (Stage 2): backup and restore, full Help, history and charts.

## Tested on can-20261222b
- Sound: 77 checks, no wrong speeds. Two people shooting within 0.9 s: 2,000 fresh pairs, no wrong speeds. An earlier setting gave up to 3 in 2,000, so the test allows 5 in 1,000 for that case only, and the steps say one shooter at a time.
- Server 23, buttons 74, sound through the real page 24, updates 16, pop-ups 18, iPhone basics on 19 screens in 2 themes, tour 3,460 checks. All passed.
- Real test site: the page matches the build, it updated from can-20261222a with the Check for updates button and kept the setup, read a made-up 68 km/h shot as 68.0, and opens with no signal.

How often made-up shots were caught (60 each, the rest said "Didn't catch that"):
| Sound | Caught |
|---|---|
| Clean, garage echo, talking nearby, scrapes | 60 |
| Quiet shots | 59 |
| Echo off a far wall | 54 |
| Wind | 53 |
| Music | 49 |
| Stick taps just before | 42 |
| Puck skipping on the ice | 24 |
| Shouting beside the phone | 13 |
| Loud music | 8 |
| Strong wind | 5 |

**Not tested:** a real iPhone microphone, real shots (wrist and backhand most of all), real slow-motion videos, VoiceOver itself.

## Waiting on Jeff
1. The rink test: ten of each type from 33 ft and 50 ft, and a few checked in slow motion.
2. Yes or no to Stage 2.

Pass marks: slap and snap at least 8 of 10 caught, video checks within 5%, no made-up speeds.

Decided Dec 22 2026: the test site is **not** added to the "Weekly app health check".

## Known, for Stage 2
- Cloudflare adds its visitor-counting script to pages on shotpulse.app. Our page blocks it, so nothing is sent, but it logs an error. Fix in the next server version (c2): add `no-transform` to the page's Cache-Control, and check the page still arrives compressed. Don't change the setting for the whole domain, ShotPulse uses it.
- Puck skips and stick taps cause most of the misses. Tune with Jeff's real clips, not more made-up ones.

## Next versions
App `can-<date><letter>`, v0.2. Server c2, updater u2.

## Other apps
CrankPulse, StackPulse and StrokePulse: only read. Nothing of theirs changed.
