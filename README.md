<p align="center">
  <img src="docs/images/logo.svg" width="104" height="104" alt="BoloNagrik logo">
</p>

<h1 align="center">BoloNagrik</h1>

<p align="center">
  <strong lang="hi">बोलो नागरिक</strong>
</p>

<p align="center">
  <strong>Your Voice. Your City.</strong>
</p>

<p align="center">
  A multilingual, voice-first civic reporting platform for India.<br>
  Speak or type a local problem, check every word, and save the report.
</p>

<p align="center">
  <a href="https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2"><img src="https://img.shields.io/badge/Android-1.2.2_preview-111111" alt="Android 1.2.2 preview"></a>
  <img src="https://img.shields.io/badge/Android-7.0%2B-111111" alt="Android 7.0 or newer">
  <img src="https://img.shields.io/badge/Docker-Compose-111111" alt="Docker Compose">
  <img src="https://img.shields.io/badge/Expo_SDK-58-111111" alt="Expo SDK 58">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111111" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/images/android/home.png" width="156" alt="Home screen: report by voice, in English, Hindi or Bengali">
  <img src="docs/images/android/voice.png" width="156" alt="Voice reporting: words appear while recording">
  <img src="docs/images/android/transcript.png" width="156" alt="Transcript review: the original words are kept">
  <img src="docs/images/android/details.png" width="156" alt="Complaint details: suggested category and severity">
  <img src="docs/images/android/saved.png" width="156" alt="Saved ticket on the phone">
</p>

<p align="center">
  <sub>Android 1.2.2 on an emulator: home, voice, transcript, details and saved ticket. The spoken words in these captures come from a scripted test service.</sub>
</p>

<p align="center">
  <a href="https://github.com/RISHI9922/bolonagrik/releases/download/android-v1.2.2/BoloNagrik.apk">
    <img src="https://img.shields.io/badge/Download-Android_APK-181717?style=for-the-badge&amp;logo=android&amp;logoColor=white" alt="Download Android APK">
  </a>
</p>

<p align="center">
  <strong>Version 1.2.2</strong> · about 99.7 MB · Android 7.0 or newer<br>
  Developer-tested on a physical Android device, with additional automated emulator regression testing.<br>
  Released as a public preview.
</p>

<p align="center">
  <strong>English</strong> · <strong lang="hi">हिन्दी</strong> · <strong lang="bn">বাংলা</strong>
</p>

<p align="center">
  <a href="docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf"><img src="https://img.shields.io/badge/View-Pitch_Deck-e0a22f?style=for-the-badge" alt="View pitch deck"></a>
</p>

<p align="center">
  <a href="#download-and-installation">Install on Android</a> ·
  <a href="https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2">Release notes</a> ·
  <a href="https://github.com/RISHI9922/bolonagrik/tree/android-v1.2.2">Android source</a> ·
  <a href="#run-the-web-application">Run the web app</a>
</p>

## About BoloNagrik

Potholes, uncollected garbage, dead streetlights, leaks and blocked drains are noticed first by the
people who live beside them. Our starting hypothesis, not yet tested with users, is that typed forms
put some of those people off. BoloNagrik makes speaking the first choice and keeps the person in
control: nothing is rewritten or saved without their confirmation.

It is available as a **web app** that runs with one Docker command, and as an **Android preview** that
keeps reports on the phone. It is a demonstration prototype: **reports are not delivered to any
government office**.

## Key features

| Feature | What it does |
| --- | --- |
| Voice or typing | The microphone opens only after a tap; typing is always available |
| Original words kept | The recognised text stays unchanged; you edit a separate copy |
| Explained suggestions | Keyword rules suggest category, severity and landmark, and show why; change anything |
| Location | Device position, or a typed address and landmark |
| Photo evidence | One photo on the web; up to three from camera or gallery on Android |
| Consent and history | Review before saving; a reference and a list of your reports |
| Place suggestions (Android) | "Did you mean …?" for places you confirmed before; nothing changes without a tap |

