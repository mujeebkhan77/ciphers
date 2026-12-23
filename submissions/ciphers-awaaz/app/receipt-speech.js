import { trackingScript } from "./tracking-speech.js";
import { routes } from "./routing.js";

const locales = { ur: "ur-PK", en: "en-US" };
const urLetters = { M: "ایم", O: "او", A: "اے", B: "بی", C: "سی", D: "ڈی", E: "ای", F: "ایف", W: "ڈبلیو", Z: "زیڈ" };
const urDigits = ["صفر", "ایک", "دو", "تین", "چار", "پانچ", "چھ", "سات", "آٹھ", "نو"];
const notices = {
  ur: {
    missing: "اس وقت آپ کے آلے یا براؤزر میں اردو آواز دستیاب نہیں۔ آپ نیچے متن پڑھ سکتے ہیں یا انگریزی میں سن سکتے ہیں۔",
    ready: "اردو آواز دستیاب ہے۔ سننے کے لیے دوبارہ اردو کا بٹن دبائیں۔",
    failed: "اردو آواز نہیں چل سکی۔ آپ نیچے متن پڑھ سکتے ہیں یا انگریزی میں سن سکتے ہیں۔"
  },
  en: {
    missing: "An English voice is currently unavailable on this device. You can read the text below.",
    ready: "An English voice is now available. Select Listen in English again to play it.",
    failed: "English audio could not play. You can read the text below."
  }
};

export function spokenTrackingId(id, language) {
  const characters = id.replace(/-/g, "").split("");
  return language === "ur"
    ? characters.map(char => urLetters[char] ?? urDigits[char] ?? char).join("، ")
    : characters.join(" ");
}

function spokenConfirmation(ticket, language) {
  const route = routes[ticket.category][language];
  const id = spokenTrackingId(ticket.id, language);
  const deadline = new Intl.DateTimeFormat(locales[language], { dateStyle: "long", timeStyle: "short" })
    .format(ticket.deadline);
  if (language === "ur") {
    return `آپ کی شکایت اس براؤزر میں درج ہو گئی ہے۔ شکایت کا ٹریکنگ نمبر ہے: ${id}۔ اس نمونے میں شکایت ${route.department} کے ${route.office} کو تفویض کی گئی ہے۔ جواب کی فرضی آخری تاریخ اور وقت ہے: ${deadline}۔`;
  }
  return `Your complaint was recorded in this browser. Your tracking ID is ${id}. In this demo, the complaint is routed to ${route.department}, ${route.office}. The demo response deadline is ${deadline}.`;
}

export function createReceiptSpeech(notice, transcript) {
  const synth = window.speechSynthesis;
  let requestedLanguage;
  let waitingForVoice = false;
  let activeSpeech;

  function findVoice(language) {
    const voices = synth?.getVoices() ?? [];
    const tag = voice => voice.lang.toLowerCase().replace(/_/g, "-");
    return voices.find(voice => tag(voice) === locales[language].toLowerCase())
      ?? voices.find(voice => tag(voice).split("-")[0] === language);
  }

  function clear() {
    requestedLanguage = undefined;
    waitingForVoice = false;
    if (activeSpeech) document.body.removeAttribute("data-speaking");
    activeSpeech = undefined;
    synth?.cancel();
    notice.textContent = "";
    transcript.textContent = "";
    transcript.hidden = true;
  }

  function report(key) {
    notice.textContent = notices[requestedLanguage][key];
  }

  synth?.addEventListener("voiceschanged", () => {
    if (waitingForVoice && findVoice(requestedLanguage)) {
      waitingForVoice = false;
      report("ready");
    }
  });
  synth?.getVoices();

  function playText(text, language) {
    clear();
    requestedLanguage = language;
    for (const element of [notice, transcript]) {
      element.lang = language;
      element.dir = language === "ur" ? "rtl" : "ltr";
    }
    transcript.textContent = text;
    transcript.hidden = false;

    const voice = findVoice(language);
    if (!voice || !window.SpeechSynthesisUtterance) {
      waitingForVoice = Boolean(synth && window.SpeechSynthesisUtterance);
      report("missing");
      return;
    }

    const speech = new SpeechSynthesisUtterance(text);
    activeSpeech = speech;
    speech.voice = voice;
    speech.lang = locales[language];
    speech.rate = 0.9;
    speech.onstart = () => { if (activeSpeech === speech) document.body.dataset.speaking = "true"; };
    function finish() {
      if (activeSpeech !== speech) return;
      document.body.removeAttribute("data-speaking");
      activeSpeech = undefined;
    }
    speech.onend = finish;
    speech.onerror = event => {
      if (activeSpeech === speech && !["canceled", "interrupted"].includes(event.error)) report("failed");
      finish();
    };
    synth.speak(speech);
  }

  return {
    clear,
    playText,
    play(ticket, language, status) {
      const text = status ? trackingScript(ticket, language, status, spokenTrackingId(ticket.id, language))
        : spokenConfirmation(ticket, language);
      playText(text, language);
    }
  };
}
