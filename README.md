# BoloNagrik · बोलो नागरिक

**Your Voice. Your City. · आपकी आवाज़, आपका शहर**

[![License: MIT](https://img.shields.io/badge/license-MIT-111111)](LICENSE)
![Node 24](https://img.shields.io/badge/Node-24-111111)
![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-111111)
![TypeScript](https://img.shields.io/badge/TypeScript-6-111111)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-111111)

BoloNagrik is a voice-first app for reporting public infrastructure problems in India. A person
speaks or types what is wrong in English, Hindi or Bengali, checks the words and the place, and saves
the report. It runs as a web app with one Docker command and no API key, and is also available as an
Android preview.

**Pitch deck (12 slides, PDF):** [view on GitHub](docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf) · [download](https://raw.githubusercontent.com/RISHI9922/bolonagrik/main/docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf) ·
[photo credits](docs/pitch-deck/PHOTO_CREDITS.md)

## Try BoloNagrik on Android

[![Download Android APK](https://img.shields.io/badge/Download-Android_APK-111111?style=for-the-badge&logo=android&logoColor=white)](https://github.com/RISHI9922/bolonagrik/releases/download/android-v1.2.2/BoloNagrik.apk)
[![View pitch deck](https://img.shields.io/badge/View-Pitch_Deck-e0a22f?style=for-the-badge)](docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf)

| | |
| --- | --- |
| Version | 1.2.2 (code 6), **preview** |
| Size | 99,677,418 bytes (about 99.7 MB) |
| Android | 7.0 (API 24) or newer |
| Tested | Automated tests and an Android 16 emulator with a scripted speech service. **Not verified on a physical phone** |
| Links | [Direct download](https://github.com/RISHI9922/bolonagrik/releases/download/android-v1.2.2/BoloNagrik.apk) · [Release notes](https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2) · [Source](https://github.com/RISHI9922/bolonagrik/tree/android-v1.2.2) |

**Install:** open the download link on the phone, open the file, and allow installation when Android
asks (switch that off again afterwards). To upgrade, choose **Update**; do not uninstall first, which
deletes saved reports.

**Verify the file** (optional), on a computer:

```bash
shasum -a 256 BoloNagrik.apk
```

The result must be `2f3dd98955af7310c324a59e530dbe7908e4256f617079d71481d70a9435853b`.

Reports stay on the phone; the app has no internet permission and sends nothing to any government
office. Speaking uses the phone's speech recognition service, which may send audio to its provider.

**Known problems in this preview:** a place saved in English letters can be offered for Hindi or
Bengali speech (choose *Keep my words*); if the speech service never answers, the message wrongly
blames its microphone permission; and finding your location needs Google Play services. More in the
[release notes](https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2).

> **Demonstration prototype.** Reports are stored by the app (in its own database, or on your phone).
> They are not sent to any government office, and there is no municipal partnership or endorsement.
> There is **no sign-in**, so please enter only made-up details.

[Android download](#try-bolonagrik-on-android) · [Run on the web](#run-bolonagrik-on-the-web) · [Screenshots](#screenshots) ·
[Architecture](#system-architecture) · [Pitch deck (PDF)](docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf) ·
[Security](docs/SECURITY.md) · [Testing](docs/TESTING.md)

## Run BoloNagrik on the web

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

The Android preview is a separate application, built from the [`android-1.2.2` source](https://github.com/RISHI9922/bolonagrik/tree/android-v1.2.2). It
shares the report steps, validation and keyword rules with the web app and replaces the platform parts.

| Concern | Docker web app | Android preview 1.2.2 |
| --- | --- | --- |
| Speech | Browser Web Speech API; playback of the recording | Phone's speech recognition service; audio is not saved |
| Storage | Node server and SQLite in Docker | SQLite and photo files in private app storage; no server, no sync |
| Location and photos | Device location; one photo | GPS or typed; up to three photos from camera or gallery |
| Extras | | Place suggestions you confirm; optional civic-words test setting, off by default |

> The Android code still present on the `main` branch is the older 1.1.0 version, which writes
> recognised words to the system log. Build Android from the release source instead.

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

### Android preview 1.2.2

```mermaid
flowchart TB
  subgraph phone["Android phone"]
    mic(["Microphone, after a tap"])
    session["Speech session in the app"]
    service["Phone's speech recognition service"]
    typed["Typing or labelled sample"]
    draft["Draft: original words and edited copy"]
    help["Keyword rules and place suggestions"]
    extras["GPS, camera and gallery (optional)"]
    review["Review and consent"]
    db[("SQLite and photo files in private app storage")]
  end
  provider["Speech provider's servers<br/>if the phone's service uses them"]

  mic --> session
  session <-->|audio and text| service
  service -.-> provider
  session --> draft
  typed --> draft
  draft --> help --> review
  extras --> review
  review --> db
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

### Web app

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

### Android preview 1.2.2

29 November 2026. Results are separate from the web app's.

| Check | Result |
| --- | --- |
| Unit tests and browser tests of the Android source | 313 of 313; 32 of 32 |
| Package | Signature (same key as 1.2.1), version, size, permissions, not debuggable, backup off |
| Compiled code | No transcript message reaches the system log |
| Audio and photo files (emulator) | Temporary audio files stayed empty; no photo copies in the cache; saved photos carry no Exif block |
| Emulator, scripted speech service | Upgrade from 1.2.1 kept reports, photo and draft; no spoken marker in the log; screen walk in three languages |
| Public download | Signed-out download matches the released checksum |
| Physical phone, speech accuracy, GPS position | **Not verified** |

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

1. Physical-phone verification of the Android preview and fixes for its known problems.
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
