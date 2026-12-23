const storageKey = "awaaz.preferences";
export const textScale = { min: 80, normal: 100, max: 150, step: 10 };
const defaults = { language: "en", scale: textScale.normal, theme: "light", easy: false };
const previousScales = new Map([["small", 90], ["default", 100], ["large", 125]]);

function readTextScale(values) {
  const scale = values?.scale;
  if (Number.isInteger(scale) && scale >= textScale.min && scale <= textScale.max) return scale;
  return previousScales.get(values?.size) ?? textScale.normal;
}

export function loadPreferences() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    return { preferences: { ...defaults }, storageAvailable: false };
  }

  let values;
  try {
    values = JSON.parse(saved);
  } catch {
    values = null;
  }

  return {
    preferences: {
      language: values?.language === "ur" ? "ur" : defaults.language,
      scale: readTextScale(values),
      easy: values?.easy === true,
      theme: ["light", "dark", "high"].includes(values?.theme) ? values.theme : values?.contrast === true ? "high" : defaults.theme
    },
    storageAvailable: true
  };
}

export function savePreferences(preferences) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
