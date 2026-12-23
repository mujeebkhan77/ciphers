import { messages } from "./i18n.js";
import { defaults, loadPreferences, savePreferences, textScale } from "./preferences.js";

const root = document.documentElement;
const translatedText = document.querySelectorAll("[data-text]");
const languages = document.querySelectorAll('input[name="language"]');
const smallerText = document.querySelector("#smaller-text");
const normalText = document.querySelector("#normal-text");
const largerText = document.querySelector("#larger-text");
const scaleValue = document.querySelector("#text-scale bdi");
const contrast = document.querySelector(".contrast-toggle");
const contrastState = contrast.querySelector(".toggle-state");
const reduceMotionBtn = document.querySelector("#reduce-motion");
const reduceMotionState = reduceMotionBtn?.querySelector(".toggle-state");
const resetSettingsBtn = document.querySelector("#reset-settings");
const storageStatus = document.querySelector("#storage-status");

const quickLang = document.querySelector("#quick-lang");
const quickLangLabel = quickLang?.querySelector(".quick-lang-label");
const quickSmaller = document.querySelector("#quick-smaller");
const quickLarger = document.querySelector("#quick-larger");
const quickContrast = document.querySelector("#quick-contrast");

const menuToggle = document.querySelector("#menu-toggle");
const primaryNav = document.querySelector("#primary-nav");

const categoryCards = document.querySelectorAll(".category-card");
const selectionBar = document.querySelector("#category-selection-bar");
const selectedCategoryName = document.querySelector("#selected-category-name");

let { preferences, storageAvailable } = loadPreferences();
let selectedCategory = null;

const categoryTextKey = {
  water: "catWaterTitle",
  electricity: "catElectricityTitle",
  healthcare: "catHealthcareTitle",
  sanitation: "catSanitationTitle",
  safety: "catSafetyTitle",
  other: "catOtherTitle"
};

function renderSelectedCategory() {
  if (!selectionBar || !selectedCategoryName) return;
  if (!selectedCategory) {
    selectionBar.hidden = true;
    return;
  }
  const copy = messages[preferences.language];
  const key = categoryTextKey[selectedCategory];
  selectedCategoryName.textContent = key ? copy[key] : selectedCategory;
  selectionBar.hidden = false;
}

function renderPreferences() {
  const copy = messages[preferences.language];

  root.lang = preferences.language;
  root.dir = preferences.language === "ur" ? "rtl" : "ltr";
  root.style.fontSize = `${preferences.scale}%`;
  root.dataset.contrast = preferences.contrast ? "high" : "standard";
  root.dataset.motion = preferences.reducedMotion ? "reduce" : "full";
  document.title = copy.title;

  for (const element of translatedText) {
    const translation = copy[element.dataset.text];
    if (translation !== undefined && element.textContent !== translation) {
      element.textContent = translation;
    }
  }

  for (const language of languages) {
    language.checked = preferences.language === language.value;
  }

  if (quickLangLabel) {
    quickLangLabel.textContent = preferences.language === "ur" ? "EN" : "اردو";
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

  contrast.setAttribute("aria-pressed", String(preferences.contrast));
  contrastState.textContent = preferences.contrast ? copy.on : copy.off;
  if (quickContrast) {
    quickContrast.setAttribute("aria-pressed", String(preferences.contrast));
  }

  if (reduceMotionBtn && reduceMotionState) {
    reduceMotionBtn.setAttribute("aria-pressed", String(preferences.reducedMotion));
    reduceMotionState.textContent = preferences.reducedMotion ? copy.on : copy.off;
  }

  const storageMessage = storageAvailable ? "" : copy.storageUnavailable;
  if (storageStatus.textContent !== storageMessage) storageStatus.textContent = storageMessage;

  renderSelectedCategory();
}

function updatePreference(name, value) {
  preferences[name] = value;
  storageAvailable = savePreferences(preferences);
  renderPreferences();
}

for (const language of languages) {
  language.addEventListener("change", () => updatePreference("language", language.value));
}

if (quickLang) {
  quickLang.addEventListener("click", () => {
    updatePreference("language", preferences.language === "ur" ? "en" : "ur");
  });
}

function decreaseScale() {
  updatePreference("scale", Math.max(textScale.min, preferences.scale - textScale.step));
}

function increaseScale() {
  updatePreference("scale", Math.min(textScale.max, preferences.scale + textScale.step));
}

smallerText.addEventListener("click", decreaseScale);
normalText.addEventListener("click", () => updatePreference("scale", textScale.normal));
largerText.addEventListener("click", increaseScale);

if (quickSmaller) quickSmaller.addEventListener("click", decreaseScale);
if (quickLarger) quickLarger.addEventListener("click", increaseScale);

contrast.addEventListener("click", () => updatePreference("contrast", !preferences.contrast));
if (quickContrast) {
  quickContrast.addEventListener("click", () => updatePreference("contrast", !preferences.contrast));
}

if (reduceMotionBtn) {
  reduceMotionBtn.addEventListener("click", () => {
    updatePreference("reducedMotion", !preferences.reducedMotion);
  });
}

if (resetSettingsBtn) {
  resetSettingsBtn.addEventListener("click", () => {
    preferences = { ...defaults };
    storageAvailable = savePreferences(preferences);
    renderPreferences();
  });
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

for (const card of categoryCards) {
  card.addEventListener("click", () => {
    const category = card.dataset.category;
    selectedCategory = selectedCategory === category ? null : category;
    for (const item of categoryCards) {
      item.setAttribute("aria-pressed", String(item.dataset.category === selectedCategory));
    }
    renderSelectedCategory();
  });
}

renderPreferences();
