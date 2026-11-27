# Demo script (target 2 min 45 s, hard limit 3 min)

## Before recording

1. In the project folder run `docker compose up --build`. Do **not** add `-v` to any command: it
   deletes saved complaints.
2. Open http://localhost:8080 in a **new private (Incognito) window** of Google Chrome, with an
   internet connection (Chrome's speech recognition needs it). A private window starts with an empty
   complaint list and shows the first-launch language screen.
3. Use a phone-sized view: DevTools → device toolbar → 390 × 844. Then close the DevTools panel if it
   is visible in the recording.
4. Rehearse once: allow the microphone, check that Hindi words appear, then close every private
   window and open a new one.
5. Quiet room. Have a photo of a road ready, with no faces or number plates.
6. Record the screen with your microphone audio, so viewers hear what you say to the app.

## Screen and speech sequence

| Time | Do | Say |
| --- | --- | --- |
| 0:00–0:15 | First-launch screen: leave **English**, tap **Continue** | "Reporting a broken road often means typing into a long form. BoloNagrik lets you say it. Your voice, your city." |
| 0:15–0:25 | Home: tap **हिन्दी** in the switch | "It works in English, Hindi and Bengali. I'll use Hindi." |
| 0:25–0:35 | Tap the orb, then tap it again | "The microphone stays off until I tap it." |
| 0:35–0:50 | Wait one second, speak, pause, tap the orb to stop. The orb swells with your voice | To the app: **"नेहरू रोड सिग्नल के पास बड़ा गड्ढा है, यहाँ दुर्घटना हो सकती है"** |
| 0:50–1:15 | Transcript: play one second of audio; correct any wrong word | "This is what was recognised, and it is kept as the original. Speech recognition makes mistakes, so I can correct my copy, or type instead." |
| 1:15–1:35 | Confirm text. Details screen | "Simple keyword rules suggest category, severity and landmark, and show which words caused them. These are suggestions; I decide." |
| 1:35–1:55 | Continue. Type the area, or use current location; tick confirm; continue | "I type the place or use GPS, which shows the accuracy my device reports. Nothing is guessed." |
| 1:55–2:15 | Review: add the photo, tick consent, **Submit complaint** | "One last check, an optional photo, my consent, and I submit." |
| 2:15–2:30 | Ticket → **View complaint** → back → **My complaints** tab | "A ticket, saved in a local database. This is a demonstration: no government office has received it." |
| 2:30–2:45 | **Report** tab | "It starts with one Docker command and needs no keys. Next: better speech accuracy, tested with more speakers, and a small neighbourhood pilot." |

## If something goes wrong while recording

- **Wrong words:** correct them on screen and say so. That is part of the product.
- **No words appear:** check the connection and the language, then record again. Do not edit the video
  to make it look as if it worked.
- **Speech recognition unavailable:** use **Try a sample (demo)** and say aloud that it is a
  prewritten sample, not live recognition.
- **Microphone blocked:** click the icon in Chrome's address bar and allow it.

## Evidence of voice-driven development

If you used Wispr Flow while building, show your own genuine screenshot or short clip (history or
usage view), with private text hidden. Add nothing that did not happen.
