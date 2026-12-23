import { createEscalationSlip } from "./escalation-slip.js";
import { messages } from "./i18n.js";
import { routes } from "./routing.js";
import { effectiveDeadline, historyLabels, ticketStatus } from "./tickets.js";
import { createReceiptSpeech } from "./receipt-speech.js";

const byId = id => document.getElementById(id);
function iconFor(category) {
  const icon = document.querySelector('[data-category="' + category + '"] svg').cloneNode(true);
  icon.removeAttribute("hidden");
  return icon;
}
const statuses = ["active", "overdue", "pending", "resolved"];

function badge(element, status, copy) {
  element.dataset.status = status;
  element.textContent = (status === "overdue" ? "⚠ " : "") + copy[status];
}

function duration(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
}

export function createMonitor(store) {
  const card = byId("tracking-card");
  const query = byId("tracking-id");
  const live = byId("tracking-transition");
  const speech = createReceiptSpeech(byId("tracking-speech-notice"), byId("tracking-transcript"));
  const slip = createEscalationSlip(store, refresh);
  let language = "en";
  let selected;
  let unknown = false;
  let previousStatus;
  let signature;
  let filter = "all";
  const filterChips = document.querySelectorAll("[data-filter]");

  function open(ticket) {
    selected = ticket.id;
    byId("note-text").value = "";
    byId("note-error").textContent = "";
    slip.close();
    query.value = ticket.id;
    unknown = false;
    previousStatus = undefined;
    live.textContent = "";
    speech.clear();
    refresh();
    card.focus();
  }

  function renderList(tickets, copy, now) {
    const list = byId("ticket-list");
    list.replaceChildren();
    byId("empty-tickets").hidden = tickets.length > 0;
    byId("empty-tickets").textContent = copy.noMatches;
    for (const ticket of tickets) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recent-ticket";
      button.dataset.ticket = ticket.id;
      const id = document.createElement("bdi");
      id.dir = "ltr";
      id.textContent = ticket.id;
      const title = document.createElement("span");
      title.textContent = copy[ticket.category] + " · " + routes[ticket.category][language].department +
        (ticket.demo ? " · " + copy.fictional : "");
      const label = document.createElement("span");
      label.className = "ticket-badge";
      badge(label, ticketStatus(ticket, now), copy);
      button.append(iconFor(ticket.category), id, title, label);
      button.addEventListener("click", () => open(ticket));
      item.append(button);
      list.append(item);
    }
  }

  function paintHistory(ticket, copy, formatter) {
    const fragment = document.createDocumentFragment();
    for (const event of [...ticket.history].sort((a, b) => a.at - b.at)) {
      if (!Object.hasOwn(historyLabels, event.type) || !Number.isFinite(event.at)) continue;
      const li = document.createElement("li");
      const label = document.createElement("strong");
      const time = document.createElement("time");
      time.dateTime = new Date(event.at).toISOString();
      time.dir = "ltr";
      time.textContent = formatter.format(event.at);
      label.textContent = copy[historyLabels[event.type]];
      li.append(label, time);
      if (event.note) {
        const note = document.createElement("p");
        note.dir = "auto";
        note.className = "audit-note";
        note.textContent = event.note ?? "";
        li.append(note);
      }
      fragment.append(li);
    }
    byId("ticket-history").replaceChildren(fragment);
  }

  function matchesSearch(ticket, term, category) {
    if (category && category !== ticket.category) return false;
    const route = routes[ticket.category];
    return [ticket.id, ticket.description, ticket.area, ticket.demoText?.ur, route.en.department, route.ur.department]
      .some(field => typeof field === "string" && field.toLowerCase().includes(term));
  }

  function refresh() {
    const copy = messages[language];
    const now = Date.now();
    store.recordExpiries(now);
    const tickets = store.list();
    const totals = Object.fromEntries(statuses.map(status => [status, 0]));
    for (const ticket of tickets) totals[ticketStatus(ticket, now)]++;
    for (const [key, count] of Object.entries({ total: tickets.length, ...totals })) {
      const target = byId("count-" + key);
      if (target && target.textContent !== String(count)) target.textContent = count;
    }
    const term = byId("ticket-search").value.trim().toLowerCase();
    const category = byId("ticket-category").value;
    const candidates = tickets.filter(ticket => matchesSearch(ticket, term, category));
    const counts = { all: candidates.length, active: 0, overdue: 0, pending: 0, resolved: 0 };
    for (const ticket of candidates) counts[ticketStatus(ticket, now)]++;
    for (const chip of filterChips) {
      const count = chip.querySelector("[data-filter-count]");
      const value = String(counts[chip.dataset.filter]);
      if (count.textContent !== value) count.textContent = value;
    }
    const visible = filter === "all" ? candidates : candidates.filter(ticket => ticketStatus(ticket, now) === filter);
    const nextSignature = JSON.stringify([language, visible.map(ticket => [ticket.id, ticketStatus(ticket, now)])]);
    if (nextSignature !== signature) {
      const focused = document.activeElement?.dataset.ticket;
      renderList(visible, copy, now);
      if (focused) [...byId("ticket-list").querySelectorAll("button")].find(button => button.dataset.ticket === focused)?.focus();
      signature = nextSignature;
    }
    byId("monitor-storage").hidden = store.available;
    const lookupError = unknown ? copy.unknownTicket : "";
    if (byId("tracking-error").textContent !== lookupError) byId("tracking-error").textContent = lookupError;
    query.setAttribute("aria-invalid", String(unknown));
    const ticket = store.get(selected);
    card.hidden = !ticket;
    if (!ticket) {
      slip.close();
      return;
    }
    const status = ticketStatus(ticket, now);
    const deadline = effectiveDeadline(ticket);
    if (status !== "overdue" && slip.isOpen) slip.close();
    if (previousStatus && previousStatus !== status && status === "overdue") live.textContent = copy.nowOverdue;
    const paint = previousStatus !== status || card.dataset.ticket !== ticket.id ||
      card.dataset.language !== language || card.dataset.deadline !== String(deadline) ||
      card.dataset.history !== String(ticket.history.length);
    previousStatus = status;
    if (paint) {
      card.dataset.ticket = ticket.id;
      card.dataset.language = language;
      card.dataset.deadline = deadline;
      card.dataset.history = ticket.history.length;
      const route = routes[ticket.category][language];
      const formatter = new Intl.DateTimeFormat(language === "ur" ? "ur-PK" : "en-PK", {
        dateStyle: "medium", timeStyle: "long"
      });
      const fields = {
        id: ticket.id, category: copy[ticket.category], department: route.department, office: route.office,
        authority: route.escalation, created: formatter.format(ticket.created), deadline: formatter.format(deadline),
        complaint: ticket.privateReport ? copy.safeShared : ticket.demoText?.[language] ?? ticket.description ?? ""
      };
      for (const [key, value] of Object.entries(fields)) byId("tracked-" + key).textContent = value;
      byId("tracked-icon").replaceChildren(iconFor(ticket.category));
      byId("tracked-demo").hidden = !ticket.demo;
      byId("simulation-note").hidden = !ticket.simulatedDeadline;
      byId("mark-ready").hidden = status !== "active";
      byId("confirm-resolved").hidden = status !== "pending";
      byId("reopen-ticket").hidden = status !== "resolved" && status !== "pending";
      byId("reopen-label").textContent = status === "resolved" ? copy.reopenResolved : copy.reopenAction;
      byId("open-slip").hidden = status !== "overdue";
      byId("note-form").hidden = status === "resolved" || ticket.privateReport === true;
      byId("safe-tracking").hidden = !ticket.privateReport;
      paintHistory(ticket, copy, formatter);
      badge(byId("tracked-badge"), status, copy);
      byId("simulate-overdue").hidden = status !== "active";
      const stepIndex = status === "resolved" ? 3 : status === "active" ? 1 : 2;
      const steps = byId("tracking-steps").children;
      steps[2].textContent = status === "overdue" ? copy.overdue : copy.pending;
      [...steps].forEach((step, index) => {
        if (index === stepIndex) step.setAttribute("aria-current", "step");
        else step.removeAttribute("aria-current");
      });
    }
    const clock = byId("tracking-clock");
    clock.hidden = status !== "active";
    if (status === "active") {
      const remaining = duration(deadline - now);
      if (byId("tracking-countdown").textContent !== remaining) byId("tracking-countdown").textContent = remaining;
    }
  }

  byId("tracking-form").addEventListener("submit", event => {
    event.preventDefault();
    const ticket = store.get(query.value.trim().toUpperCase());
    if (ticket) return open(ticket);
    selected = undefined;
    unknown = true;
    live.textContent = "";
    speech.clear();
    refresh();
    query.focus();
  });
  byId("open-slip").addEventListener("click", () => slip.open(selected));

  const actionButtons = {
    "simulate-overdue": "simulate", "mark-ready": "ready",
    "confirm-resolved": "confirmed", "reopen-ticket": "reopened"
  };
  for (const [id, action] of Object.entries(actionButtons)) {
    byId(id).addEventListener("click", () => {
      if (!store.act(selected, action)) return;
      speech.clear();
      if (action !== "simulate") {
        const copy = messages[language];
        live.textContent = copy[{ ready: "eventReady", confirmed: "eventConfirmed", reopened: "eventReopened" }[action]];
      }
      refresh();
      card.focus();
    });
  }
  for (const chip of filterChips) {
    chip.addEventListener("click", () => {
      filter = chip.dataset.filter;
      for (const choice of filterChips) choice.setAttribute("aria-pressed", String(choice === chip));
      refresh();
    });
  }
  byId("ticket-search").addEventListener("input", refresh);
  byId("ticket-category").addEventListener("change", refresh);
  byId("note-text").addEventListener("input", () => { byId("note-error").textContent = ""; });
  byId("note-form").addEventListener("submit", event => {
    event.preventDefault();
    const field = byId("note-text");
    if (!field.value.trim()) {
      byId("note-error").textContent = messages[language].noteEmpty;
      field.focus();
      return;
    }
    if (store.act(selected, "note", field.value)) {
      field.value = "";
      byId("note-error").textContent = "";
      live.textContent = messages[language].eventNote;
      refresh();
    }
  });
  byId("reset-demo").addEventListener("click", () => {
    slip.close();
    store.resetDemo();
    live.textContent = "";
    previousStatus = undefined;
    card.dataset.history = "";
    speech.clear();
    refresh();
    byId("reset-feedback").textContent = messages[language].demoReset;
  });
  for (const lang of ["ur", "en"]) {
    byId("status-" + lang).addEventListener("click", () => {
      const ticket = store.get(selected);
      if (ticket) speech.play(ticket, lang, ticketStatus(ticket));
    });
  }
  setInterval(refresh, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

  return {
    open,
    render(nextLanguage) {
      if (language !== nextLanguage) {
        speech.clear();
        live.textContent = "";
      }
      language = nextLanguage;
      slip.render(language);
      refresh();
    },
    refresh
  };
}
