# System architecture

This describes what is built. The [production direction](#production-direction-not-built) at the end
is a proposal and none of it exists.

## Starting point and decision

The repository began as an untouched Expo SDK 58 template. Expo Router was kept, and its web export
became the submission build, because a reviewer can run a web app with one Docker command and
browsers provide a microphone, speech recognition and GPS without any API key.

## Components

Data-flow diagrams for the web app and the Android code are in the
[README](../README.md#system-architecture). This view lists the files.

```
┌─ Browser ──────────────────────────────────────────────────────────────────┐
│ src/app/          tabs and report screens (Expo Router, single-page export)│
│ src/state/        draft complaint (sessionStorage), language preference    │
│ src/voice/        MediaRecorder + input level + Web Speech API              │ ──▶ browser vendor's
│ src/platform/     storage, GPS, photo preparation (.web.ts and fallbacks)  │     speech service
│ src/api/          the only code that calls the server                      │
└───────────────┬────────────────────────────────────────────────────────────┘
                │ same origin: JSON over /api, plus static files
┌─ Container ───▼────────────────────────────────────────────────────────────┐
│ server/app.ts          routing, reporter header, request limits, headers   │
│ server/http.ts         body limits, errors, security headers               │
│ server/media.ts        photo checks and metadata removal                   │
│ server/repository.ts   all SQL; ticket IDs; idempotency; storage limits    │
│ server/static.ts       exported app with fallback to index.html            │
│ shared/                types, validation, keyword rules, samples           │
│ /data/bolonagrik.db    SQLite (WAL), on a named Docker volume              │
└────────────────────────────────────────────────────────────────────────────┘
```

`shared/` is imported by both sides. Node runs the TypeScript directly, so the server has no build
step and no runtime npm dependencies.

## Request flow

1. **Speak.** Tapping the microphone opens the recording screen. The session in
   [capture-session.web.ts](../src/voice/capture-session.web.ts) opens the microphone, records with
   `MediaRecorder`, measures input level, and runs the browser's recogniser beside it. Recognition is
   restarted after pauses, with a guard against restart loops. The limit is 90 seconds.
2. **Transcript.** Recognised words become `originalTranscript`. Edits change only `transcript`. If
   nothing was recognised, nothing is filled in.
3. **Understand.** [understandComplaint](../shared/understanding.ts) runs in the browser: weighted
   keyword matching for category, hazard words for severity, and a pattern that copies a landmark
   fragment verbatim. It returns the matched words so the screen can explain each suggestion. See
   [Understanding rules](#understanding-rules).
4. **Locate.** GPS values and accuracy are stored exactly as the device reports them. Text location is
   independent of GPS. Changing the place clears its confirmation.
5. **Submit.** The app posts the draft with a `clientRequestId` created when the draft began.
6. **Store.** The server validates every field again. For a photo it checks the file signature and
   structure and removes metadata. It derives the department from the category, refuses the report if
   storage is full, generates a ticket ID and inserts one row, including the three confirmations.
7. **Confirm.** The success screen reads the ticket back with `GET` before showing it, then clears
   the draft.

## Interface structure

- Routes: a `(tabs)` group (Report, My complaints, Settings) inside a stack that holds the report
  steps, ticket screens, a language modal and a first-launch screen.
- [Screen](../src/components/Screen.tsx) gives every screen the same gutter, app bar, title,
  safe areas, keyboard avoidance and bottom action area. On short windows or with large text the
  bottom actions scroll with the page.
- [tokens.ts](../src/theme/tokens.ts) is the only source of colour and spacing; a test rejects raw
  values elsewhere.
- Hindi and Bengali text uses the bundled Noto faces on Android, chosen by the script of the text,
  with taller lines.
- [languages.ts](../shared/languages.ts) lists English and the 22 scheduled languages. A language is
  selectable only if the app ships its text.
- `speechLocale` is a separate value from the interface language. Today it follows it.
- The recording screen never opens the microphone by itself.
- [features.ts](../src/platform/features.ts) hides what a platform cannot do (GPS on Android).

## Understanding rules

- Terms match **complete words** ([matching.ts](../shared/matching.ts)); plurals and inflections are
  listed in [lexicon.ts](../shared/lexicon.ts). The one exception is a fixed list of Bengali case
  endings, so "রাস্তায়" matches "রাস্তা" while "শক্ত" does not match "শক".
- Each term is marked as a **problem** or a **service/object**. Only problems can be negated: "no
  pothole" is dropped, while "no street light" and "no water" remain complaints.
- Negation reaches only across a short list of filler words, within one clause. Punctuation and
  words such as "but", "लेकिन" or "কিন্তু" end it. "No garbage has been collected" and "कचरा नहीं
  उठाया" remain complaints.
- "The road is fine" removes that mention; "the road is not fine" and "सड़क ठीक करो" do not.
- The highest score wins. An equal top score yields *Other* with a request to choose.

## Behaviour without a connection

All screens ship in one script (`asyncRoutes: { web: false }` in `app.json`), so navigating never
downloads code. A banner appears when the device reports no network. Requests that fail show a
message and can be retried; the draft stays in `sessionStorage`. A submission with no reply is
reported as *not confirmed as saved* and can be retried safely. There is no service worker, offline
queue or offline reload.

## Older Android code on the main branch (1.1.0)

This describes the older Android code on the main branch (version 1.1.0); its speech library writes
recognised words to the system log ([security notes](SECURITY.md)). This older code was not tested on
a device. The published Android preview, 1.2.2, is a different version built from the `android-1.2.2`
branch and developer-tested on a phone ([testing](TESTING.md#physical-device-after-release)).

Metro picks `*.android.ts` over the default file, so the web build contains none of this.

```
screens -> api (client.android.ts) -> local/repository.ts -> SQLite file in the app's private storage
```

| Concern | Web | Android |
| --- | --- | --- |
| Complaints | Node server and SQLite | On the phone: [repository.ts](../src/local/repository.ts), table `local_complaints`, `user_version` 1 |
| Reference | `BN-YYYYMMDD-XXXXXX` | `LOCAL-YYYYMMDD-XXXXXX` |
| Status wording | Recorded (demo) | Saved on this phone, not sent |
| Speech | MediaRecorder and Web Speech | Phone `SpeechRecognizer`; no audio saved |
| Language and unfinished report | Browser storage | SQLite key-value store; both survive a restart |
| GPS, photo, playback | Implemented | Not available; a photo is refused, not dropped |

A repeated save with the same request ID returns the same record; changed content under that ID is
refused. Success is shown only after the row is read back. There is no synchronisation. A database
with a newer version than the app knows is left untouched. [eas.json](../eas.json) defines an APK
`preview` profile. Recognition is continuous on Android 13 and later and restarts after pauses on
older versions.

## Separate language and text fields

| Field | Meaning |
| --- | --- |
| `interfaceLanguage` | Language of the screens (`en`, `hi`, `bn`) |
| `recognitionLocale` | Language the recogniser was asked to use (`en-IN`, `hi-IN`, `bn-IN`) |
| `detectedLanguage` | Always `null`: the Web Speech API does not report a detected language |
| `originalTranscript` | Recogniser or sample output, never edited; `null` when typed |
| `confirmedTranscript` | The text the citizen confirmed |
| `description`, `category`, `severity`, `location` | Structured information the citizen confirmed |
| `suggestedCategory`, `suggestedSeverity` | What the rules proposed, to measure corrections later |
| `inputMethod` | `speech`, `typed` or `sample` |

## API

All complaint routes require an `X-Reporter-Id` UUID header. Requests other than the health check are limited per client address.

| Method and path | Result |
| --- | --- |
| `GET /api/health` | `200 {status, database, writable}`, or `503` when reports cannot be stored; used by the container health check |
| `POST /api/complaints` | `201` new ticket; `200` same request replayed; `409` request ID reused with different content; `422` field errors; `400`, `413`, `415`, `429`, `507` storage full |
| `GET /api/complaints?limit=&cursor=` | Newest first, `limit` 1–50, cursor pagination |
| `GET /api/complaints/:ticketId` | One complaint, or `404` |
| `GET /api/complaints/:ticketId/evidence` | The stored photo, or `404` |

## Data model

One table, `complaints`: ticket ID (unique), hashed reporter ID, client request ID, payload hash,
creation time, status, the validated record as JSON, and the optional photo. The record holds the
confirmations and their server time, which the API does not return.

- `UNIQUE (reporter_hash, client_request_id)` makes creation idempotent.
- Index `(reporter_hash, seq DESC)` serves the paginated list.
- Ticket IDs look like `BN-20261127-7K3QZD`: the date in India Standard Time and six random
  characters without the easily confused `I L O U`. A collision is retried.

## Design choices and trade-offs

| Choice | Gain | Cost |
| --- | --- | --- |
| SQLite in the app container | One command, no database service, survives restarts | One instance; not for horizontal scaling |
| Synchronous `node:sqlite` | Simple, no race between check and insert | A slow query would block the process |
| Browser speech recognition | No key, no cost, nothing to host | Quality and availability depend on the browser vendor |
| Keyword rules | Offline, repeatable, explainable | Limited understanding |
| One script instead of per-screen chunks | Navigation cannot fail on a bad connection | Everything downloads at first load (about 1.4 MB before compression) |
| Photo stored in the database | One thing to back up | Database grows quickly with photos |
| Single-page export | Simple static serving | JavaScript required; no server rendering |
| In-memory rate limiter | No extra infrastructure | Resets on restart; behind Docker, clients can share one address |

The server keeps no session state; all state is in the database file. No queue, cache or second
service is used because nothing here needs one.

## Production direction (not built)

Evidence from a pilot should drive each step.

1. Citizen sign-in (for example phone OTP) replacing the browser ID, with consent and deletion.
2. Managed PostgreSQL (Supabase is one option) behind the same repository interface; photos in object
   storage.
3. Server-side speech recognition for Indian languages, chosen by measuring candidates on recorded
   pilot audio. Candidates to evaluate: government Bhashini services, AI4Bharat models, Whisper, or
   a commercial API. None has been integrated or tested here.
4. A language model for structuring complaints, only if the keyword rules prove inadequate, with the
   same "suggest, then citizen confirms" contract.
5. Routing to a real authority through an agreed integration, with a status history.
6. Gateway rate limiting, backups, monitoring, load testing and an independent security review.

No capacity claim is made: no load estimate or load test has been done.