Covered problems: roads, garbage, streetlights, water supply, drainage and other public property.

## How it works

```mermaid
flowchart LR
  speak["1. Speak<br/>or type"] --> review["2. Review<br/>correct the words"]
  review --> confirm["3. Confirm<br/>details, place, photo, consent"]
  confirm --> save["4. Save<br/>reference and history"]
```

1. **Speak.** Choose a language and tap the microphone.
2. **Review.** Compare your editable copy with the original transcript.
3. **Confirm.** Check the suggestions and the place, add a photo if you wish, and consent.
4. **Save.** The web app stores the report in its database (`BN-` reference); Android stores it on the
   phone (`LOCAL-` reference).

## Multilingual experience

<p align="center">
  <img src="docs/images/android/transcript.png" width="220" alt="English transcript review">
  <img src="docs/images/android/language-hindi.png" width="220" alt="Hindi transcript review">
  <img src="docs/images/android/language-bengali.png" width="220" alt="Bengali transcript review">
</p>

<p align="center"><sub>English, Hindi and Bengali on Android 1.2.2 (emulator, scripted text).</sub></p>

- The interface and speech recognition follow the language you choose (`en-IN`, `hi-IN`, `bn-IN`);
  nothing is auto-detected.
- Switching language keeps your report. Every recognised word can be corrected.
- Suggestions work in all three languages, including some romanised Hindi and Bengali words.
- Other scheduled Indian languages are listed in the app but cannot yet be selected.

Recognition makes mistakes and its accuracy has not been formally measured. In one small web test (one
speaker, six recordings, 27 November 2026) Chrome made errors in English and Bengali, for example
writing "pothole" as "portal".

## Download and installation

