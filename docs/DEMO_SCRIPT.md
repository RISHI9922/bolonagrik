# Demo script (2 min 45 s, hard limit 3 min)

Narration is **AI generated** (Kokoro, voice `af_heart`). Updated 28 November 2026.

**Recorded demo:** the prepared video uses AI-generated speech for the complaint too (Kokoro, Hindi
voice `hf_alpha`). This is disclosed in the video's description, not on screen or in the narration. A
script drove this web app in Google Chrome, blocked the microphone, and gave the generated audio track
to the app and to Chrome's speech recogniser. The words shown are what Chrome returned. It does not
demonstrate accuracy with human speakers. The table below is the sequence for demonstrating by hand
with your own voice.

## Before recording

1. In the project folder run `docker compose up --build`. Do **not** add `-v` to any command: it
   deletes saved complaints.
2. Open http://localhost:8080 in a **new private window** of Google Chrome, with an internet
   connection. A private window starts with an empty complaint list and the first-launch language
   screen.
3. Use a phone-sized view: DevTools → device toolbar → 390 × 844.
4. Rehearse once: allow the microphone, check that Hindi words appear, then close every private window.
5. Quiet room. **Use only made-up details:** a synthetic or identifier-free picture, a fictional area
   such as "Ward 12, Demo Nagar", and no real names or numbers. Do not use current location on camera;
   it would publish your real position.

## Screen and speech sequence

| Time | Do | Narration |
| --- | --- | --- |
| 0:00–0:15 | First-launch screen: leave **English**, tap **Continue** | Reporting a broken road can mean typing into a long form. BoloNagrik lets you say it. Your voice, your city. This narration is AI generated. |
| 0:15–0:25 | Home: tap **हिन्दी** | The app is offered in English, Hindi and Bengali. Here, we will use Hindi. |
| 0:25–0:35 | Tap the orb; the recording screen opens, microphone off | The microphone stays off until you tap it. |
| 0:35–0:50 | Tap the microphone, speak, tap to stop | *No narration. Your voice:* **"नेहरू रोड सिग्नल के पास बड़ा गड्ढा है, यहाँ दुर्घटना हो सकती है"** |
| 0:50–1:15 | Transcript: after the narration, play a moment of audio; correct any wrong word | These are the recognised words, and they are kept as the original. Speech recognition makes mistakes, so you can correct your copy, or type instead. |
| 1:15–1:35 | Confirm text. Details screen | Simple keyword rules suggest a category, severity and landmark, and show the words behind the category and severity. These are suggestions. You decide. |
| 1:35–1:55 | Continue. Type **Ward 12, Demo Nagar**; tick confirm; continue | Type the place, or use your device's location, which shows the accuracy your device reports. Then confirm it. |
| 1:55–2:15 | Review: add the synthetic picture, tick consent, **Submit complaint** | Check everything once. Add a photo if you like; hidden details such as camera location are removed. Give consent, and submit. |
| 2:15–2:30 | Ticket → **View complaint** → back → **My complaints** | You get a ticket, saved in a local database. History is tied to this browser, not to an account. This is a demonstration; no government office has received it. |
| 2:30–2:45 | **Report** tab | It starts with one Docker command and needs no secret keys. Next: better speech accuracy, tested with more speakers. |

## Honesty rules

- **Wrong words:** correct them on screen. That is part of the product. Do not cut, speed up or
  replace the part between speaking and the transcript.
- **No words appear:** check the connection and language, then record the whole take again, or show the
  typing fallback and say aloud that recognition failed.
- **Speech recognition unavailable:** use **Try a sample (demo)** and say it is a prewritten sample.
- **Microphone blocked:** allow it from Chrome's address bar.
- If the recognised words differ from the script, the suggestions may differ too. Show what happens.

## Evidence of voice-driven development

If you used Wispr Flow while building, show your own genuine screenshot or short clip (history or
usage view), with private text hidden. Add nothing that did not happen.
