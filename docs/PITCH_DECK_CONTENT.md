# Pitch deck content

The PDF is [BoloNagrik_Pitch_Deck.pdf](BoloNagrik_Pitch_Deck.pdf), generated from
[pitch-deck.html](pitch-deck.html) with `npm run pitch:pdf`. Edit both this file and the HTML.

## 1. BoloNagrik

**Your Voice. Your City. · आपकी आवाज़, आपका शहर**
Voice-first civic complaint reporting. Working prototype, Scaler × Wispr Flow, Round 2.
Theme: public infrastructure and civic services.

## 2. The problem

- Potholes, garbage, dead streetlights, leaks and blocked drains are seen first by residents.
- Reporting through forms asks people to type, choose categories and know the right department.
- That is hardest for people with limited digital literacy, people who find typing difficult and
  people who are most comfortable speaking a regional language.

This problem statement is our hypothesis. We have not yet run user research; the pilot is designed to
test it.

## 3. Who has it, and how many

| Measure | Figure | Type and source |
| --- | --- | --- |
| Urban population of India, 2024 | about 535 million | Published: [World Bank data via Trading Economics](https://tradingeconomics.com/india/urban-population-wb-data.html) |
| Urban internet subscriptions, June 2026 | 666.09 million (subscriptions, not unique people) | Published: [TRAI release 135/2026](https://trai.gov.in/sites/default/files/2026-10/PR_No135of2026.pdf) |
| First language Hindi, Census 2011 | 528 million (43.63%); this language group covers many mother tongues, Hindi alone about 322 million | Published: [Census 2011, tabulated](https://en.wikipedia.org/wiki/List_of_languages_by_number_of_native_speakers_in_India) |
| First language Bengali, Census 2011 | 97 million (8.03%) | Same |
| Urban residents in the Hindi or Bengali language groups | roughly 275 million | **Our estimate:** 535 M × 51.66%. Assumes the national language share applies to cities, and mixes 2011 and 2024 data. An upper bound on reach, not a forecast of users. |

Target users: residents of Indian cities and towns, especially those who prefer speaking to typing.

Existing option: the government's [Swachhata-MoHUA app](https://play.google.com/store/apps/details?id=com.ichangemycity.swachhbharat&hl=en_IN)
(5 million+ downloads on Google Play) already routes sanitation complaints to city bodies. BoloNagrik
does not claim to replace it. The idea under test is a speech-first front end across more kinds of
civic problem.

## 4. The solution

Speak → check the words → check the details → confirm the place → submit → ticket.

- The original transcript is kept; the citizen edits a copy.
- Every suggestion shows the words that caused it and can be changed.
- Success appears only after the complaint is saved. Retries do not duplicate tickets.

## 5. What works today

- Real microphone recording, an orb that moves with the measured level, and playback in the browser.
- Live transcript through the browser's speech recognition, in `en-IN`, `hi-IN` or `bn-IN` where the
  browser supports it. It makes mistakes: our small English and Bengali test showed errors, so the
  text is editable and typing is always available.
- Category, severity and landmark suggestions; GPS or typed location; optional photo.
- Tickets saved in SQLite; My Complaints list and detail.
- One command: `docker compose up --build`. No API keys.
- Honest limits: no government integration, no sign-in, demonstration storage; Android saving on the phone is
  written but not verified on a device.

## 6. Voice tools, models and dependencies

| Part | Used | External? | Key or fee |
| --- | --- | --- | --- |
| Speech-to-text | Browser Web Speech API (Chrome uses Google's service) | Yes | None |
| Recording | Browser MediaRecorder | No | None |
| Understanding | Our keyword rules. **No AI model** | No | None |
| Location | Device GPS through the browser | Device or browser location service | None |
| App and server | Expo, React Native Web, Node, SQLite, Docker | Open-source | None |
| Wispr Flow | The hackathon's voice-driven development tool. **No Wispr Flow SDK or API is part of the app** | — | — |

## 7. If a service becomes expensive or unavailable

| Dependency | Today | Later |
| --- | --- | --- |
| Browser speech service | Typing, editing and playback still work; the app explains why | Replace the engine behind one interface. Three Whisper sizes on six clips: none better across languages. Compare Indian-language and paid engines (Sarvam lists ₹0.49 a minute before tax) |
| GPS | Typed address and landmark | Optional map picker |
| Our server | The draft stays in the browser; retry is safe | Offline queue, managed hosting |
| Database host | Local SQLite file, no vendor | PostgreSQL behind the same repository layer |
| AI model (not used) | Nothing to lose | Keep keyword rules as the fallback |

## 8. Launch plan and user acquisition

A plan, not a commitment from any organisation. All numbers are targets we would set.

1. **Weeks 1–2: usability.** 10–15 people, including people who rarely type, in Hindi, Bengali and
   English. Measure recognition errors and whether they finish unaided.
2. **Weeks 3–6: one neighbourhood.** Invite residents through a resident welfare association, a
   college volunteer group or a local NGO. Targets: 30 active testers, 80% of started reports
   finished, median time under 90 seconds.
3. **Weeks 7–10: one willing local partner.** Take real, consented reports to a ward office and learn
   what information they need. Integrate only with permission.
4. **Acquisition:** QR posters at the pilot's community spots, volunteer-led demonstrations and
   word of mouth from visibly followed-up reports. No paid marketing in the pilot.

Before any real users: sign-in, HTTPS, consent and deletion, and a security review.

## 9. Next steps

- Improve speech accuracy and measure it with more speakers.
- Native-speaker review of Hindi and Bengali.
- Test on low-cost Android phones.
- Pilot, then decide on server-side speech and understanding.
