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
const contrast = document.querySelector(".contrast-toggle");
const contrastState = contrast.querySelector(".toggle-state");
const storageStatus = document.querySelector("#storage-status");
const quickLang = document.querySelector("#quick-lang");
const quickLangLabel = quickLang?.querySelector(".quick-lang-label");
const quickSmaller = document.querySelector("#quick-smaller");
const quickLarger = document.querySelector("#quick-larger");
const quickContrast = document.querySelector("#quick-contrast");
const menuToggle = document.querySelector("#menu-toggle");
const primaryNav = document.querySelector("#primary-nav");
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

const filing = createFiling(
  () => router.select(undefined, preferences.language, messages[preferences.language]),
  () => dictation.reset()
);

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
  if (quickSmaller) quickSmaller.disabled = atMinimum;
  if (quickLarger) quickLarger.disabled = atMaximum;

  if (quickLangLabel) {
    quickLangLabel.textContent = preferences.language === "ur" ? "EN" : "اردو";
  }

  contrast.setAttribute("aria-pressed", String(preferences.contrast));
  contrastState.textContent = preferences.contrast ? copy.on : copy.off;
  if (quickContrast) quickContrast.setAttribute("aria-pressed", String(preferences.contrast));

  filing.render(preferences.language);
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

contrast.addEventListener("click", () => updatePreference("contrast", !preferences.contrast));
if (quickLang) {
  quickLang.addEventListener("click", () => {
    updatePreference("language", preferences.language === "ur" ? "en" : "ur");
  });
}
if (quickSmaller) {
  quickSmaller.addEventListener("click", () => {
    updatePreference("scale", Math.max(textScale.min, preferences.scale - textScale.step));
  });
}
if (quickLarger) {
  quickLarger.addEventListener("click", () => {
    updatePreference("scale", Math.min(textScale.max, preferences.scale + textScale.step));
  });
}
if (quickContrast) {
  quickContrast.addEventListener("click", () => updatePreference("contrast", !preferences.contrast));
}
if (menuToggle && primaryNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = primaryNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });
  primaryNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      primaryNav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });
}
renderPreferences();

/* Local-only evidence image preview (USWDS-style file input) */
const dropzone = document.querySelector("#evidence-dropzone");
const evidenceInput = document.querySelector("#evidence-input");
const evidenceList = document.querySelector("#evidence-preview-list");
const evidenceError = document.querySelector("#evidence-error");
const maxBytes = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function handleEvidenceFiles(files) {
  if (!evidenceList || !evidenceError) return;
  evidenceError.textContent = "";
  for (const file of files) {
    if (!allowedTypes.has(file.type)) {
      evidenceError.textContent = `${file.name}: PNG, JPG, or WebP only.`;
      continue;
    }
    if (file.size > maxBytes) {
      evidenceError.textContent = `${file.name}: exceeds 5 MB limit.`;
      continue;
    }
    const item = document.createElement("li");
    item.className = "evidence-item";
    const img = document.createElement("img");
    img.className = "evidence-thumb";
    img.alt = file.name;
    const url = URL.createObjectURL(file);
    img.src = url;
    const meta = document.createElement("div");
    meta.className = "evidence-meta";
    const name = document.createElement("strong");
    name.textContent = file.name;
    const size = document.createElement("span");
    size.textContent = formatBytes(file.size);
    meta.append(name, size);
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "evidence-remove";
    removeBtn.setAttribute("aria-label", `Remove ${file.name}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      URL.revokeObjectURL(url);
      item.remove();
    });
    item.append(img, meta, removeBtn);
    evidenceList.append(item);
  }
}

if (dropzone && evidenceInput) {
  dropzone.addEventListener("click", () => evidenceInput.click());
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      evidenceInput.click();
    }
  });
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-dragover");
    if (event.dataTransfer?.files?.length) handleEvidenceFiles(event.dataTransfer.files);
  });
  evidenceInput.addEventListener("change", () => {
    if (evidenceInput.files?.length) handleEvidenceFiles(evidenceInput.files);
    evidenceInput.value = "";
  });
}
