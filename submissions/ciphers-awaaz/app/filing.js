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
const prefix = "awaaz.ticket.";
const byId = id => document.getElementById(id);

function loadTickets() {
  const tickets = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const ticket = JSON.parse(localStorage.getItem(key));
        if (ticket && key === prefix + ticket.id && Object.hasOwn(routes, ticket.category) &&
            Number.isFinite(ticket.deadline) && Number.isFinite(ticket.created)) tickets.push(ticket);
      } catch { /* Skip an unreadable record without affecting other tickets. */ }
    }
  } catch { /* In-memory filing is still available. */ }
  return tickets.sort((a, b) => b.created - a.created);
}

export function createFiling(resetRoute, stopDictation) {
  const tickets = loadTickets();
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
    document.querySelectorAll(".steps li").forEach((step, index) => {
      const active = index === (issued ? 2 : category ? 1 : 0);
      if (active) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    byId("samples").hidden = !category;
    if (category) byId("sample").textContent = samples[category][language === "ur" ? 1 : 0];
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
    byId("empty-tickets").hidden = tickets.length > 0;
    const list = byId("ticket-list");
    list.replaceChildren();
    for (const ticket of tickets) {
      const item = document.createElement("li");
      const id = document.createElement("bdi");
      id.dir = "ltr";
      id.textContent = ticket.id;
      const description = document.createElement("span");
      description.textContent = t[ticket.category] + " · " + routes[ticket.category][language].department;
      const badge = document.createElement("span");
      badge.className = "ticket-badge";
      badge.textContent = t.submitted;
      const icon = document.querySelector('[data-category="' + ticket.category + '"] svg').cloneNode(true);
      item.append(icon, id, description, badge);
      list.append(item);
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
    if (errors.length) {
      render();
      (category ? draft : form.querySelector("[data-category]")).focus();
      return;
    }
    stopDictation();
    const created = Date.now();
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const id = "AWZ-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
    issued = { id, category, description: draft.value.trim(), area: area.value.trim(), status: "submitted",
      created, deadline: created + routes[category].hours * 3600000 };
    temporary = false;
    try { localStorage.setItem(prefix + id, JSON.stringify(issued)); }
    catch { temporary = true; }
    tickets.unshift(issued);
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
  byId("another").addEventListener("click", () => {
    speech.clear();
    issued = undefined;
    category = undefined;
    feedback = "";
    errors = [];
    draft.value = "";
    area.value = "";
    resetRoute();
    render();
    form.querySelector("[data-category]").focus();
  });
  return {
    select(value) {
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
