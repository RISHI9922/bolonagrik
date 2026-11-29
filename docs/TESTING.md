# Testing record

Only tests that were actually run are listed as passed. Date of the runs: **27 November 2026**.

Environment: macOS 26.5.2 on Apple silicon, Node 26.13.1, Docker 29.9.3, Google Chrome 158 on the
host, Chromium 156 (Debian) in the test container. The application image uses Node 24.

## Release candidate checks (27 November, repeated 28 November 2026)

| Check | Command | Result |
| --- | --- | --- |
| Docker build from a fresh clone, no cache, empty environment, no environment file | `docker compose build --no-cache` | Built and healthy (base images were already on the machine) |
| Type check, lint | `npm run typecheck`, `npm run lint` | Passed |
| Unit and API tests, Node 26 on the host | `npm test` | 216/216 passed |
| Same tests on the container's Node 24 | `node --test "server/test/*.test.ts"` | 216/216 passed |
| Browser journey, recording, offline, Linux Chromium | `npm run test:e2e:docker` | 32/32 passed |
| Layout audit, 15 sizes and settings | `npm run qa:visual` | 180 captures: no sideways scroll, clipping, overlap, uneven edges, targets under 48 or microphone out of view |
| Browser-made JPEG, PNG and WebP through the server's photo cleaning | Script in the browser | Stored pictures decode to identical pixels |
| Dependency checks (28 November) | `npx expo-doctor`, `npm audit` | 20/20; 3 moderate, none high |
| Saved report after a container restart; consent record in the database (28 November) | Script against the running container | Report readable; three confirmations and time stored, not returned by the API |
| Pitch deck (28 November) | `npm run pitch:pdf` | 9 pages, 0.67 MB, text selectable, no coloured pixels, no overflow |
| Security probes on a throwaway container | Custom scripts | See below |

The 27 regression tests in [hardening.test.ts](../server/test/hardening.test.ts) cover the defects
fixed on this date. The first 26 failed on the previous code. The last covers a fault introduced and
caught during this work.

| Probe | Before | After |
| --- | --- | --- |
| Disk full (3 MB volume): photo report / health | 500 / 200 | 507 / 503, saved reports still listed |
| 200 MB request body | Read to the end, then 413 | Refused early, 413 |
| Request target `//` | 500 | 400 |
| Photo metadata and damaged JPEG sent directly | Stored unchanged | Removed; damaged file refused |
| 700 quick reads from one address | All answered | Limited after 600 |
| 500 half-sent requests | Held; health answered | Health answered; closed after about 15 s |
| Stop with an upload open | Waited the whole grace period | Exit 0 in 5 s |

Not repeated for this candidate: the contrast and keyboard audit, the app colour check and
performance measurements.

Behaviour compared with the previous version, same scripted scenarios: no difference in recording
again over corrected text, switching to typing, leaving and returning, reload, double submit, browser
back, direct addresses, language switching and a blocked microphone.

## Fresh clone from GitHub (29 November 2026, commit `f73c7b6`)

Cloned from the repository into an empty folder; no environment file.

| Check | Result |
| --- | --- |
| `docker compose build --no-cache`, then start on another port and project name | Built, healthy |
| Submit, repeat, read back, restart | One ticket, text intact; 404 for another browser ID; refused without consent |
| `npm test`, `npm run test:e2e:docker` | 216/216, 32/32 |
| Type check, lint | Passed |

The unit and browser tests ran with packages copied from the author's working folder, not a new
`npm ci`; the Docker build installed its own.

## Fresh clone of the public repository (29 November 2026, commit `5705bf8`)

Cloned without signing in, after the repository was made public.

| Check | Result |
| --- | --- |
| `docker compose build --no-cache`, then start on another port and project name | Built, healthy |
| Submit, repeat, read back, restart | One ticket, text intact; 404 for another browser ID; refused without consent |
| `npm test`, `npm run test:e2e:docker` | 216/216, 32/32 |
| Type check, lint | Passed |

The unit and browser tests again used packages copied from the author's working folder.

## Android preview 1.2.2 (29 November 2026)

Package built by Expo (build `edece32e-b8e9-4d4a-a9a6-d2202b6b7c08`) from the `android-1.2.2`
branch. These results are separate from the web app's. The pre-release checks in this table used no
physical phone.

| Check | Result |
| --- | --- |
| Unit and browser tests of the Android source | 313/313, 32/32 |
| App code in the package against the source branch | Same bytecode apart from its two checksums; build fingerprint matches |
| Signature, version, size, permissions, debuggable, backup | Same key as 1.2.1; code 6; 99,677,418 bytes; microphone, camera, location only; not debuggable; backup off |
| System log with scripted speech | 1.2.1 wrote the made-up words (4 lines); 1.2.2 wrote none |
| Upgrade from 1.2.1 on an emulator | 3 reports, 1 photo, draft, language and permissions kept |
| Screen walk, Android 16 emulator, English, Hindi, Bengali | Camera, gallery, permission denial, typing, saving and history; no crash |
| Temporary audio files after stop, cancel, leaving, force-stop, restart | Empty |
| GPS position | Not verified: the emulator has no Google Play services |
| Speech recognition by a real service, accuracy | Not verified |

