const locales = { en: "en-US", ur: "ur-PK" };
const errors = {
  "not-allowed": "permission",
  "service-not-allowed": "permission",
  "audio-capture": "permission",
  network: "network",
  "language-not-supported": "speechLanguage",
  "language-unavailable": "speechLanguage",
  "no-speech": "noSpeech"
};

export function createDictation({ panel, button, label, status, draft, onTranscript, idleKey = "speak" }) {
  let language;
  let copy;
  let recognition;
  let state = "idle";
  let message;

  function show(nextState, nextMessage) {
    state = nextState;
    message = nextMessage;
    panel.dataset.state = state;
    button.setAttribute("aria-disabled", String(state === "finishing"));
    const buttonText = state === "starting" ? "cancel" : state === "listening" ? "stop" : idleKey;
    label.textContent = copy[buttonText];
    const announcement = message ? copy[message] : "";
    if (status.textContent !== announcement) status.textContent = announcement;
  }

  function abort() {
    if (!recognition) return;
    const active = recognition;
    recognition = undefined;
    try {
      active.abort();
    } catch {
      // The browser may already have ended the recognition session.
    }
  }

  function start() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      show("idle", "unavailable");
      return;
    }

    let session;
    try {
      session = new Recognition();
      recognition = session;
      session.lang = locales[language];
      session.continuous = false;
      session.interimResults = false;
      let receivedText = "";

      session.onstart = () => {
        if (session === recognition) show("listening", "listening");
      };
      session.onresult = (event) => {
        if (session !== recognition) return;
        const phrases = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) phrases.push(result[0].transcript.trim());
        }
        const transcript = phrases.filter(Boolean).join(" ");
        if (!transcript) return;
        const separator = draft.value && !/\s$/.test(draft.value) ? " " : "";
        if (!onTranscript) draft.value = `${draft.value}${separator}${transcript}`.slice(0, draft.maxLength > 0 ? draft.maxLength : 3000);
        receivedText += (receivedText ? " " : "") + transcript;
      };
      session.onerror = (event) => {
        if (session !== recognition) return;
        recognition = undefined;
        show("idle", errors[event.error] || "speechError");
      };
      session.onend = () => {
        if (session !== recognition) return;
        recognition = undefined;
        show("idle", receivedText ? "ready" : "noSpeech");
        if (receivedText && onTranscript) onTranscript(receivedText);
      };

      show("starting", "starting");
      session.start();
    } catch (error) {
      abort();
      const reason = error.name === "NotAllowedError" || error.name === "SecurityError" ? "permission" : "speechError";
      show("idle", reason);
    }
  }

  button.addEventListener("click", () => {
    if (state === "starting") {
      abort();
      show("idle");
    } else if (state === "listening") {
      try {
        show("finishing", "finishing");
        recognition.stop();
      } catch {
        abort();
        show("idle", "speechError");
      }
    } else if (state === "idle") {
      start();
    }
  });

  return {
    reset() {
      abort();
      show("idle");
    },
    render(nextLanguage, nextCopy) {
      copy = nextCopy;
      if (language && language !== nextLanguage && recognition) {
        abort();
        show("idle");
      } else {
        show(state, message);
      }
      language = nextLanguage;
    }
  };
}
