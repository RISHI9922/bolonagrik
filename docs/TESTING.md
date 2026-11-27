# Testing record

Only tests that were actually run are listed as passed. Date of the runs: **27 November 2026**.

Environment: macOS 26.5.2 on Apple silicon, Node 26.13.1, Docker 29.9.3, Google Chrome 158 on the
host, Chromium 156 (Debian) in the test container. The application image uses Node 24.

## Clean-copy checks of these files

| Check | Command | Result |
| --- | --- | --- |
| Docker build from scratch, empty environment, no environment file | `docker compose build --no-cache --pull` | Built in 33 s |
| Start | `docker compose up -d` (on port 8096 for this check) | Healthy |
| Install, type check, lint, Expo Doctor | `npm ci`, `npm run typecheck`, `npm run lint`, `npx expo-doctor` | Passed; 20/20 |
| Unit and API tests | `npm test` | 189/189 passed |
| Browser journey with its own server | `npm run test:e2e` | 21/21 passed |
| Same against the built image, two runs | `E2E_BASE_URL=… npm run test:e2e` | 20 passed, 1 skipped each (it restarts a test-owned server) |
| Same plus recording, Linux Chromium | `npm run test:e2e:docker` | 32/32 passed |
| Layout audit, 15 sizes and settings | `npm run qa:visual` | 180 captures: no sideways scroll, clipping, overlap, uneven edges, targets under 48 or microphone out of view |
| Colour check | `node e2e/monochrome.mjs` on those captures | 0 of 180 have coloured pixels |
| Contrast, names and keyboard, built image | Custom script, 153 captures | 0 contrast failures in 2,392 text items; no unnamed controls; full report by keyboard, including Space |
| Pitch deck | `npm run pitch:pdf` | 9 pages, no missing images or overflowing slides |

Behaviour compared with the previous version, same scripted scenarios: no difference in recording
again over corrected text, switching to typing, leaving and returning, reload, double submit, browser
back, direct addresses, language switching and a blocked microphone.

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
  isolation between browsers, pagination, validation, malformed and oversized bodies, hostile text,
  photos, path traversal, log privacy, persistence, rate limit.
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
- Android: no APK of this version, nothing on a physical device, no phone frame rate
- iOS, Safari, Firefox, Edge
- The 90-second automatic stop
- Screen readers
- Native speaker review of translations
- Load or penetration testing
