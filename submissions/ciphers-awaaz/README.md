# Awaaz

## Quaid's principle

Problem 2 applies equal citizenship to access to public services. The interface gives Urdu and English the same controls and supports right-to-left Urdu, adjustable text size, and a high-contrast view. The controls are visible on the main screen and work with a keyboard.

## The problem

People who find English-only forms or small text difficult can struggle to use public complaint portals.

## Our solution

Choose one of five complaint categories to preview the demo department, responsible office, response deadline, and escalation authority. Type or dictate a complaint draft and optionally add an area or neighborhood. The route values are fictional demonstration assignments. Submit a fictional complaint to receive a tracking ID and an absolute demo response deadline. Tickets stay in this browser. If storage is unavailable, the ticket remains visible for this page session. Language, text size, and contrast settings persist when local storage is available.

## Who benefits

The design supports Urdu readers, older citizens, people with low vision, and people who use a keyboard to navigate.

## How to test it

1. From the repository root, run `python -m http.server 8000 --bind 127.0.0.1 --directory submissions/ciphers-awaaz/app` and open [localhost:8000](http://127.0.0.1:8000/).
2. Select **اردو**. Check that the text translates and the layout reads right to left. Select **English** to switch back.
3. Use **A−** and **A+** to adjust text by 10 percentage points between 80% and 150%. Use **A** to reset to 100%. Turn on **High contrast** and reload to verify that the exact scale, language, and contrast settings persist.
4. Use Tab to reach the controls, arrow keys to change the language selection, and Space or Enter to activate a category. Check all five routes, then switch languages and confirm the selected route stays visible in Urdu.
5. Type a fictional draft and an optional neighborhood. Select **Speak** in a speech-enabled browser, allow the mic, and speak a short sentence. Review and edit the appended transcript. Try again with microphone permission denied and check that your typed draft remains editable. Urdu recognition depends on the browser's speech service. Browser speech audio may be processed by that service.
6. At 320 px, check the form and accessibility settings with the text scale set to 150%.

7. Select a sample phrase, edit the text, and submit. Check the receipt, copy the ID, try read-aloud, and reload to see the saved ticket. Read-aloud requires a matching device voice.

8. Open **Track & monitor** and find a fictional example by ID, status, department, or complaint text. Try the combined filters and read the selected status in Urdu or English.
9. On an active example, use **Mark ready for citizen check**, then **Confirm resolved** or **Reopen complaint**. Add a follow-up note while the ticket is open and check the timestamped timeline. Try **Simulate overdue** on another active example and open the Higher Authority preview. Simulation keeps the original deadline on record. Reopening uses that original deadline to determine the status.
10. Under **Tracking settings**, choose **Reset demo data** to restore the four fictional examples. Your own submissions stay saved. The Higher Authority preview shows the escalation destination and does not send a complaint.

## Credits

The design uses native HTML, CSS, JavaScript, and system fonts. The interface uses original inline SVG icons and a CSS listening animation. OpenAI Codex assisted with planning, implementation, and local checks.
