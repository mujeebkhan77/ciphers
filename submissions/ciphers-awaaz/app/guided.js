import { createDictation } from "./dictation.js";
import { createReceiptSpeech } from "./receipt-speech.js";
import { messages } from "./i18n.js";

const byId = id => document.getElementById(id);
const matchers = {
  water: /water|پانی/,
  electricity: /electricity|power|بجلی/,
  hospital: /hospital|health|ہسپتال|اسپتال|صحت/,
  sanitation: /sanitation|garbage|trash|صفائی|کچرا/,
  safety: /safety|harassment|تحفظ|ہراسانی/
};
const yes = /^(yes|yes please|confirm|ہاں|جی|جی ہاں)$/i;
const no = /^(no|no thanks|edit|نہیں|جی نہیں)$/i;

export function createGuidedFiling(submit, getSample) {
  const speech = createReceiptSpeech(byId("guided-speech-notice"), byId("guided-transcript"));
  const draft = byId("guided-text");
  const question = byId("guided-question");
  const feedback = byId("guided-feedback");
  let language = "en";
  let step = 0;
  let category;
  let finished = false;

  function handleVoice(transcript) {
    const answer = transcript.toLowerCase().trim().replace(/[.!?؟۔]+$/u, "").trim();
    const copy = messages[language];
    if (step === 1) {
      const selected = Object.keys(matchers).find(key => matchers[key].test(answer));
      if (selected) choose(selected);
      else feedback.textContent = copy.guidedTryCategory;
    } else if (step === 2) {
      draft.value = transcript.slice(0, 3000);
      review();
    } else if (step === 3) {
      if (yes.test(answer)) confirm();
      else if (no.test(answer)) go(2);
      else feedback.textContent = copy.guidedTryYes;
    }
  }

  const dictation = createDictation({
    panel: byId("guided-voice"), button: byId("guided-mic"), label: byId("guided-mic-label"),
    status: byId("guided-voice-status"), draft, onTranscript: handleVoice, idleKey: "guidedAnswer"
  });

  function render() {
    const copy = messages[language];
    byId("guided-intro").hidden = step !== 0;
    byId("guided-flow").hidden = step === 0;
    byId("guided-categories").hidden = step !== 1;
    byId("guided-description").hidden = step !== 2;
    byId("guided-confirm").hidden = step !== 3;
    byId("guided-back").hidden = step !== 2;
    byId("guided-voice").hidden = category === "safety";
    byId("guided-mic-note").hidden = category === "safety";
    byId("safe-guided").hidden = category !== "safety";
    if (step) question.textContent = copy[["", "guidedCategory", "guidedDescription", "guidedConfirm"][step]];
    if (step === 3) byId("guided-summary").textContent = copy[category] + " · " + draft.value.trim();
    dictation.render(language, copy);
  }

  function sayPrompt() {
    const copy = messages[language];
    const summary = step === 3 ? copy.guidedReadback + ": " +
      (category === "safety" ? copy.safeShared : byId("guided-summary").textContent) + ". " : "";
    speech.playText(summary + question.textContent, language);
  }

  function go(nextStep) {
    dictation.reset();
    speech.clear();
    feedback.textContent = "";
    step = nextStep;
    render();
    if (step) {
      question.focus();
      sayPrompt();
    }
  }

  function choose(value) { category = value; go(2); }
  function review() {
    if (!draft.value.trim()) {
      feedback.textContent = messages[language].guidedRequired;
      draft.focus();
      return;
    }
    go(3);
  }

  function confirm() {
    if (step !== 3 || finished) return;
    finished = true;
    const complaint = draft.value.trim();
    speech.clear();
    dictation.reset();
    submit(category, complaint);
  }

  byId("guided-start").addEventListener("click", () => go(1));
  byId("guided-start-urdu").addEventListener("click", () => {
    document.querySelector('[name="language"][value="ur"]').click();
    go(1);
  });
  byId("guided-read").addEventListener("click", sayPrompt);
  byId("guided-mic").addEventListener("click", () => speech.clear(), { capture: true });
  for (const choice of document.querySelectorAll("[data-guide-choice]")) {
    choice.addEventListener("click", () => choose(choice.dataset.guideChoice));
  }
  byId("guided-review").addEventListener("click", review);
  byId("guided-example").addEventListener("click", () => {
    draft.value = getSample(category, language);
    review();
  });
  byId("guided-yes").addEventListener("click", confirm);
  byId("guided-no").addEventListener("click", () => go(2));
  byId("guided-back").addEventListener("click", () => { category = undefined; go(1); });

  function reset() {
    if (!step) return;
    dictation.reset();
    speech.clear();
    draft.value = "";
    category = undefined;
    feedback.textContent = "";
    finished = false;
    step = 0;
    render();
  }

  addEventListener("hashchange", () => {
    if (location.hash !== "#guided") reset();
  });

  return {
    reset,
    render(nextLanguage) {
      if (nextLanguage !== language && step) speech.clear();
      language = nextLanguage;
      render();
    }
  };
}
