# Pitch deck content

> The submission deck is now [pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf](pitch-deck/BoloNagrik_Final_Pitch_Deck.pdf).
> This page describes the earlier nine-slide deck, kept as a fallback.

The PDF is [BoloNagrik_Pitch_Deck.pdf](BoloNagrik_Pitch_Deck.pdf). Its editable source is
[pitch-deck.html](pitch-deck.html); rebuild it with `npm run pitch:pdf`. Screenshots are taken with
`scripts/capture-deck-screens.mjs`. The HTML is the single source of the slide text; this page is an
outline. Updated 29 November 2026.

| Slide | Subject | What it says | Status shown |
| --- | --- | --- | --- |
| 1 | Introduction | Name, tagline, "report by speaking, check every word"; demonstration prototype | — |
| 2 | Problem | Typed reporting may exclude some people | Marked as our hypothesis |
| 3 | Solution | Speak, check words, check suggestions, confirm place, consent and submit | Implemented |
| 4 | Workflow | Five real screens, with typed words | Tested in a browser |
| 5 | Users and market | Urban population, urban internet subscriptions, Census 2011 languages; addressable-market estimate and first market | Sources on the slide; estimate labelled |
| 6 | Architecture | Browser app, Node server in Docker, SQLite; outside speech service; Android | Android marked unverified |
| 7 | Speech and fallbacks | What happens when speech, microphone, location or submission fail, or a service becomes expensive or unavailable; accuracy limits | Tested or unverified per row |
| 8 | Testing, security, privacy, limits | Results of 28 November, protections, open gaps | Tested and open |
| 9 | Launch and roadmap | First users, pilot and growth plan; accounts, OTP, JWT, PostgreSQL, row-level security, multilingual speech model | Proposed, not built |

## Figures used

| Figure | Source |
| --- | --- |
| Urban population 522 million, 35.7% (2025) | [World Bank API](https://api.worldbank.org/v2/country/IND/indicator/SP.URB.TOTL?format=json&mrnev=2) |
| Urban internet subscriptions 666.09 million, 129.03 per 100 (30 June 2026) | [TRAI press release 135/2026](https://trai.gov.in/sites/default/files/2026-10/PR_No135of2026.pdf) |
| Hindi 528,347,193 (43.63%), Bengali 97,237,669 (8.03%), Hindi mother tongue 322,230,097 | [Census 2011, table C-16](https://censusindia.gov.in/nada/index.php/catalog/42458) |
| About 270 million urban residents in those language groups | Our estimate: 522.4 million × 51.66%; a rough ceiling, not users |
