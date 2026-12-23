import { isEvidence } from "./attachment.js";
import { messages } from "./i18n.js";
import { routes } from "./routing.js";
import { ticketStatus } from "./tickets.js";

const states = ["active", "overdue", "pending", "resolved"];

function text(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function csvValue(value) {
  const content = String(value);
  const safe = /^[\s]*[=+\-@\t\r]/.test(content) ? "'" + content : content;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function createDesk(store, type) {
  const section = document.querySelector('[data-page="' + type + '"]');
  const tools = document.querySelector("#" + type + "-tools");
  const host = document.querySelector("#" + type + "-queue");
  const department = type === "department";
  const feedback = document.createElement("p");
  feedback.setAttribute("role", "status");
  let language = "en";
  let category = "";
  let filter = "";
  let selected;
  let signature;
  let shown = [];

  function dropdown(choices, label, value, handle, field) {
    const fieldLabel = text("label", label);
    const select = document.createElement("select");
    select.dataset.deskField = field;
    for (const [key, name] of choices) {
      const option = text("option", name);
      option.value = key;
      select.append(option);
    }
    select.value = value;
    select.addEventListener("change", () => { handle(select.value); signature = ""; render(language); });
    fieldLabel.append(select);
    return fieldLabel;
  }

  function exportCSV() {
    const copy = messages[language];
    const rows = [[copy.trackingId, copy.category, copy.department, copy.deadline]];
    for (const ticket of shown) rows.push([
      ticket.id, copy[ticket.category], routes[ticket.category][language].department, new Date(ticket.deadline).toISOString()
    ]);
    const url = URL.createObjectURL(new Blob(["\uFEFF" + rows.map(row => row.map(csvValue).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const download = document.createElement("a");
    download.href = url;
    download.download = "awaaz-" + type + ".csv";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render(nextLanguage) {
    language = nextLanguage;
    if (section.hidden) return;
    const copy = messages[language];
    const queue = store.list().filter(ticket =>
      (!category || category === ticket.category) && (department || ticketStatus(ticket) === "overdue"));
    shown = queue.filter(ticket => !filter || ticketStatus(ticket) === filter);
    const key = JSON.stringify([language, selected, category, filter, shown.map(ticket => [ticket.id, ticketStatus(ticket), ticket.history.length]), queue.map(ticketStatusSafe)]);
    if (key === signature) return;
    signature = key;
    const savedDraft = host.querySelector("textarea")?.value;
    const activeField = document.activeElement?.dataset.deskField;
    const hadFocus = host.contains(document.activeElement);
    const toolbar = document.createElement("div");
    toolbar.className = "filter-fields";
    toolbar.append(dropdown([["", copy.allCategories], ...Object.keys(routes).map(key => [key, copy[key]])],
      copy.searchCategory, category, value => { category = value; }, "category"));
    if (department) toolbar.append(dropdown([["", copy.deskAll], ...states.map(key => [key, copy[key]])],
      copy.searchStatus, filter, value => { filter = value; }, "status"));
    const download = text("button", copy.deskExport, "desk-button");
    download.type = "button";
    download.addEventListener("click", exportCSV);
    const chart = document.createElement("div");
    chart.className = "desk-chart";
    chart.append(text("strong", copy.deskCharts));
    for (const status of states) {
      const count = queue.filter(ticket => ticketStatus(ticket) === status).length;
      const label = text("label", copy[status] + " · " + count);
      const meter = document.createElement("meter");
      meter.max = Math.max(queue.length, 1);
      meter.value = count;
      label.append(meter);
      chart.append(label);
    }
    tools.replaceChildren(toolbar, chart, download, feedback);
    if (activeField) tools.querySelector('[data-desk-field="' + activeField + '"]')?.focus();

    const list = document.createElement("ul");
    list.className = "queue-list";
    if (!shown.length) {
      host.replaceChildren(text("p", copy.noQueue));
      return;
    }
    for (const ticket of shown) {
      const item = document.createElement("li");
      const id = text("bdi", ticket.id);
      id.dir = "ltr";
      const heading = document.createElement("button");
      heading.type = "button";
      heading.className = "recent-ticket";
      heading.setAttribute("aria-expanded", String(selected === ticket.id));
      heading.append(id, routes[ticket.category][language].department + " · " + copy[ticketStatus(ticket)]);
      heading.addEventListener("click", () => {
        selected = selected === ticket.id ? undefined : ticket.id;
        render(language);
        host.querySelector('[data-desk-id="' + ticket.id + '"] button')?.focus();
      });
      item.dataset.deskId = ticket.id;
      item.append(heading);
      if (selected === ticket.id) item.append(detail(ticket, copy, savedDraft && hadFocus ? savedDraft : ""));
      list.append(item);
    }
    host.replaceChildren(list);
  }

  function ticketStatusSafe(ticket) { return ticketStatus(ticket); }

  function detail(ticket, copy, draft) {
    const panel = document.createElement("div");
    panel.className = "desk-detail";
    const status = ticketStatus(ticket);
    const description = text("p", ticket.privateReport ? copy.safeShared : ticket.demoText?.[language] ?? ticket.description);
    description.dir = "auto";
    const track = text("a", copy.deskTicket);
    track.href = "#track/" + ticket.id;
    panel.append(description, track);
    if (department && !ticket.privateReport && isEvidence(ticket.evidence)) {
      const photo = document.createElement("img");
      photo.alt = copy.photoAlt;
      photo.className = "desk-evidence";
      photo.src = ticket.evidence;
      photo.loading = "lazy";
      panel.append(photo);
    }
    const label = text("label", copy.deskMessage);
    const field = document.createElement("textarea");
    field.maxLength = 240;
    field.rows = 2;
    field.dir = "auto";
    field.value = draft;
    label.append(field);
    const actions = document.createElement("div");
    actions.className = "ticket-actions";
    function action(name, key, needsText = false) {
      const button = text("button", copy[name], "desk-button");
      button.type = "button";
      button.addEventListener("click", () => {
        if (needsText && !field.value.trim()) {
          feedback.textContent = copy.noteEmpty;
          field.focus();
          return;
        }
        feedback.textContent = store.act(ticket.id, key, needsText ? field.value : undefined) ? copy.deskUpdated : copy.deskAlready;
        field.value = "";
        render(language);
        host.querySelector('[data-desk-id="' + ticket.id + '"] button')?.focus();
      });
      actions.append(button);
    }
    if (department && (status === "active" || status === "overdue")) {
      if (!ticket.history.some(event => event.type === "acknowledged")) action("deskAck", "acknowledged");
      if (!ticket.privateReport) action("deskReply", "reply", true);
      action("deskTaken", "actionTaken");
    } else if (!department && status === "overdue" && !ticket.privateReport) action("deskDirective", "directive", true);
    if (actions.childElementCount) {
      if (!ticket.privateReport) panel.append(label);
      panel.append(actions);
    }
    return panel;
  }

  return { render };
}
