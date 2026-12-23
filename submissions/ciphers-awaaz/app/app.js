import { connectTickets } from "./sync.js";
import { createSite } from "./site.js";
import { createTicketStore } from "./tickets.js";
import { createMonitor } from "./monitor.js";
import { createFiling } from "./filing.js";
import { messages } from "./i18n.js";
import { createRoutePreview } from "./routing.js";
import { createDictation } from "./dictation.js";
import { loadPreferences, savePreferences, textScale } from "./preferences.js";

const root = document.documentElement;
const translatedText = document.querySelectorAll("[data-text]");
const languages = document.querySelectorAll('input[name="language"]');
const smallerText = document.querySelector("#smaller-text");
const normalText = document.querySelector("#normal-text");
const largerText = document.querySelector("#larger-text");
const scaleValue = document.querySelector("#text-scale bdi");
const themes = document.querySelectorAll('input[name="theme"]');
const storageStatus = document.querySelector("#storage-status");
const cards = document.querySelectorAll("[data-category]");
const router = createRoutePreview({
  cards,
  empty: document.querySelector("#route-empty"),
  details: document.querySelector("#route-details"),
  status: document.querySelector("#route-status")
});
const dictation = createDictation({
  panel: document.querySelector(".voice"),
  button: document.querySelector("#speak"),
  label: document.querySelector("#speak-label"),
  status: document.querySelector("#voice-status"),
  draft: document.querySelector("#complaint")
});
let { preferences, storageAvailable } = loadPreferences();

const tickets = createTicketStore();
const sync = connectTickets(tickets);
const monitor = createMonitor(tickets);
const filing = createFiling(
  () => router.select(undefined, preferences.language, messages[preferences.language]),
  () => dictation.reset(),
  tickets,
  () => monitor.refresh()
);

const site = createSite(tickets, monitor, () => dictation.reset());

function renderPreferences() {
  const copy = messages[preferences.language];

  root.lang = preferences.language;
  root.dir = preferences.language === "ur" ? "rtl" : "ltr";
  root.style.fontSize = `${preferences.scale}%`;
  root.dataset.theme = preferences.theme;
  root.dataset.contrast = preferences.theme === "high" ? "high" : "standard";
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

  for (const theme of themes) theme.checked = theme.value === preferences.theme;
  site.render(preferences.language);
  sync.render(preferences.language);

  filing.render(preferences.language);
  monitor.render(preferences.language);
  router.render(preferences.language, copy);
  dictation.render(preferences.language, copy);

  const storageMessage = storageAvailable ? "" : copy.storageUnavailable;
  if (storageStatus.textContent !== storageMessage) storageStatus.textContent = storageMessage;
}

function updatePreference(name, value) {
  preferences[name] = value;
  storageAvailable = savePreferences(preferences);
  renderPreferences();
}

for (const card of cards) {
  card.addEventListener("click", () => {
    router.select(card.dataset.category, preferences.language, messages[preferences.language]);
    filing.select(card.dataset.category);
  });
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

for (const theme of themes) theme.addEventListener("change", () => updatePreference("theme", theme.value));
renderPreferences();
