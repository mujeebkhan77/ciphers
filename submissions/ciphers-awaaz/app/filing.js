import { createAttachment } from "./attachment.js";
import { createReceiptSpeech } from "./receipt-speech.js";
import { routes } from "./routing.js";
import { messages } from "./i18n.js";

const samples = {
  "water": [
    "The water tap on Demo Street has been dry since morning.",
    "نمونہ گلی کے نل میں صبح سے پانی نہیں آ رہا۔"
  ],
  "electricity": [
    "The streetlight on Demo Lane is out.",
    "نمونہ گلی کی اسٹریٹ لائٹ بند ہے۔"
  ],
  "hospital": [
    "The sample clinic’s waiting area has no drinking water.",
    "نمونہ کلینک کی انتظار گاہ میں پینے کا پانی نہیں ہے۔"
  ],
  "sanitation": [
    "Waste has collected beside the demo park.",
    "نمونہ پارک کے پاس کچرا جمع ہو گیا ہے۔"
  ],
  "safety": [
    "The sample walkway needs a safe reporting point.",
    "نمونہ راستے پر شکایت درج کرنے کے لیے محفوظ جگہ درکار ہے۔"
  ]
};
export const complaintSample = (category, language) => samples[category]?.[language === "ur" ? 1 : 0] ?? "";
const byId = id => document.getElementById(id);

export function createFiling(resetRoute, stopDictation, store, onTicket) {
  const attachment = createAttachment();
  const draft = byId("complaint");
  const area = byId("area");
  const form = byId("filing-form");
  const receipt = byId("receipt");
  const status = byId("receipt-status");
  const speech = createReceiptSpeech(byId("speech-notice"), byId("speech-transcript"));
  let language = "en";
  let category;
  let issued;
  let temporary = false;
  let errors = [];
  let feedback = "";

  function render() {
    const t = messages[language];
    attachment.render(language);
    document.querySelectorAll(".steps li").forEach((step, index) => {
      const active = index === (issued ? 2 : category ? 1 : 0);
      if (active) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    byId("samples").hidden = !category;
    if (category) byId("sample").textContent = complaintSample(category, language);
    const safety = category === "safety";
    for (const id of ["ordinary-voice", "area", "area-label", "evidence-control"]) byId(id).hidden = safety;
    byId("safe-filing").hidden = !safety;
    form.hidden = Boolean(issued);
    receipt.hidden = !issued;
    byId("validation").textContent = errors.map(key => t[key]).join(" ");
    draft.setAttribute("aria-invalid", String(errors.includes("needText")));
    if (issued) {
      const route = routes[issued.category][language];
      byId("ticket-id").textContent = issued.id;
      byId("issued-department").textContent = route.department;
      byId("issued-office").textContent = route.office;
      byId("issued-deadline").textContent = new Intl.DateTimeFormat(language === "ur" ? "ur-PK" : "en-PK", {
        dateStyle: "medium", timeStyle: "long"
      }).format(issued.deadline);
      byId("ticket-storage").hidden = !temporary;
      status.textContent = feedback ? t[feedback] : "";
    }

  }

  byId("sample").addEventListener("click", () => {
    draft.value = byId("sample").textContent;
    draft.dispatchEvent(new Event("input"));
    draft.focus();
  });
  draft.addEventListener("input", () => {
    if (draft.value.trim() && errors.includes("needText")) {
      errors = errors.filter(key => key !== "needText");
      render();
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (issued) return;
    errors = [];
    if (!category) errors.push("needCategory");
    if (!draft.value.trim()) errors.push("needText");
    if (attachment.busy) errors.push("photoPreparing");
    if (errors.length) {
      render();
      (attachment.busy && category && draft.value.trim() ? byId("evidence-file") : category ? draft : form.querySelector("[data-category]")).focus();
      return;
    }
    stopDictation();
    const created = Date.now();
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const id = "AWZ-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
    issued = { id, category, description: draft.value.trim(), area: area.value.trim(), status: "submitted",
      created, deadline: created + routes[category].hours * 3600000 };
    if (category === "safety") {
      issued.description = messages.en.safeShared;
      issued.area = "";
      issued.privateReport = true;
      draft.value = "";
      area.value = "";
    }
    if (!issued.privateReport && attachment.value) issued.evidence = attachment.value;
    attachment.clear();
    temporary = !store.save(issued);
    onTicket();
    render();
    receipt.focus();
  });

  byId("copy-id").addEventListener("click", async () => {
    const ticket = issued;
    if (!ticket) return;
    let result;
    try { await navigator.clipboard.writeText(ticket.id); result = "copied"; }
    catch { result = "manual"; }
    if (issued === ticket) {
      feedback = result;
      status.textContent = messages[language][result];
    }
  });
  byId("listen-urdu").addEventListener("click", () => { if (issued) speech.play(issued, "ur"); });
  byId("listen-english").addEventListener("click", () => { if (issued) speech.play(issued, "en"); });
  function clearDraft() {
    attachment.clear();
    stopDictation();
    speech.clear();
    issued = undefined;
    category = undefined;
    feedback = "";
    errors = [];
    draft.value = "";
    area.value = "";
    resetRoute();
    render();
  }
  byId("another").addEventListener("click", () => {
    clearDraft();
    form.querySelector("[data-category]").focus();
  });
  return {
    clearDraft,
    select(value) {
      if (value === "safety") {
        stopDictation();
        attachment.clear();
      }
      category = value;
      errors = errors.filter(key => key !== "needCategory");
      render();
    },
    render(nextLanguage) {
      if (language !== nextLanguage) {
        speech.clear();
        feedback = "";
      }
      language = nextLanguage;
      render();
    }
  };
}
