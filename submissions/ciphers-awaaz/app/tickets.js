import { routes } from "./routing.js";

const prefix = "awaaz.ticket.";
const seedKey = "awaaz.tracking-demo.v1";
const hour = 3600000;
const demos = [
  ["AWZ-DEMO-01", "water", "submitted", -2, 22, "The tap on fictional Sample Street has been dry today.", "فرضی نمونہ گلی کا نل آج خشک ہے۔"],
  ["AWZ-DEMO-02", "electricity", "submitted", -15, -3, "The streetlight on fictional Sample Lane is out.", "فرضی نمونہ گلی کی اسٹریٹ لائٹ بند ہے۔"],
  ["AWZ-DEMO-03", "sanitation", "pending", -8, 16, "The demo park needs another waste collection.", "نمونہ پارک سے دوبارہ کچرا اٹھانے کی ضرورت ہے۔"],
  ["AWZ-DEMO-04", "hospital", "resolved", -28, -22, "The fictional clinic needed a drinking-water refill.", "فرضی کلینک میں پینے کا پانی دوبارہ بھرنے کی ضرورت تھی۔"]
];

export const historyLabels = {
  filed: "eventFiled", routed: "eventRouted", expired: "eventExpired", simulated: "eventSimulated",
  ready: "eventReady", confirmed: "eventConfirmed", reopened: "eventReopened", note: "eventNote",
  escalated: "eventEscalated", acknowledged: "eventAcknowledged", reply: "eventReply",
  actionTaken: "eventActionTaken", directive: "eventDirective"
};

export function effectiveDeadline(ticket) {
  return ticket.simulatedDeadline ?? ticket.deadline;
}

function initialHistory(ticket) {
  const history = [{ type: "filed", at: ticket.created }, { type: "routed", at: ticket.created }];
  if (ticket.demo && (ticket.status === "pending" || ticket.status === "resolved")) {
    history.push({ type: "ready", at: ticket.created + hour });
    if (ticket.status === "resolved") history.push({ type: "confirmed", at: ticket.created + 2 * hour });
  }
  return history;
}

function normalizeTicket(ticket) {
  const history = Array.isArray(ticket.history) ? ticket.history : initialHistory(ticket);
  if (ticket.simulated && Number.isFinite(ticket.originalDeadline)) {
    const { originalDeadline, simulated, ...record } = ticket;
    return { ...record, deadline: originalDeadline, simulatedDeadline: ticket.deadline,
      history: [...history, { type: "simulated", at: ticket.deadline + 1000 }] };
  }
  return { ...ticket, history };
}

function change(ticket, type, at, fields = {}, note) {
  return { ...ticket, ...fields, history: [...ticket.history, { type, at, ...(note ? { note } : {}) }] };
}

export function ticketStatus(ticket, now = Date.now()) {
  if (ticket.status === "resolved" || ticket.status === "pending") return ticket.status;
  return now > effectiveDeadline(ticket) ? "overdue" : "active";
}

function demoFixtures(now = Date.now()) {
  return demos.map(([id, category, status, created, deadline, en, ur]) => normalizeTicket({
    id, category, status, created: now + created * hour, deadline: now + deadline * hour,
    description: en, demo: true, demoText: { en, ur }
  }));
}

export function createTicketStore() {
  const records = new Map();
  let available = true;
  const subscribers = new Set();

  function save(input, notify = true, persist = true) {
    const ticket = normalizeTicket(input);
    records.set(ticket.id, ticket);
    try {
      if (persist) localStorage.setItem(prefix + ticket.id, JSON.stringify(ticket));
    } catch {
      available = false;
    }
    if (notify) for (const subscriber of subscribers) subscriber(ticket);
    return available;
  }

  let seeded = false;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const ticket = JSON.parse(localStorage.getItem(key));
        if (ticket && key === prefix + ticket.id && /^AWZ-[A-Z0-9-]+$/.test(ticket.id) &&
            Object.hasOwn(routes, ticket.category) && Number.isFinite(ticket.deadline) &&
            Number.isFinite(ticket.created)) {
          const migrated = normalizeTicket(ticket);
          records.set(ticket.id, migrated);
          if (!Array.isArray(ticket.history) || ticket.simulated) save(migrated);
        }
      } catch { /* Skip an unreadable record. */ }
    }
    seeded = localStorage.getItem(seedKey) === "1";
  } catch {
    available = false;
  }
  function seed(reset = false, now = Date.now()) {
    for (const ticket of demoFixtures(now)) {
      if (!reset && records.has(ticket.id)) continue;
      save(ticket);
    }
    if (available) {
      try { localStorage.setItem(seedKey, "1"); }
      catch { available = false; }
    }
  }

  if (!seeded) seed();

  function recordExpiries(now) {
    for (const ticket of records.values()) {
      if (ticketStatus(ticket, now) !== "overdue" || ticket.simulatedDeadline ||
          ticket.history.some(event => event.type === "expired" && event.at === ticket.deadline)) continue;
      save(change(ticket, "expired", ticket.deadline));
    }
  }

  function act(id, action, note, now = Date.now()) {
    recordExpiries(now);
    const ticket = records.get(id);
    if (!ticket || (ticket.privateReport && ["note", "reply", "directive"].includes(action))) return false;
    const status = ticketStatus(ticket, now);
    let updated;
    if (action === "simulate" && status === "active") {
      updated = change(ticket, "simulated", now, { simulatedDeadline: now - 1 });
    } else if (action === "ready" && status === "active") {
      updated = change(ticket, "ready", now, { status: "pending" });
    } else if (action === "confirmed" && status === "pending") {
      updated = change(ticket, "confirmed", now, { status: "resolved" });
    } else if (action === "reopened" && (status === "pending" || status === "resolved")) {
      updated = change(ticket, "reopened", now, { status: "submitted", simulatedDeadline: undefined });
    } else if (action === "escalated" && status === "overdue") {
      updated = change(ticket, "escalated", now);
    } else if ((status === "active" || status === "overdue") && action === "acknowledged" &&
        !ticket.history.some(event => event.type === "acknowledged")) {
      updated = change(ticket, action, now);
    } else if ((status === "active" || status === "overdue") && action === "reply" && note?.trim()) {
      updated = change(ticket, action, now, {}, note.trim().slice(0, 240));
    } else if ((status === "active" || status === "overdue") && action === "actionTaken") {
      updated = change(ticket, action, now, { status: "pending" });
    } else if (status === "overdue" && action === "directive" && note?.trim()) {
      updated = change(ticket, action, now, {}, note.trim().slice(0, 240));
    } else if (action === "note" && status !== "resolved" && note?.trim()) {
      updated = change(ticket, "note", now, {}, note.trim().slice(0, 240));
    }
    if (!updated) return false;
    save(updated);
    recordExpiries(now);
    return true;
  }

  return {
    save,
    demoFixtures,
    subscribe(listener) { subscribers.add(listener); },
    receive(ticket, persist) {
      if (!ticket || !/^AWZ-[A-Z0-9-]+$/.test(ticket.id) || !Object.hasOwn(routes, ticket.category) ||
          !Number.isFinite(ticket.deadline) || !Number.isFinite(ticket.created)) return;
      const existing = records.get(ticket.id);
      if (existing && JSON.stringify(existing) === JSON.stringify(ticket)) return;
      save(ticket, false, persist);
    },
    act,
    recordExpiries,
    resetDemo: () => seed(true),
    get: id => records.get(id),
    list: () => [...records.values()].sort((a, b) => b.created - a.created),
    get available() { return available; }
  };
}