### Physical device (after release)

Follow-up, 29 November 2026, after publication: the developer downloaded the public APK, installed it
on a physical Android phone and tested the app, which ran reasonably well. The phone model, Android
version and per-feature results are not recorded here. It was a developer smoke test, not a formal
accuracy or compatibility benchmark.

## Real voice, one person

| Check | Result |
| --- | --- |
| English in the app, Chrome, quiet room | **Failed:** wrong words; one saved example, "There is a portal in my street" |
| Bengali in the app | **Failed:** wrong words reported; text not recorded |
| Hindi in the app | Not run |
| Six separate recordings through Chrome's recogniser (3 English, 1 Hindi, 1 Bengali, 1 mixed) | Hindi sentence correct; English, Bengali and mixed had errors |

Six recordings cannot measure accuracy. Speech recognition is **not production-ready**.

## Manual voice check

Use Google Chrome with internet access. Record the result of each row.

| # | Do | Expect | Result |
| --- | --- | --- | --- |
| 1 | Tap the orb, tap it again, and allow access | "Recording", the orb moves with your voice, timer | |
| 2 | Say in English: "There is a big pothole near City Hospital" | Matching words; category Roads | |
| 3 | Switch to हिन्दी and say: "सरकारी स्कूल के पास कचरे का ढेर है" | Hindi text; category Garbage | |
| 4 | Switch to বাংলা and say: "স্টেশনের কাছে রাস্তার আলো জ্বলছে না" | Bengali text; category Streetlights | |
| 5 | Correct a word, confirm, and check the details | Your correction is used; suggestions editable | |
| 6 | Type a place, review, consent, submit | A ticket number `BN-YYYYMMDD-XXXXXX` | |
| 7 | Open My complaints, open the ticket, reload | Same ticket and details | |
| 8 | Play the recording on the transcript screen | Your voice | |
| 9 | Turn the network off, then record | Speech-service message; typing still possible | |
| 10 | Block the microphone in site settings | Blocked message; no recording indicator | |
| 11 | Use current location | A position with the device's stated accuracy | |

## Accessibility and performance (custom checks, desktop Chrome)

- The checks above are not a formal audit, and no screen reader was used.
- Home ready, processor slowed four times, median of 30 loads: 385 ms (previous version 374 ms, within
  the spread). First load about 3.8 MB; about 16 s on a 1.6 Mbit/s connection with 150 ms delay,
  because files are not compressed.
- The idle orb uses about 4% of the main thread at that slowdown, 60 frames a second; 0.3% with
  reduced motion or on another tab. These are web figures, **not phone figures**.
- In the first real recordings the old level formula moved the orb under 1.5%. The level now follows a
  decibel scale; replaying those recordings gives a median swell of about 3 to 8%. Not yet watched
  with a live voice.

## What the automated tests cover

- **Rules** ([understanding.test.ts](../server/test/understanding.test.ts),
  [regressions](../server/test/understanding-regressions.test.ts)): categories in the three
  languages and romanised Hindi, whole-word matching, negation, plurals, ambiguity, severity,
  landmarks.
- **API** ([api.test.ts](../server/test/api.test.ts)): creation, idempotent retry, conflicting reuse,
  separation by browser identifier, pagination, validation, malformed and oversized bodies, hostile text,
  photos, path traversal, log privacy, persistence, rate limit.
- **Hardening** ([hardening.test.ts](../server/test/hardening.test.ts)): storage limits and health,
  photo cleaning, consent record, request limits, shutdown, random IDs, container limits.
- **On-phone storage** ([local-repository.test.ts](../server/test/local-repository.test.ts)) and
  **microphone level** ([level.test.ts](../server/test/level.test.ts)), run in Node.
- **Journey** ([flow.test.mjs](../e2e/flow.test.mjs)), **voice**
  ([voice.test.mjs](../e2e/voice.test.mjs)), **experience**
  ([experience.test.mjs](../e2e/experience.test.mjs)) and **network failures**
  ([offline.test.mjs](../e2e/offline.test.mjs)).
- **Design guards** ([design-system.test.ts](../server/test/design-system.test.ts)).

Automated voice tests use a **synthetic microphone and scripted recognition results**. They check how
the app handles audio and text, not whether speech is recognised correctly.

## Known test-environment limitation

On the development Mac, headless Chrome never completed a microphone request, even with a synthetic
device. Voice tests therefore run in the Linux container, and `npm run test:e2e` excludes them.

## Not tested

- Speech accuracy beyond the few recordings above
- Android code on the main branch (1.1.0): no APK built or tested; the published preview is 1.2.2 (above)
- Phone frame rate, and Android compatibility across devices
- iOS, Safari, Firefox, Edge
- The 90-second automatic stop
- Screen readers
- Native speaker review of translations
- Load or penetration testing
