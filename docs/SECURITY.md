# Security and privacy

BoloNagrik is a hackathon prototype. It has had no independent security review, holds no
certification and must not be used to collect real citizens' data on a public server as it stands.

## Where data goes

| Data | Where it goes |
| --- | --- |
| Voice audio, speech recognition | Handled by the browser. Chrome sends audio to Google's speech service. The app cannot control that vendor's retention. |
| Voice recording (playback) | Browser memory only. Never uploaded or saved; gone after a refresh. |
| Transcript, details, location | Browser `sessionStorage` while drafting; the local SQLite database after submit. |
| Photo | Re-encoded in the browser (removing camera metadata, including GPS), then stored in the database. |
| Reporter ID | A random UUID in `localStorage`. The server stores only its SHA-256 hash. |
| Server logs | Time, method, path, status and duration. Paths can contain a ticket ID. No transcripts, locations, photos or reporter IDs. |

No analytics, advertising, external fonts or third-party scripts are loaded. The content security
policy allows network requests to the app's own origin only. (The browser's speech service is called
by the browser itself, outside that policy.)

## Android app (local-first; not verified on a device)

- Complaints, the language and an unfinished report are stored in the app's private SQLite files,
  not encrypted. Anyone with the unlocked phone can read them in the app. App backup is disabled, so
  uninstalling deletes them.
- The app sends no complaint anywhere and holds no server address.
- The phone's speech service may send audio to its provider; the app does not request on-device
  recognition and saves no audio.
- Generated permissions include internet, microphone, vibration, and external storage and overlay
  entries from the template; review them in the built app before any release.

## Controls in place

- **Input validation** on the server for every field, with length limits, allowed values, coordinate
  ranges, required confirmations and removal of control and text-direction override characters.
- **SQL** only through prepared statements with bound parameters.
- **Output** rendered as text by React. No raw HTML is built from user content.
- **Uploads** limited to JPEG, PNG and WebP, about 1.5 MB, with the file signature checked against
  the declared type, and served with `nosniff`. The signature check does not fully decode the image.
- **Request limits**: bodies up to 2.2 MB, a 30-second request timeout, and per-address submission
  rate limiting.
- **Static files** are confined to the build folder; traversal attempts return 404.
- **Headers**: Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- **Errors** return a generic message; internal details stay in the server log.
- **Container**: non-root user, read-only root filesystem, all Linux capabilities dropped,
  `no-new-privileges`, port published on `127.0.0.1` only.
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
- **Abuse**: the rate limit is basic. There is no storage quota, spam filtering or moderation, so a
  determined client could fill the disk. Photos may show faces or number plates; they are not blurred.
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
