import { messages } from "./i18n.js";
import { routes } from "./routing.js";
import { effectiveDeadline, historyLabels } from "./tickets.js";
import { createReceiptSpeech, spokenTrackingId } from "./receipt-speech.js";

const byId = id => document.getElementById(id);

function elapsed(ms, locale) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const units = [
    [Math.floor(seconds / 86400), "day"], [Math.floor(seconds / 3600) % 24, "hour"],
    [Math.floor(seconds / 60) % 60, "minute"], [seconds % 60, "second"]
  ];
  const parts = units.filter(([value]) => value).map(([value, unit]) =>
    new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(value));
  return parts.length ? new Intl.ListFormat(locale).format(parts)
    : locale === "ur-PK" ? "ایک سیکنڈ سے کم" : "less than one second";
}

function slipData(ticket, language, generatedAt) {
  const copy = messages[language];
  const route = routes[ticket.category][language];
  const locale = language === "ur" ? "ur-PK" : "en-PK";
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "long" });
  const deadline = effectiveDeadline(ticket);
  const summary = (ticket.privateReport ? copy.safeShared : ticket.demoText?.[language] ?? ticket.description ?? "").trim().replace(/\s+/g, " ");
  const excerpt = [...ticket.history].filter(event => Object.hasOwn(historyLabels, event.type) && Number.isFinite(event.at))
    .sort((a, b) => a.at - b.at).slice(-6);
  return {
    fields: [
      ["trackingId", ticket.id, "ltr"], ["category", copy[ticket.category]],
      ["department", route.department], ["office", route.office],
      ["slipSummary", summary.length > 500 ? summary.slice(0, 500).trimEnd() + "…" : summary, "auto"],
      ["createdAt", formatter.format(ticket.created), "ltr"],
      ["missedDeadline", formatter.format(deadline), "ltr"],
      ...(ticket.simulatedDeadline ? [["originalDeadlineLabel", formatter.format(ticket.deadline), "ltr"]] : []),
      ["overdueDuration", elapsed(generatedAt - deadline, locale)],
      ["slipGeneratedAt", formatter.format(generatedAt), "ltr"],
      ["escalation", route.escalation]
    ],
    timeline: excerpt.map(event => ({
      label: copy[historyLabels[event.type]], datetime: new Date(event.at).toISOString(),
      date: formatter.format(event.at)
    }))
  };
}

function formatLines(ticket, language, snapshot, spoken = false) {
  const copy = messages[language];
  const { fields, timeline } = slipData(ticket, language, snapshot);
  return [
    copy.slipTitle, copy.slipLocal, ...(ticket.simulatedDeadline ? [copy.simulation] : []), "",
    ...fields.map(([key, value]) => copy[key] + ": " +
      (spoken && key === "trackingId" ? spokenTrackingId(ticket.id, language) : value)),
    "", copy.slipTimeline, ...timeline.map(event => event.label + " · " + event.date)
  ];
}

export function createEscalationSlip(store, refresh) {
  const panel = byId("escalation-slip");
  const trigger = byId("open-slip");
  const body = byId("slip-body");
  const status = byId("slip-status");
  const speech = createReceiptSpeech(byId("slip-speech-notice"), byId("slip-transcript"));
  let ticketId;
  let generatedAt;
  let language = "en";

  function close(restoreFocus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    ticketId = undefined;
    trigger.setAttribute("aria-expanded", "false");
    speech.clear();
    status.textContent = "";
    if (restoreFocus) trigger.focus();
  }

  function render(nextLanguage) {
    if (language !== nextLanguage) {
      if (!panel.hidden) speech.clear();
      status.textContent = "";
      language = nextLanguage;
    }
    const ticket = store.get(ticketId);
    if (!ticket || panel.hidden) return;
    const copy = messages[language];
    const { fields, timeline } = slipData(ticket, language, generatedAt);
    byId("slip-simulation").hidden = !ticket.simulatedDeadline;
    const details = document.createDocumentFragment();
    for (const [key, value, direction] of fields) {
      const row = document.createElement("div");
      const name = document.createElement("dt");
      const content = document.createElement("dd");
      name.textContent = copy[key];
      content.textContent = value;
      if (direction) content.dir = direction;
      row.append(name, content);
      details.append(row);
    }
    byId("slip-fields").replaceChildren(details);
    const history = document.createDocumentFragment();
    for (const event of timeline) {
      const item = document.createElement("li");
      const time = document.createElement("time");
      time.dir = "ltr";
      time.dateTime = event.datetime;
      time.textContent = event.date;
      item.append(event.label, " ", time);
      history.append(item);
    }
    byId("slip-history").replaceChildren(history);
  }

  byId("close-slip").addEventListener("click", () => close(true));
  byId("copy-slip").addEventListener("click", async () => {
    const ticket = store.get(ticketId);
    if (!ticket) return;
    const snapshot = generatedAt;
    const text = formatLines(ticket, language, snapshot).join("\n");
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch { /* Select the slip below if the Clipboard API is unavailable. */ }
    if (ticketId !== ticket.id || snapshot !== generatedAt) return;
    status.textContent = messages[language][copied ? "slipCopied" : "slipCopyFallback"];
    if (!copied) {
      body.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(body);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  });
  byId("print-slip").addEventListener("click", () => window.print());
  for (const lang of ["ur", "en"]) {
    byId("slip-listen-" + lang).addEventListener("click", () => {
      const ticket = store.get(ticketId);
      if (ticket) speech.playText(formatLines(ticket, lang, generatedAt, true).filter(Boolean).join(lang === "ur" ? "۔ " : ". "), lang);
    });
  }

  return {
    close,
    render,
    get isOpen() { return !panel.hidden; },
    open(id) {
      if (ticketId === id && !panel.hidden) {
        panel.focus();
        return;
      }
      const now = Date.now();
      if (!store.act(id, "escalated", undefined, now)) return;
      ticketId = id;
      generatedAt = now;
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      render(language);
      refresh();
      panel.focus();
    }
  };
}
