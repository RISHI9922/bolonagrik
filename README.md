# BoloNagrik · बोलो नागरिक

**Your Voice. Your City. · आपकी आवाज़, आपका शहर**

[![License: MIT](https://img.shields.io/badge/license-MIT-111111)](LICENSE)
![Node 24](https://img.shields.io/badge/Node-24-111111)
![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-111111)
![TypeScript](https://img.shields.io/badge/TypeScript-6-111111)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-111111)

BoloNagrik is a voice-first web app for reporting public infrastructure problems in India. A person
speaks or types what is wrong in English, Hindi or Bengali, checks the words and the place, and gets
a saved ticket. It starts with one Docker command and needs no API key.

> **Demonstration prototype.** Reports stay in this application's own database. They are not sent to
> any government office, and there is no municipal partnership or endorsement. There is **no
> sign-in**, so please enter only made-up details.

[Quick start](#docker-quick-start) · [Screenshots](#screenshots) · [Android](#android-app) ·
[Architecture](#system-architecture) · [Pitch deck (PDF)](docs/BoloNagrik_Pitch_Deck.pdf) ·
[Security](docs/SECURITY.md) · [Testing](docs/TESTING.md)

## Why

Reporting a pothole or an uncollected garbage pile often means finding the right app and filling in a
long form, usually by typing. We think this is hard for people who find typing difficult or prefer to
speak their own language. This is our starting hypothesis; we have not yet done user research.

BoloNagrik makes speaking the first choice, keeps the steps few and keeps the person in control:
nothing is rewritten or submitted without their confirmation.

## Screenshots

![Home, recording, review and ticket screens](docs/screenshots/overview.png)

| Record | Check your words | Check the details | Ticket |
| --- | --- | --- | --- |
| ![Recording in Hindi](docs/screenshots/recording.png) | ![Transcript with the original kept](docs/screenshots/transcript.png) | ![Suggested category and severity](docs/screenshots/details.png) | ![Saved ticket](docs/screenshots/ticket.png) |

*Web app, captured by automated tests with a synthetic microphone and scripted speech results.*

## Core capabilities

| Capability | How it works |
| --- | --- |
| Report by voice | The microphone opens only after a tap; an ink orb follows the measured sound level; 90-second limit |
| Keep the original | Recognised words are stored unchanged; the person edits a copy |
| Explained suggestions | Keyword rules suggest category, severity, landmark and department, show the matched words, and can be changed |
| Location | Device GPS with its reported accuracy, and/or a typed address and landmark |
| Photo evidence | Optional; metadata is removed before storage |
| Consent | Everything is shown once more and must be confirmed before saving |
| Reliable submission | A ticket appears only after the report is stored and read back; retrying never creates a second one |
| Complaint history | List and detail view for reports made from the same browser |
| Three languages | English, हिन्दी and বাংলা interface; switching language keeps the report |
| Try without a microphone | Typing, or a prepared sample sentence that is labelled as a sample on screen and on the ticket |

The scope is roads, garbage, streetlights, water supply, drainage and other public property.

## Multilingual speech intelligence

Speech becomes text with the platform's own recogniser. BoloNagrik handles the session around it and
reads the confirmed text with rules.

| Layer | Web app | What BoloNagrik adds |
| --- | --- | --- |
| Recognition | Browser Web Speech API (`en-IN`, `hi-IN`, `bn-IN`) | Restarts after pauses with a loop guard and keeps unfinished words |
| Language choice | The person picks the language; nothing is auto-detected | Language switch on every reporting step |
| Understanding | Whole-word keyword rules in English, Hindi and Bengali, including some romanised Hindi and Bengali words | Narrow negation rules, severity hints and a landmark copied word for word |
| Fallback | Typing | Never fills in or replaces words that were not recognised |

The app contains **no AI model** of its own: understanding is done by
[keyword rules](shared/understanding.ts).

**Recognition accuracy is not production-ready.** In our own small test (one speaker, a quiet room,
six recordings, 27 November 2026) Chrome made errors in English and Bengali; for example "pothole"
was written as "portal". The sample is far too small to give an accuracy figure. Always check the
text, correct it, or type instead.

| Environment | Speech-to-text | What has been checked |
| --- | --- | --- |
| Google Chrome on a Mac | Works, with errors (above) | A few real recordings by one person |
| Chromium in a Linux container | Scripted stand-in | Automated tests with a synthetic microphone |
| Chrome on Android, Edge, Safari | Not checked | Nothing |
| Firefox | Not available; typing | Nothing |
| Android app | Phone's speech service | **Not verified on a phone** |

The other scheduled Indian languages are listed in the app as planned and cannot be selected
([registry](shared/languages.ts)).

## Android app

**No APK download is published yet.** The mandatory, working release of this project is the Docker
web app.

The Android code in this repository (version 1.1.0) shares the screens and rules with the web app
but replaces the platform parts. It **has not been verified on a physical device**.

| Concern | Docker web app | Android code in this repository |
| --- | --- | --- |
| Shared | Screens, report steps, validation, keyword rules, languages | Same |
| Speech | Browser Web Speech API; playback of the recording | Phone's speech recognition service through `expo-speech-recognition`; no audio saved |
| Storage | Node server and SQLite in Docker | SQLite on the phone; no server and no sync |
| Reference | `BN-YYYYMMDD-XXXXXX` | `LOCAL-YYYYMMDD-XXXXXX` |
| GPS and photo | Available | Not available |
| Unfinished report | Browser session storage | Kept on the phone across restarts |

> **Privacy warning for Android builds from this source.** The speech library used (version 58.0.1)
> writes recognised words to the Android system log. Use such builds only for development, with
> made-up reports.

To build it you need the Android SDK (platform 37, build tools 37.0.0, NDK 27.1.12297006) and Java
17, or Expo's cloud build with the `preview` profile in [eas.json](eas.json). Expo Go cannot run the
speech module. This builds a debug-signed release variant on a connected phone:

```bash
npx expo run:android --variant release --device
```

## Docker quick start

| You need | For |
| --- | --- |
| [Docker](https://docs.docker.com/get-docker/) with Compose v2, and Git | Running the app |
| Google Chrome, a microphone and internet access | Speaking a report |
| Internet access on the first build | Downloading the Node image and packages |

No API key, account or environment file is needed.

```bash
git clone https://github.com/RISHI9922/bolonagrik.git
```

```bash
cd bolonagrik && docker compose up --build
```

Open **http://localhost:8080** in Google Chrome. Stop with `Ctrl+C` or `docker compose down`.

- If port 8080 is busy: `APP_PORT=9090 docker compose up --build`.
- Tickets persist in the `bolonagrik-voice_complaints` Docker volume. Adding `-v` to `down` would
  permanently delete them.
- Use `localhost`, not your computer's network address: browsers allow the microphone and GPS only on
  `localhost` or HTTPS. The port is published on your machine only.

### Local development

Needs Node 24 or newer.

```bash
npm ci
```

```bash
npm run build:web && npm run server
```

For hot reload, run the API and Expo in two terminals:

```bash
DEV_CORS_ORIGIN=http://localhost:8081 npm run server
```

```bash
EXPO_PUBLIC_API_URL=http://localhost:8080 npm run web
```

Checks:

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npm run test:e2e:docker
```

`npm run test:e2e` runs the browser journey in your installed Chrome (build the web app first);
`test:e2e:docker` also covers recording, in a Linux Chromium container.

## System architecture

### Web app (the submitted release)

```mermaid
flowchart TB
  subgraph browser["Browser web app"]
    mic(["Microphone, after a tap"])
    rec["MediaRecorder and level meter<br/>audio stays in memory"]
    speech["Web Speech API"]
    typed["Typing or labelled sample"]
    draft["Draft in session storage<br/>original text and edited copy"]
    rules["Keyword rules from shared/<br/>category, severity, landmark"]
    extras["Optional GPS and photo<br/>typed address and landmark"]
    review["Review and consent"]
    ticket["Ticket and My complaints"]
  end
  vendor["Browser vendor's speech service<br/>Google, for Chrome"]
  subgraph container["Docker, Node 24"]
    api["HTTP API<br/>validation and request limits"]
    media["Photo check and metadata removal"]
    repo["Repository<br/>ticket ID, duplicate protection"]
    db[("SQLite file on a Docker volume")]
  end

  mic --> rec
  mic --> speech
  speech <-->|audio and text| vendor
  speech --> draft
  typed --> draft
  draft --> rules
  rules --> review
  extras --> review
  review -->|"POST /api/complaints with browser ID"| api
  api --> media
  media --> repo
  api -->|no photo| repo
  repo <--> db
  api -->|"GET: read back, list"| ticket
```

The same container serves the exported web app. `shared/` is imported by both the browser code and the
server, so both validate with the same rules.

| If this fails | What happens |
| --- | --- |
| Speech recognition is missing or fails | A message; typing works |
| Microphone is blocked | A message; typing works |
| Location is denied or unavailable | The address and landmark are typed |
| The server cannot be reached | The draft is kept; retrying cannot create a duplicate |
| Storage limit is reached | New reports are refused; saved reports stay readable |

### Android code in this repository (not verified on a device)

```mermaid
flowchart TB
  subgraph phone["Android phone"]
    mic(["Microphone, after a tap"])
    service["Phone's speech recognition service"]
    session["App: speech session<br/>expo-speech-recognition"]
    typed["Typing or labelled sample"]
    draft["Draft and language<br/>SQLite key-value store"]
    rules["Keyword rules from shared/"]
    review["Review and consent<br/>typed address and landmark"]
    local["Local repository<br/>same validation, duplicate protection"]
    db[("SQLite in private app storage")]
    ticket["LOCAL reference and saved list"]
  end
  provider["Speech provider's servers<br/>if the phone's service uses them"]

  mic --> service
  session <-->|start and text| service
  service -.-> provider
  session --> draft
  typed --> draft
  draft --> rules
  rules --> review
  review --> local
  local <--> db
  local --> ticket
```

Details, API and data model: [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md).

## Technology stack

| Area | Choice |
| --- | --- |
| App | Expo SDK 58, Expo Router, React 19, React Native 0.88, React Native Web, TypeScript |
| Server | Node 24 with its built-in HTTP server and SQLite (`node:sqlite`); no runtime npm packages |
| Packaging | Multi-stage Docker build on `node:24-alpine`, Docker Compose |
| Tests | `node:test`; `playwright-core` driving Chrome or Chromium |
| Fonts | Inter, Manrope, Noto Sans Devanagari, Noto Sans Bengali, bundled with the app |

```
shared/   types, validation, keyword rules, demo samples (app and server)
server/   HTTP API, SQLite repository, static files, tests
src/      app/ (screens), components/, state/, voice/, platform/, api/, local/, i18n/, theme/
e2e/      browser tests
docs/     architecture, security, testing, demo script, pitch deck
```

### Dependencies, cost and contingency

| Part | Used for | If it fails, changes or starts charging |
| --- | --- | --- |
| Browser's Web Speech API (in Chrome, Google's service) | Speech to text | Typing remains and saved reports are unaffected. Another recogniser would need a code change, a privacy review and testing |
| Browser microphone and `MediaRecorder` | Recording and playback | Typing remains |
| Browser location | Optional GPS position | The address and landmark are typed |
| Expo, React Native Web, React | The web app | Open-source packages pinned in `package-lock.json`, built into the image |
| Node 24 with built-in SQLite | Server and storage | Open source; also runs without Docker |
| Docker and the `node:24-alpine` image | Build and run | Needed again only to rebuild |

The default demo uses no paid API, key or hosted service. Public hosting is not set up and may cost
money.

## Security and privacy

- Speech recognition is handled by the browser or phone, which may send audio to its provider.
- The app does not upload or store voice recordings. Browser playback audio lives in memory only.
- The server stores only a SHA-256 hash of the random browser ID. Logs hold no transcripts, places,
  photos or IDs.
- Server-side validation, prepared SQL statements, request and storage limits, security headers and a
  content security policy.
- The container runs as a non-root user with a read-only filesystem and no Linux capabilities, and
  listens on your machine only.
- No analytics, advertising or third-party scripts. The repository contains no secrets.

**Not protected:** there is no authentication or authorisation, so complaint history is tied to a
browser identifier and this is not complete data isolation. There is no HTTPS, encryption at rest,
retention or deletion process, moderation or independent security review. Do not use it to collect
real citizens' data. Full notes: [docs/SECURITY.md](docs/SECURITY.md).

## Verified engineering results

29 November 2026, on a fresh clone of this public repository at commit `5705bf8`. Application code is
unchanged since `f73c7b6`; later commits change documentation only.

| Check | Result |
| --- | --- |
| `docker compose build --no-cache` with no environment file, then start | Healthy; runs as a non-root user |
| Submit, repeat submit, read back, restart the container | Saved once, text intact after restart; another browser ID gets 404; refused without consent |
| `npm test` | 216 of 216 |
| `npm run test:e2e:docker` (Linux Chromium, synthetic microphone, scripted speech) | 32 of 32 |
| Type check and lint | Pass |

The tests ran with packages copied from the author's working folder; the Docker build installed its
own. **Not verified:** recognition accuracy for people, real GPS, browsers other than desktop Chrome,
Android devices, screen readers, load, and independent security review. Records:
[docs/TESTING.md](docs/TESTING.md).

## Environment configuration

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

- Speech recognition makes errors. The speech language follows the interface language.
- No sign-in. Anyone using the same browser, or holding its ID, can read those reports. Clearing site
  data loses access to them.
- Reports go nowhere beyond the local database; status stays *Recorded (demo)*.
- Keyword suggestions match only listed words, so unfamiliar or misheard words get *Other*. Negation
  handling is narrow: a sentence saying something works can still be suggested as that problem, and a
  report with several problems gets one category. Please check the details screen.
- Not an offline app: submitting, My complaints and reloading need the app server.
- Files are served without compression, so the first load is slow on a weak connection.
- Landmark extraction is a simple pattern match. No map and no reverse geocoding.
- Hindi and Bengali text has not been reviewed by native speakers.
- The app icon and splash screen are still the Expo template artwork.
- A photo is dropped if the page is refreshed before submitting; the voice recording is never saved.
- Single server instance.

## Roadmap

Planned, **not built or not yet released**:

1. A verified Android APK release, including the speech-log privacy fix.
2. Speech accuracy measured with consenting speakers in each language.
3. Native-speaker review of Hindi and Bengali text, and screen-reader testing.
4. A small neighbourhood pilot.
5. Sign-in, HTTPS hosting, managed storage, backups and monitoring.
6. Evaluation of other Indian-language recognition options; none is integrated or tested here.
7. Routing to a real authority through an agreed integration.

More detail: [production direction](docs/SYSTEM_ARCHITECTURE.md#production-direction-not-built).

## Licence and acknowledgements

MIT: see [LICENSE](LICENSE). Libraries and fonts keep their own licences:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Started from the Expo starter template, whose configuration files were adapted.
- Built for the Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2 (civic services).
- Development was AI-assisted: the code, tests and documents were written with an AI coding assistant
  (Claude Code) under the author's direction.
- Voices in the demonstration video are synthetic, made with the Kokoro text-to-speech model.
