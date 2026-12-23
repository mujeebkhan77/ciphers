import { messages } from "./i18n.js";
import { loadPreferences, savePreferences, textScale } from "./preferences.js";

const root = document.documentElement;
const translatedText = document.querySelectorAll("[data-text]");
const languages = document.querySelectorAll('input[name="language"]');
const smallerText = document.querySelector("#smaller-text");
const normalText = document.querySelector("#normal-text");
const largerText = document.querySelector("#larger-text");
const scaleValue = document.querySelector("#text-scale bdi");
const contrast = document.querySelector(".contrast-toggle");
const contrastState = contrast.querySelector(".toggle-state");
const storageStatus = document.querySelector("#storage-status");
let { preferences, storageAvailable } = loadPreferences();

function renderPreferences() {
  const copy = messages[preferences.language];

  root.lang = preferences.language;
  root.dir = preferences.language === "ur" ? "rtl" : "ltr";
  root.style.fontSize = `${preferences.scale}%`;
  root.dataset.contrast = preferences.contrast ? "high" : "standard";
  document.title = copy.title;

  for (const element of translatedText) {
    const translation = copy[element.dataset.text];
    if (element.textContent !== translation) element.textContent = translation;
  }

  for (const language of languages) {
    language.checked = preferences.language === language.value;
  }

  const percentage = `${preferences.scale}%`;
  if (scaleValue.textContent !== percentage) scaleValue.textContent = percentage;

  const atMinimum = preferences.scale === textScale.min;
  const atMaximum = preferences.scale === textScale.max;
  if ((atMinimum && document.activeElement === smallerText) ||
      (atMaximum && document.activeElement === largerText)) {
    normalText.focus();
  }
  smallerText.disabled = atMinimum;
  largerText.disabled = atMaximum;

  contrast.setAttribute("aria-pressed", String(preferences.contrast));
  contrastState.textContent = preferences.contrast ? copy.on : copy.off;

  const storageMessage = storageAvailable ? "" : copy.storageUnavailable;
  if (storageStatus.textContent !== storageMessage) storageStatus.textContent = storageMessage;
}

function updatePreference(name, value) {
  preferences[name] = value;
  storageAvailable = savePreferences(preferences);
  renderPreferences();
}

for (const language of languages) {
  language.addEventListener("change", () => updatePreference("language", language.value));
}

smallerText.addEventListener("click", () => {
  updatePreference("scale", Math.max(textScale.min, preferences.scale - textScale.step));
});
normalText.addEventListener("click", () => updatePreference("scale", textScale.normal));
largerText.addEventListener("click", () => {
  updatePreference("scale", Math.min(textScale.max, preferences.scale + textScale.step));
});

contrast.addEventListener("click", () => updatePreference("contrast", !preferences.contrast));
renderPreferences();
