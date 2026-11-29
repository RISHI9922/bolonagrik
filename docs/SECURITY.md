# Security and privacy

BoloNagrik is a hackathon prototype. It has had no independent security review, holds no
certification and must not be used to collect real citizens' data on a public server as it stands.

## Where data goes

| Data | Where it goes |
| --- | --- |
| Voice audio, speech recognition | Handled by the browser, which decides where recognition runs; audio may be sent to its maker's server (for Chrome, Google). The app does not require on-device recognition and cannot control that vendor's retention. |
| Voice recording (playback) | Browser memory only. Never uploaded or saved; gone after a refresh. |
| Transcript, details, location | Browser `sessionStorage` while drafting; the local SQLite database after submit. |
| Photo | Re-encoded in the browser, then cleaned again by the server (metadata, comments and appended data removed) and stored in the database. |
| Reporter ID | A random UUID in `localStorage`. The server stores only its SHA-256 hash. |
| Consent | The three confirmations and the server time are stored with each report. The wording shown is not versioned. |
| Server logs | Time, method, path, status and duration, with ticket numbers replaced. No transcripts, locations, photos or reporter IDs. |

No analytics, advertising, external fonts or third-party scripts are loaded. The content security
policy allows network requests to the app's own origin only. (The browser's speech service is called
by the browser itself, outside that policy.)

## Android preview 1.2.2 (GitHub release; public preview)

Developer-tested on a physical Android device, with additional automated emulator regression testing.
The privacy checks below were made on the package and an emulator, not on the phone.

- Built from the `android-1.2.2` branch. Permissions: microphone, camera, fine and coarse location.
  No internet or storage permission. Backup is off. Not debuggable.
- Reports and photos are stored in the app's private files, not encrypted.
- The phone's speech service may send audio to its provider. The app records no audio file; the speech
  library leaves empty temporary files in the app's cache.
- The library's logging function is emptied at build time. In the released package no transcript
  message reaches the system log (static check, and a scripted-speech check on an emulator). The
  phone's own speech app may still log what it hears.
- Not independently reviewed or certified.

## Android code on the main branch (older version 1.1.0)

- Complaints, the language and an unfinished report are stored in the app's private SQLite files,
  not encrypted. Anyone with the unlocked phone can read them in the app. App backup is disabled, so
  uninstalling deletes them.
- The app sends no complaint anywhere and holds no server address.
- The phone's speech service may send audio to its provider; the app does not request on-device
  recognition and saves no audio.
- **Known defect:** the speech library (`expo-speech-recognition` 58.0.1) writes recognised words,
  partial results and recognition hints to the Android system log. This source does not change that.
  Use builds from it only for development with made-up reports.
- The generated app manifest declares internet, microphone and vibration permissions and removes the
  template's external storage and overlay entries (checked 29 November 2026 by generating the project;
  libraries can add entries at build time, so check the built app before any release).

## Controls in place

- **Input validation** on the server for every field, with length limits, allowed values, coordinate
  ranges, required confirmations and removal of control and text-direction override characters.
- **SQL** only through prepared statements with bound parameters.
- **Output** rendered as text by React. No raw HTML is built from user content.
- **Uploads** limited to JPEG, PNG and WebP, about 1.5 MB. The signature must match the declared
  type, damaged or incomplete files are refused, and metadata is removed. Files are served with
  `nosniff`. Pixels are not decoded, so this is not a full image validator. Direct uploads lose any
  orientation tag.
- **Request limits**: bodies up to 2.2 MB, refused early when larger; 10 seconds for headers and 30
  for a request; at most 1,024 connections; per-address limits of 30 submissions and 600 other
  requests a minute, held in memory.
- **Storage**: new reports are refused beyond 512 MB of database, or when less than 64 MB of disk is
  free. Saved reports stay readable and the health check reports the condition.
- **Static files** are confined to the build folder; traversal attempts return 404.
- **Headers**: Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  `Cross-Origin-Resource-Policy`.
- **Errors** return a generic message; internal details stay in the server log.
- **Container**: non-root user, read-only root filesystem, all Linux capabilities dropped,
  `no-new-privileges`, 512 MB memory and 128 process limits, port published on `127.0.0.1` only.
- **Secrets**: the app uses none. Environment files are ignored by Git.
- **Microphone**: opened only after the citizen taps a microphone button; released on stop, cancel,
  error and leaving the screen. Loading the recording page directly does not open it.

## What is not protected

- **No authentication or authorisation.** Anyone who obtains a browser's reporter ID can read that
  browser's complaints. Anyone with access to the machine or volume can read the database.
- **No HTTPS.** The setup is for `localhost`. Any shared deployment needs TLS in front of it.
- **No encryption at rest**, retention period, deletion screen or data-subject request process. A
  real deployment must meet India's data protection law, including the Digital Personal Data
  Protection Act, 2023; this has not been assessed.
- **Abuse**: the limits are basic and shared by everyone behind one address, including all clients of
  the Docker port. A client can still fill the storage quota, which stops new reports for everyone,
  or hold all connections for short periods. There is no spam filtering or moderation. Photos may
  show faces or number plates; they are not blurred.
- **Any `Host` header is accepted**, which matters if the port were exposed beyond this computer.
- **No audit trail** and no backups.

## Dependency check (27 November 2026)

`npm audit` reports 3 moderate findings from one issue: a denial-of-service weakness in `minimatch`,
reached through Expo's build tooling (`@expo/fingerprint`). The suggested forced fix would downgrade
Expo to SDK 52, so it was not applied. The runtime container installs no npm packages; it contains
only the server source and the built web app. Re-check before any deployment.

## Honesty rules in the product

- Every ticket states that no authority received it.
- Suggestions are labelled as keyword rules, not decisions.
- Sample complaints are labelled as samples on screen and in storage.
- GPS accuracy is the value the device reported.