**[Download BoloNagrik.apk](https://github.com/RISHI9922/bolonagrik/releases/download/android-v1.2.2/BoloNagrik.apk)**
· [Release page](https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2)

1. Open the download link on your Android phone, then open the file.
2. When Android asks, allow that app to install apps. Switch the permission off afterwards. Android may
   warn about apps from outside the Play Store.
3. **Upgrading:** choose **Update**. Do not uninstall the existing app first, which deletes saved
   reports and photos.

With a computer and USB debugging: `adb install -r BoloNagrik.apk`.

**Verify the download** (optional). On macOS or Linux:

```bash
shasum -a 256 BoloNagrik.apk
```

The result must be `2f3dd98955af7310c324a59e530dbe7908e4256f617079d71481d70a9435853b`. On Windows use
`certutil -hashfile BoloNagrik.apk SHA256`.

| | |
| --- | --- |
| Package | `com.bolonagrik.app`, version 1.2.2, version code 6, 99,677,418 bytes |
| Permissions | Microphone, camera, location (asked when used). No internet or storage permission |
| Source | [`android-v1.2.2`](https://github.com/RISHI9922/bolonagrik/tree/android-v1.2.2), with build instructions |

The Android code on the `main` branch is an older version (1.1.0) that writes recognised words to the
system log. Build Android only from the release source.

## Run the web application

You need [Docker](https://docs.docker.com/get-docker/) with Compose v2 and Git. Speaking a report also
needs Google Chrome, a microphone and internet access. No API key, account or environment file is
required; the first build downloads the Node image and packages.

```bash
git clone https://github.com/RISHI9922/bolonagrik.git
cd bolonagrik
docker compose up --build
```

Open **http://localhost:8080** in Google Chrome. Stop with `Ctrl+C` or `docker compose down`.

- If port 8080 is busy: `APP_PORT=9090 docker compose up --build`.
- Tickets persist in the `bolonagrik-voice_complaints` Docker volume. Adding `-v` to `down` would
  permanently delete them.
- Use `localhost`, not your computer's network address: browsers allow the microphone and location only
  on `localhost` or HTTPS. The port is published on your machine only.

<details>
<summary><strong>Environment variables</strong></summary>

No variable is required. Placeholders are in [.env.example](.env.example); copy it to `.env` to change
a Docker Compose default.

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

</details>

<details>
<summary><strong>Local development</strong></summary>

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

Checks (`test:e2e:docker` runs the browser tests, including recording, in a Linux Chromium container):

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npm run test:e2e:docker
```

</details>

## System architecture

### Web app

```mermaid
flowchart TB
  subgraph browser["Browser web app"]
    mic(["Microphone, after a tap"])
    rec["Recording and level meter<br/>audio stays in memory"]
    speech["Web Speech API"]
    typed["Typing or labelled sample"]
    draft["Draft<br/>original and edited copy"]
    rules["Shared keyword rules"]
    extras["Location and photo<br/>or typed address"]
    review["Review and consent"]
    ticket["Ticket and history"]
  end
  vendor["Browser vendor's speech service<br/>Google, for Chrome"]
  subgraph container["Docker, Node 24"]
    api["HTTP API<br/>validation and limits"]
    media["Photo metadata removal"]
    repo["Repository<br/>duplicate protection"]
    db[("SQLite on a Docker volume")]
  end

  mic --> rec
  mic --> speech
  speech <-->|audio and text| vendor
  speech --> draft
  typed --> draft
  draft --> rules --> review
  extras --> review
  review -->|"POST report with browser ID"| api
  api --> media --> repo
  api -->|no photo| repo
  repo <--> db
  api -->|"read back and list"| ticket
```

### Android 1.2.2

```mermaid
flowchart TB
  subgraph phone["Android phone"]
    mic(["Microphone, after a tap"])
    session["Speech session in the app"]
    service["Phone's speech recognition service"]
    typed["Typing or labelled sample"]
    draft["Draft<br/>original and edited copy"]
    help["Keyword rules<br/>and place suggestions"]
    extras["GPS, camera, gallery<br/>or typed address"]
    review["Review and consent"]
    db[("SQLite and photo files<br/>in private app storage")]
    history["Local reference and history"]
  end
  provider["Speech provider's servers<br/>if the phone's service uses them"]

  mic --> session
  session <-->|audio and text| service
  service -.-> provider
  session --> draft
  typed --> draft
  draft --> help --> review
  extras --> review
  review --> db --> history
```

File-level detail, API and data model: [system architecture](docs/SYSTEM_ARCHITECTURE.md).

## Technology stack

| Area | Choice |
| --- | --- |
| Apps | Expo SDK 58, Expo Router, React 19, React Native 0.88, React Native Web, TypeScript |
| Web server | Node 24 built-in HTTP server and SQLite (`node:sqlite`); no runtime npm packages |
| Android | `expo-speech-recognition`, `expo-sqlite`, `expo-location`, `expo-image-picker` |
| Understanding | Our keyword rules in [`shared/`](shared/); no AI model in the app |
| Packaging | Docker Compose on `node:24-alpine`; Android package built with Expo's build service |
| Tests | `node:test` and `playwright-core` |

## Engineering and verification

Results as of 29 November 2026. Software tests show how the apps behave, not how well speech is
recognised.

| Web app | Result |
| --- | --- |
| Unit and API tests | 216 of 216 |
| Browser tests (Linux Chromium, synthetic microphone, scripted speech) | 32 of 32 |
| Fresh public clone, Docker build without cache, no keys | Healthy; a report survives a restart |

| Android 1.2.2 | Result |
| --- | --- |
| Unit tests, and browser tests of shared screens | 313 of 313; 32 of 32 |
| Package | Signed with the same key as 1.2.1; not debuggable; app code matches the published source |
| Emulator regression | Upgrade kept reports, photo and draft; three-language screen walk; permission denial and typed fallback |
| Simulated speech on the emulator | Late and unfinished words kept; no spoken words in the system log; temporary audio files empty |
| Physical device | Developer smoke test of the public APK, reported to run reasonably well |

**Not formally verified:** speech recognition accuracy, compatibility across phones and Android
versions, GPS positioning, screen readers, load, and independent security review. The physical-device
test was not a per-feature or accuracy benchmark. Records: [testing](docs/TESTING.md).

## Voice dependencies and resilience

| Dependency | Used for | If it fails, changes or starts charging |
| --- | --- | --- |
| Browser speech service (Google in Chrome) | Web speech to text | Typing remains; saved reports are unaffected |
| Phone speech recognition service | Android speech to text | Typing remains; saved reports stay on the phone |
| Google Play services | Android location | The address and landmark are typed |
| Expo, React Native, Node, Docker | Building and running the apps | Open-source packages are pinned; no paid service is required |

A replacement recogniser or public hosting would need a budget, a privacy review and testing. The apps
never fill in words that were not recognised. A microphone or location refusal leads to a message and a
typed alternative. On the web, a failed submission keeps the draft and a retry cannot create a
duplicate.

## Privacy and security

- Speech audio may be sent to the browser's or phone's speech provider. Neither app stores or uploads a
  recording of its own.
- **Web:** no sign-in. History is tied to a random ID kept in the browser, so anyone with that browser
  or ID can read those reports; this is not authorisation or full data isolation. There is no HTTPS.
  The container runs as a non-root, read-only service published on your machine only.
- **Android:** no internet permission and backup off. Reports and photos stay in private app storage,
  without encryption by the app; uninstalling deletes them.
- Server-side validation, prepared SQL statements, photo metadata removal and request limits.

Use made-up details. Full notes: [security and privacy](docs/SECURITY.md).

## Known limitations

**Both apps**

- Reports go nowhere beyond the app's own storage; no government office receives them.
- Speech recognition makes mistakes. Keyword suggestions match only listed words, give one category per
  report, and can misread a sentence saying something works.
- Hindi and Bengali wording has not been reviewed by native speakers.
- No independent security review.

**Android 1.2.2**

- A place saved in English letters can be suggested for Hindi or Bengali speech, or the reverse, and
  may join a Bengali ending to it. Choose **Keep my words** or **Undo**.
- If the speech service never answers, the message wrongly says it is not allowed to listen.
- Words spoken while recognition restarts can be lost; final words can take up to 6 seconds after Stop.
- Location needs Google Play services.
- Place suggestions use the 10 newest saved reports. Light theme only. The speech library leaves empty
  temporary files in the app's cache.

**Web app**

- Not an offline app, and files are served uncompressed, so the first load is slow on weak connections.
- A photo is lost if the page is refreshed before submitting. Landmark detection is a simple pattern.
- The web icon and splash are template artwork. Single server instance.

## Documentation

| Document | Contents |
| --- | --- |
| [Pitch deck (PDF)](docs/pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf) | Problem, product, market, architecture, evidence and plan · [photo credits](docs/pitch-deck/PHOTO_CREDITS.md) |
| [System architecture](docs/SYSTEM_ARCHITECTURE.md) | Components, API, data model and proposed production direction |
| [Testing](docs/TESTING.md) | What was run, results and what was not tested |
| [Security and privacy](docs/SECURITY.md) | Data flows, controls and open risks |
| [Demo script](docs/DEMO_SCRIPT.md) | How to demonstrate the web app |
| [Web app screens](docs/screenshots/overview.png) | Home, recording, review and ticket in the web app (scripted speech) |
| [Android release notes](https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2) | Download, changes, permissions and limitations |

Next steps, not built: formal speech accuracy measurement with consenting speakers, native-speaker
review, a small neighbourhood pilot, sign-in and HTTPS, and integration with an authority only by
agreement.

## Acknowledgements

- Started from the Expo starter template, whose configuration files were adapted.
- Built for the Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2 (civic services). The apps
  contain no Wispr Flow SDK or API.
- Development was AI-assisted: the code, tests and documents were written with an AI coding assistant
  (Claude Code) under the author's direction.
- Voices in the demonstration video are synthetic, made with the Kokoro text-to-speech model.

## Licence

MIT: see [LICENSE](LICENSE). Libraries and fonts keep their own licences:
[third-party notices](THIRD_PARTY_NOTICES.md). Photographs in the pitch deck keep their licences:
[photo credits](docs/pitch-deck/PHOTO_CREDITS.md).
