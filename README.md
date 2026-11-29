# BoloNagrik · बोलो नागरिक

**Your Voice. Your City. · आपकी आवाज़, आपका शहर**

A voice-first prototype for reporting public infrastructure problems in India. A citizen speaks or
types what is wrong, checks the words and the place, and gets a saved ticket.

> **Demonstration prototype.** Reports are stored only in this application's local database. They are
> not sent to any government office, and the project has no municipal partnership or endorsement.
>
> **There is no sign-in.** Complaint history is tied to a random identifier stored in the browser, not
> to an authenticated user account. Anyone using the same browser, or holding that identifier, can read
> those complaints. This is not production-grade authorisation or complete data isolation. Please enter
> only made-up details when you try it.

Built for the Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2 (civic services).

![Home, recording, review and ticket screens](docs/screenshots/overview.png)

*Screens captured by automated tests with a synthetic microphone and scripted speech results.*

**Contents:** [Install and start](#install-and-start) · [Problem and solution](#problem-and-solution) ·
[What it does](#what-it-does) · [Voice support](#voice-support-and-its-limits) ·
[Dependencies and cost](#voice-tools-models-dependencies-and-cost) ·
[Architecture](#architecture) · [Verified](#what-has-been-verified) ·
[Configuration](#configuration) · [Limitations](#known-limitations) ·
[Pitch deck (PDF)](docs/BoloNagrik_Pitch_Deck.pdf)

## Install and start

**You need**

| For | Requirement |
| --- | --- |
| Running the app | [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2, and Git |
| Speaking a report | Google Chrome, a microphone and an internet connection |
| First build | Internet access, to download the Node base image and packages |
| API keys or accounts | **None.** No key, sign-up or environment file |

```bash
git clone https://github.com/RISHI9922/bolonagrik.git
```

```bash
cd bolonagrik && docker compose up --build
```

Open **http://localhost:8080** in Google Chrome. Stop with `Ctrl+C`, or `docker compose down`.

- If port 8080 is busy, choose another: `APP_PORT=9090 docker compose up --build`.
- Tickets persist in the `bolonagrik-voice_complaints` Docker volume across restarts. Adding `-v` to
  `down` would permanently delete them.
- Use `localhost`, not your computer's network address: browsers only allow the microphone and GPS
  on `localhost` or HTTPS. The port is published on this machine only.

## Problem and solution

Reporting a pothole or an uncollected garbage pile often means finding the right app and filling in a
long form, usually by typing. That is hard for people who find typing difficult or who prefer to
speak their own language. This is our starting hypothesis; we have not yet done user research.

BoloNagrik makes speaking the first choice, keeps the number of steps small, and keeps the citizen
in control: nothing is rewritten or submitted without their confirmation.

## What it does

| Step | What happens |
| --- | --- |
| First launch | Choose English, Hindi or Bengali, each named in its own script |
| Report tab | Language switch, voice orb, typing and samples, any unsent report |
| Record | The microphone opens only when tapped here. A black ink orb swells with the measured level; timer, stop, cancel |
| Transcript | The recognised words are kept unchanged as the original; the citizen edits a copy |
| Details | Category, severity, landmark and department are suggested by keyword rules and are editable |
| Location | Device GPS with its reported accuracy, and/or typed address and landmark |
| Review | Everything shown once more, optional photo, explicit consent, submit |
| Ticket | Shown only after the server has stored the complaint and returned it |
| My complaints tab | List and detail view for the complaints made from this browser (on Android, saved on the phone) |
| Settings tab | Language, speech note, privacy and demo information |

A language button on every reporting step changes the language without losing the report. Recording
again asks before replacing anything already written. The other scheduled Indian languages are listed
as planned and cannot be selected ([registry](shared/languages.ts)). Retrying a failed submission
never creates a second ticket.

The interface is black and white. The orb stays still when the system asks for reduced motion, and
never moves with sound it has not measured.

## Demo mode: no keys, no microphone

Everything works without credentials.

- **Try a sample (demo)** loads a prewritten English, Hindi or Bengali sentence. It is labelled as a
  sample on screen, and the saved ticket says *Demo sample*.
- **Type instead** is available on the home and recording screens.
- Complaint understanding is whole-word keyword matching with narrow negation rules
  ([shared/understanding.ts](shared/understanding.ts)). It is **not** an AI model.

## Screens

| Record | Check your words | Check the details | Ticket |
| --- | --- | --- | --- |
| ![Recording in Hindi](docs/screenshots/recording.png) | ![Transcript with the original kept](docs/screenshots/transcript.png) | ![Suggested category and severity](docs/screenshots/details.png) | ![Saved ticket](docs/screenshots/ticket.png) |

*Captured by automated tests with a synthetic microphone and scripted speech results.*

## Voice support and its limits

Speech-to-text uses the browser's built-in Web Speech API. The browser decides where recognition runs,
and audio may be sent to its maker's server (for Chrome, Google). The app cannot control its accuracy,
availability or languages.

**Accuracy is not production-ready.** In our own small test (one speaker, a quiet room, six
recordings, 27 November 2026) Chrome made errors in English and Bengali; for example "pothole" was
written as "portal". The sample is far too small to give an accuracy figure. Always check the text,
correct it, or type instead.

| Environment | Recording | Speech-to-text | What has been checked |
| --- | --- | --- | --- |
| Google Chrome on a Mac | Yes | Works, with errors (above) | A few real recordings by one person |
| Chromium, Linux container | Yes | Scripted stand-in | Automated tests with a synthetic microphone |
| Chrome on Android, Edge, Safari | Not checked | Not checked | Nothing |
| Android app | Not saved | Phone's speech service | **Not verified on a phone** |
| Firefox | Expected | Not available; typing fallback | Nothing |

When recognition is missing or fails, the app says so and offers typing. It never fills in words that
were not recognised, and it does not replace words with civic terms.

The speech language follows the interface language: choose বাংলা before speaking Bengali.

## Voice tools, models, dependencies and cost

| Part | Used for | If it fails, changes or starts charging |
| --- | --- | --- |
| Browser's Web Speech API (in Chrome, Google's service) | Speech to text | Typing remains. Saved reports are unaffected. Another recogniser would need a code change, a privacy review and testing |
| Browser `MediaRecorder` and microphone | Recording and playback | Typing remains |
| Browser location | Optional GPS position | The address and landmark are typed |
| Expo, React Native Web, React | The web app | Open-source packages pinned in `package-lock.json`, built into the image |
| Node 24 with built-in SQLite | Server and storage | No run-time npm packages |
| Docker and the `node:24-alpine` image | Build and run | Needed again only to build; the app can also run with Node 24 directly |
| Keyword rules (our code) | Category, severity and landmark suggestions | Not a model; the person can change every suggestion |

The application contains **no AI model**. It needs no paid API, key or hosted service. Public hosting is
not set up and may cost money. The demonstration video's voices are AI generated
(Kokoro text-to-speech), and the code was written with an AI coding assistant (see below).

## Android app (local-first, not yet verified on a phone)

The Android app is **not part of this submission**, and the Android code in this repository has not
been verified on a device. Trial builds made from a modified copy of it are not included: their source
is not in this repository, and the newest has been checked only on an emulator.

On Android, complaints are saved **on the phone only**, in SQLite, with a `LOCAL-` reference. They
are not sent to anyone, and removing the app deletes them. No server, computer or cable is needed for
saving and history. Speech uses the phone's recogniser, which may need the internet; typing always
works. GPS, photos and audio playback are not available.

**Nothing has been verified on a physical device.** The storage logic is tested in Node
([local-repository.test.ts](server/test/local-repository.test.ts)); that is not `expo-sqlite` on a
phone.

A build needs the Android SDK (platform 37, build tools 37.0.0, NDK 27.1.12297006) and Java 17, or
Expo's cloud build with the `preview` profile in [eas.json](eas.json). Expo Go cannot run the speech
module. A release variant signed with the debug key runs without a development server:

```bash
npx expo run:android --variant release --device
```

## Architecture

```
Browser (Expo Router web app)             One container
┌──────────────────────────────┐          ┌──────────────────────────────┐
│ screens → draft state        │  /api    │ Node HTTP server             │
│ voice engine (mic + speech)  │ ───────▶ │  validation → repository     │
│ keyword suggestions (shared) │ ◀─────── │  SQLite file on a volume     │
└──────────────────────────────┘  static  │  serves the exported web app │
                                          └──────────────────────────────┘

Android: screens → client.android.ts → local/repository.ts → SQLite on the phone (no server)
```

## What has been verified

29 November 2026, on a fresh clone of this repository at commit `f73c7b6`; later commits change
documentation only.

| Check | Result |
| --- | --- |
| `docker compose build --no-cache` with no environment file, then start | Healthy; runs as a non-root user |
| Submit, repeat submit, read back, restart the container | Saved once, text intact after restart; another browser ID gets 404; refused without consent |
| `npm test` | 216 of 216 |
| `npm run test:e2e:docker` (Linux Chromium, synthetic microphone, scripted speech) | 32 of 32 |
| Type check and lint | Pass |

**Not verified:** recognition accuracy for people, real GPS, browsers other than desktop Chrome,
Android devices, accessibility with a screen reader, load, and independent security review.

## Technology

- Expo SDK 58, Expo Router, React 19, React Native 0.88, React Native Web, TypeScript
- Node 24 with its built-in HTTP server and SQLite (`node:sqlite`); no runtime npm packages
- Docker multi-stage build on `node:24-alpine`
- Tests: `node:test`, and `playwright-core` driving Chrome or Chromium
- Fonts bundled with the app: Inter, Manrope, Noto Sans Devanagari, Noto Sans Bengali

```
shared/   types, validation, keyword rules, demo samples (used by app and server)
server/   HTTP API, SQLite repository, static files, tests
src/      app/ (screens), components/, state/, voice/, platform/, api/, local/, i18n/, theme/
e2e/      browser tests
docs/     architecture, security, testing, demo script, pitch deck
```

## Local development

Needs Node 24 or newer.

```bash
npm ci
```

```bash
npm run build:web && npm run server
```

Then open http://localhost:8080. For hot reload, run the API and Expo in two terminals:

```bash
DEV_CORS_ORIGIN=http://localhost:8081 npm run server
```

```bash
EXPO_PUBLIC_API_URL=http://localhost:8080 npm run web
```

### Checks

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npm run test:e2e
```

`test:e2e` runs the browser journey in your installed Google Chrome (build the web app first). The
full suite, including recording, runs in a Linux Chromium container:

```bash
npm run test:e2e:docker
```

What was run, and the results: [docs/TESTING.md](docs/TESTING.md).

## Configuration

No variable is required. Placeholders are in [.env.example](.env.example); copy it to `.env` to
change a Docker Compose default.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_PORT` | `8080` | Port Docker Compose opens on your machine |
| `SUBMIT_LIMIT_PER_MINUTE` | `30` | Submissions allowed per client address per minute |
| `READ_LIMIT_PER_MINUTE` | `600` | Other API requests allowed per client address per minute |
| `MAX_STORAGE_MB` | `512` | Database size beyond which new reports are refused |
| `MIN_FREE_MB` | `64` | Free disk space needed to accept a new report |
| `PORT`, `HOST` | `8080`, `127.0.0.1` | Server bind address outside Docker |
| `DATA_DIR` | `data` | Folder for the SQLite file |
| `STATIC_DIR` | `dist` | Exported web app to serve |
| `DEV_CORS_ORIGIN` | unset | Allow the Expo dev server to call the API |
| `EXPO_PUBLIC_API_URL` | empty | API address built into the app. Public: never a secret |

## Known limitations

- Speech recognition makes errors (see above). There is no separate speech-language choice.
- No sign-in. A random ID in the browser separates one browser's complaints from another's. Clearing
  site data loses access to them. This is not a citizen identity system.
- Complaints go nowhere beyond the local database; status stays *Recorded (demo)*.
- Keyword suggestions match only listed words, so unfamiliar or misheard words get *Other*. Negation
  handling is narrow: a sentence saying something works can still be suggested as that problem, and a
  report with several problems gets one category. Please check the details screen.
- Not an offline app: submitting, My complaints and reloading need the app server.
- Files are served without compression, so the first load is slow on a weak connection.
- Landmark extraction is a simple pattern match. No map and no reverse geocoding.
- Hindi and Bengali text has not been reviewed by native speakers.
- The app icon and splash screen are still the Expo template artwork.
- A photo is dropped if the page is refreshed before submitting; the audio recording is never saved.
- Single server instance; no load testing or independent security review.

## How it was built

The code, tests and documents were written with an AI coding assistant (Claude Code) working under
the author's direction. The project started from the Expo starter template, whose configuration files
were adapted.

## Privacy and security

See [docs/SECURITY.md](docs/SECURITY.md).

## Licence

MIT: see [LICENSE](LICENSE). Libraries and fonts keep their own licences:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
