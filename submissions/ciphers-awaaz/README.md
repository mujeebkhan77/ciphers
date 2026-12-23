# Awaaz

## Quaid's principle

Problem 2 applies equal citizenship to public services. Awaaz turns that principle into decisions citizens can test.

| Barrier | What we built |
| --- | --- |
| English-only forms and dense text | The same actions in English and right-to-left Urdu, five labeled category buttons, browser dictation, an editable draft, and sample complaints. |
| Small type and hard-to-find controls | Adjustable text from 80% to 150%, high contrast, visible keyboard focus, and bilingual read-aloud. |
| Unclear handoffs and missed deadlines | Visible demo routing, a tracking ID, a live deadline, a timestamped timeline, and a local escalation slip. |
| Premature closure | A citizen can confirm resolution, reopen the complaint, or add a follow-up note while it is open. Reopening preserves the original ID and deadline. |

## The problem

People can struggle to file a public-service complaint, find the responsible office, and learn what happens next. Language, small text, and unclear procedures compound those barriers.

## Our solution

Awaaz is a static browser prototype for filing and tracking complaints. All routing assignments, office names, response times, escalation authorities, and seeded tickets are fictional demo values. Complaints, notes, and preferences are stored locally in the current browser. When storage is blocked, the app keeps tickets for the current page session. The app sends no complaint or escalation to an agency. The browser's speech service may process microphone audio, so use fictional details in the demo.

## Who benefits

The prototype serves Urdu readers, older citizens, people with low vision, people who rely on keyboard navigation, and citizens who find dense forms hard to use.

## How to test it

1. From the repository root, run `python -m http.server 8000 --bind 127.0.0.1 --directory submissions/ciphers-awaaz/app` and open [the local app](http://127.0.0.1:8000/).
2. Open **Accessibility settings**, select **اردو**, and try **A+** and **High contrast**. In the filing form, choose a category. Use **بول کر لکھیں** in a browser with speech recognition, or use a fictional sample and edit it. Submit, then try **Copy ID** and the two receipt listening buttons.
3. In **Track & monitor**, find the new ticket by ID and check its deadline and timeline. Use **Simulate overdue**, or open the already-overdue `AWZ-DEMO-02`. Select **Escalate to Higher Authority**. Verify the authority, timestamps, overdue duration, and new timeline entry. Try copying, listening in either language, and **Print / Save PDF**. Close the slip to return to tracking.
4. Open the awaiting-confirmation example `AWZ-DEMO-03`, confirm resolution, then reopen it. Add a follow-up note while it is open and reload to verify persistence. **Reset demo data** restores the four fictional examples and keeps user-filed tickets.

Chrome checks covered keyboard activation and focus return, Urdu RTL at 320 px with 150% text and high contrast, blocked storage, clipboard fallback, and slip-only PDF output. Voice selection and the missing-Urdu fallback were exercised with simulated voices. Device playback and live dictation depend on the installed browser speech features.

## Credits

Built with native HTML, CSS, JavaScript, browser speech APIs, Noto Naskh Arabic and system fonts, and original inline SVG icons. OpenAI Codex assisted with planning, implementation, documentation, and automated local checks.


The following photographs are locally cropped and compressed to WebP under the [Pexels license](https://www.pexels.com/license/). Depicted places and people illustrate use cases.

| Placement | Photograph |
| --- | --- |
| Home | [Lahore street vendors by Ahmar Graphy](https://www.pexels.com/photo/32871300/) |
| Water | [Handpump in Pakistan by Anzal Memon](https://www.pexels.com/photo/40672902/) |
| Electricity | [Electricity pylons by Amit Mehra](https://www.pexels.com/photo/20724134/) |
| Hospital | [Hospital hallway by RDNE Stock project](https://www.pexels.com/photo/6129141/) |
| Sanitation | [Garbage bins by Yori H](https://www.pexels.com/photo/19775307/) |
| Safety | [Lit street light by Mathilde Langevin](https://www.pexels.com/photo/11843337/) |
| How it works | [Woman on the phone by Antoni Shkraba](https://www.pexels.com/photo/5206291/) |
| Help | [Walking in Lahore by Shazaf Zafar](https://www.pexels.com/photo/9255443/) |

The self-hosted Arabic subset of Noto Naskh Arabic uses the [SIL Open Font License](app/assets/OFL-Noto-Naskh-Arabic.txt).
