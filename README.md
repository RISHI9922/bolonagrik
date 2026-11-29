# BoloNagrik for Android · version 1.2.2

**Your Voice. Your City. · आपकी आवाज़, आपका शहर**

This branch holds the source of the Android app, version 1.2.2 (version code 6). The Docker web app
is on the [`main` branch](https://github.com/RISHI9922/bolonagrik/tree/main) and is separate.

> **Demonstration prototype.** Reports stay on the phone. They are not sent to any government office,
> and there is no municipal partnership or endorsement.
>
> **Public preview:** developer-tested on a physical Android device, with additional automated emulator
> regression testing. Download it from the
> [`android-v1.2.2` release](https://github.com/RISHI9922/bolonagrik/releases/tag/android-v1.2.2).
>
> Follow-up, 29 November 2026, after publication: the developer installed the public APK on a phone and
> it ran reasonably well. This was a smoke test, not a formal accuracy or compatibility benchmark.

## What it does

- Report in English, Hindi or Bengali by speaking or typing, and check every word before saving.
- Add a location from GPS or by typing, and up to three photos from the camera or gallery.
- Reports, photos and history are stored on the phone. The app asks for no internet permission.
- A "Did you mean …?" card when a place sounds like one confirmed before. Nothing changes without a
  tap.
- An optional test setting, **Favour civic words**, off by default (Android 13 and newer).

## How it works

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

On Android 13 and newer the app passes microphone audio to the speech service for uninterrupted
recognition; it does not save the audio. Older versions restart recognition after pauses.

## Requirements

- Android 7.0 (API 24) or newer, by the build settings. See the release notes for tested devices.
- A speech recognition service on the phone for speaking. Typing works without one.

## Build

The released APK was built by Expo (build `edece32e-b8e9-4d4a-a9a6-d2202b6b7c08`) from the build
input of this branch; app source is unchanged by later documentation commits. A rebuild is signed with
your key and will not be byte-identical, but its JavaScript bytecode should match apart from its two
checksums.

Needs Node 24. Use Expo's cloud build with the `preview` profile in [eas.json](eas.json), or a local
build with the Android SDK, NDK and Java 17. Expo Go cannot run the speech module. A fork needs its
own Expo project ID and signing key.

```bash
npm ci
```

```bash
npm run typecheck && npm run lint && npm test
```

The config plugin [with-quiet-speech-logs](plugins/with-quiet-speech-logs.js) empties the speech
library's logging function while the native project is generated, so recognised words are not written
to the system log. The build stops if the library no longer has the expected code. Check any new
package, not only the source.

## Privacy and security

- No account, analytics or uploads by the app. Backup is switched off.
- The phone's speech service may send audio to its provider, under that provider's terms.
- Reports are not encrypted by the app. Uninstalling deletes them.
- The speech library leaves empty temporary files in the app's cache after recordings.
- No independent security review.

## Known limitations

- A place saved in English letters can be suggested for Bengali or Hindi speech, with a Bengali ending
  attached to the English spelling. Nothing changes without a tap, and Undo restores your words.
- When the speech service never answers, the message wrongly blames its microphone permission.
- Speech recognition makes mistakes. Accuracy and device compatibility are not formally measured.
- Finding your location uses Google Play services; without them, type the place.
- Words spoken while recognition restarts after a pause can be lost.
- Final words can take up to 6 seconds after Stop.
- Category and severity come from keyword rules; a report with several problems gets one category.
- Place suggestions use only the 10 newest saved reports.
- Hindi and Bengali wording has not been reviewed by native speakers.
- No offline speech recognition, government integration or sign-in.

## Licence and acknowledgements

MIT: see [LICENSE](LICENSE). Libraries and fonts keep their own licences:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Development was AI-assisted under the author's
direction.
