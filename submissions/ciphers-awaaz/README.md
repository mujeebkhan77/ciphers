# Awaaz

## Quaid's principle

Problem 2 applies equal citizenship to public services. Awaaz turns that principle into decisions citizens can test.

| Barrier | What we built |
| --- | --- |
| English-only forms and dense text | The same actions in English and right-to-left Urdu, five photographed categories, edit-and-submit filing, and a guided voice path that reads each question and asks permission before submitting. |
| Small type and hard-to-find controls | Adjustable text from 80% to 150%, light, dark, and high-contrast themes, and Aasaan mode with larger photo choices and one question per screen. |
| Unclear handoffs and missed deadlines | Visible demo routing, a tracking ID, a live deadline, a timestamped timeline, and a local escalation slip. |
| Premature closure | A citizen can confirm resolution, reopen the complaint, or add a follow-up note while it is open. Reopening preserves the original ID and deadline. |

## The problem

People can struggle to file a public-service complaint, find the responsible office, and learn what happens next. Language, small text, and unclear procedures compound those barriers.

## Our solution

Awaaz runs as a static browser prototype or as a shared demo on trusted Wi-Fi. The demo roles have no authentication or private accounts. All routing assignments, office names, response times, escalation authorities, and seeded tickets are fictional demo values. In static mode, tickets stay in the browser and update across tabs. On the LAN server, tickets are shared among devices using that server and stored in its data file. Accessibility preferences stay in the browser. When storage is blocked, the app keeps tickets for the current page session. The app sends no complaint or escalation to an agency. The browser's speech service may process microphone audio, so use fictional details in the demo.

## Who benefits

The prototype serves Urdu readers, older citizens, people with low vision, people who rely on keyboard navigation, and citizens who find dense forms hard to use.

## How to test it

From the repository root, run `python -m http.server 8000 --bind 127.0.0.1 --directory submissions/ciphers-awaaz/app` and open [the local app](http://127.0.0.1:8000/).

### Two-minute judge walkthrough

| Time | Try this |
| --- | --- |
| 0:00 | On Home, choose **Speak your complaint** then **اردو میں شروع کریں**. Hear the question with an Urdu voice, choose Water by voice or photo, and use a fictional sample if recognition is unavailable. Review the answer and say yes or select the confirmation button. |
| 0:35 | Copy the tracking ID from the receipt. In **Department**, select Water, open the ticket, acknowledge it, and add a fictional reply. Choose **Mark action taken**. In **Track**, confirm resolution or reopen the ticket. |
| 1:10 | Open `AWZ-DEMO-02` in **Authority** and leave a fictional directive. Open the citizen view, check the timeline, and generate the escalation slip. Try copying it or saving it as a PDF. |
| 1:45 | Open **Accessibility settings** and try Aasaan mode, 150% text or high contrast. In the standard form, the Safety category files an anonymous generic ticket and provides **Quick exit**. |

Ordinary filing accepts an optional resized photo that the demo officer can view. Safety filing discards typed details on submit, disables microphone and attachments for that step, and saves only a generic ticket with no neighborhood. Home, forms, and saved tickets work offline after the first successful cached visit on HTTPS or localhost. Browser speech may need internet or an installed voice, and microphone permissions depend on the browser and origin. The device and browser still manage their own history.

Chrome checks covered keyboard focus, 320 px Urdu and English layouts at 150%, blocked storage, clipboard fallback, slip-only PDFs, offline reloads, and the shared workflow in two independent browser profiles. Speech paths were exercised with simulated voices and microphone events.

### Shared Wi-Fi demo

Run `python submissions/ciphers-awaaz/server.py --host 0.0.0.0 --port 8000` and open `http://<laptop-LAN-address>:8000/` on the phone and laptop. Both must join the same trusted Wi-Fi. Use fictional data only. The server uses standard-library HTTP, JSON, Server-Sent Events, and a local data file outside the public app. Use `--data` to choose an alternate data file. The static command above needs no API and falls back to browser storage and same-origin tab synchronization. For microphone access on a browser that blocks it over plain HTTP on a LAN address, use the laptop’s localhost URL or use the photo, text, and sample controls on the phone.

On the second device, open **Login → Department officer** and select the filed complaint. Acknowledge it, add a reply, and mark action taken. Watch the citizen tracker update. Simulate overdue, open **Higher Authority**, and add a directive. The tracker shows it in the audit timeline. The two workbenches can filter and export CSV.

## Credits

Team Ciphers built Awaaz with native HTML, CSS, JavaScript, browser speech APIs, Noto Naskh Arabic and system fonts, and original inline SVG icons. OpenAI Codex assisted with planning, implementation, documentation, and automated local checks.


The following photographs are locally cropped and compressed to WebP under the [Pexels license](https://www.pexels.com/license/). Depicted places and people illustrate use cases.

| Placement | Photograph |
| --- | --- |
| Home | [Woman on the phone by Antoni Shkraba](https://images.pexels.com/photos/5206291/pexels-photo-5206291.jpeg?auto=compress&cs=tinysrgb&w=1200) |
| Water | [Handpump in Pakistan by Anzal Memon](https://www.pexels.com/photo/40672902/) |
| Electricity | [Electricity pylons by Amit Mehra](https://www.pexels.com/photo/20724134/) |
| Hospital | [Hospital hallway by RDNE Stock project](https://www.pexels.com/photo/6129141/) |
| Sanitation | [Garbage bins by Yori H](https://www.pexels.com/photo/19775307/) |
| Safety | [Lit street light by Mathilde Langevin](https://www.pexels.com/photo/11843337/) |
| How it works | [Using a smartphone, Pexels photo 5082579](https://images.pexels.com/photos/5082579/pexels-photo-5082579.jpeg?auto=compress&cs=tinysrgb&w=900) |
| Accessibility help | [Walking in Lahore by Shazaf Zafar](https://www.pexels.com/photo/9255443/) |

The self-hosted Arabic subset of Noto Naskh Arabic uses the [SIL Open Font License](app/assets/OFL-Noto-Naskh-Arabic.txt).
