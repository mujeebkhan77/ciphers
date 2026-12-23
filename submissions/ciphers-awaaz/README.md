# Awaaz

## Quaid's principle

Problem 2 applies equal citizenship to access to public services. The interface gives Urdu and English the same controls and supports right-to-left Urdu, adjustable text size, and a high-contrast view. The controls are visible on the main screen and work with a keyboard.

## The problem

People who find English-only forms or small text difficult can struggle to use public complaint portals.

## Our solution

Stage 2 is a responsive citizen portal preview with working language, text size, and contrast settings. Preferences are saved in the current browser when local storage is available. Complaint filing and tracking are shown as previews.

## Who benefits

The design supports Urdu readers, older citizens, people with low vision, and people who use a keyboard to navigate.

## How to test it

1. From the repository root, run `python -m http.server 8000 --bind 127.0.0.1 --directory submissions/ciphers-awaaz/app` and open [localhost:8000](http://127.0.0.1:8000/).
2. Select **اردو**. Check that the text translates and the layout reads right to left. Select **English** to switch back.
3. Use **A−** and **A+** to adjust text by 10 percentage points between 80% and 150%. Use **A** to reset to 100%. Turn on **High contrast** and reload to verify that the exact scale, language, and contrast settings persist.
4. Use Tab to reach the controls, arrow keys to change the language selection, and Space or Enter to activate the text-size buttons and contrast toggle. At a mobile viewport, check that the panels stack and the controls fit.

## Credits

The design uses native HTML, CSS, JavaScript, and system fonts. The waveform and interface symbols are drawn in CSS. OpenAI Codex assisted with planning, implementation, and local checks.
