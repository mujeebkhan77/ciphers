import { messages } from "./i18n.js";

function toDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function compress(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) throw Error("Invalid image");
  let picture;
  let close = () => {};
  try {
    if (typeof createImageBitmap === "function") {
      picture = await createImageBitmap(file);
      close = () => picture.close();
    } else {
      picture = new Image();
      const url = URL.createObjectURL(file);
      close = () => URL.revokeObjectURL(url);
      picture.src = url;
      await picture.decode();
    }
    if (!picture.width || !picture.height || picture.width * picture.height > 40_000_000) throw Error("Large image");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 760 / Math.max(picture.width, picture.height));
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext("2d", { alpha: false }).drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.72));
    if (!blob || blob.type !== "image/webp" || blob.size > 245_000) throw Error("Image too large");
    return toDataURL(blob);
  } finally {
    close();
  }
}

export function isEvidence(value) {
  return typeof value === "string" && /^data:image\/(webp|jpeg);base64,[a-z0-9+/]+={0,2}$/i.test(value)
    && value.length <= 350000;
}

export function createAttachment() {
  const input = document.querySelector("#evidence-file");
  const preview = document.querySelector("#evidence-preview");
  const remove = document.querySelector("#evidence-remove");
  const status = document.querySelector("#evidence-status");
  let language = "en";
  let value;
  let state;
  let generation = 0;

  function render(nextLanguage = language) {
    language = nextLanguage;
    const translated = messages[language];
    const message = state ? translated[state] : "";
    if (status.textContent !== message) status.textContent = message;
    preview.alt = translated.photoAlt;
    preview.hidden = !value;
    remove.hidden = !value && state !== "photoPreparing";
    if (value) preview.setAttribute("src", value);
    else preview.removeAttribute("src");
  }

  function clear() {
    generation++;
    value = undefined;
    state = undefined;
    input.value = "";
    render();
  }

  input.addEventListener("change", async () => {
    const [file] = input.files;
    if (!file) return clear();
    const selected = ++generation;
    value = undefined;
    state = "photoPreparing";
    render();
    let image;
    try { image = await compress(file); }
    catch { /* A failed image never blocks filing without an attachment. */ }
    if (selected !== generation) return;
    value = image;
    state = image ? "photoReady" : "photoInvalid";
    if (!image) input.value = "";
    render();
  });
  remove.addEventListener("click", () => { clear(); input.focus(); });
  return { clear, render, get value() { return value; }, get busy() { return state === "photoPreparing"; } };
}
