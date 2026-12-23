import { messages } from "./i18n.js";
import { routes } from "./routing.js";
import { ticketStatus } from "./tickets.js";

export function createSite(store, monitor, stopDictation) {
  const pages = [...document.querySelectorAll("[data-page]")];
  const nav = document.querySelectorAll("[data-nav]");
  const mobile = document.querySelector("#mobile-nav");
  const access = document.querySelector("#access-menu");
  let language = "en";
  let current;
  let requestedFocus;
  let queueKey;

  function render() {
    const tickets = store.list();
    const counts = { total: tickets.length, active: 0, overdue: 0, resolved: 0, pending: 0 };
    for (const ticket of tickets) counts[ticketStatus(ticket)]++;
    for (const node of document.querySelectorAll("[data-home-count]")) {
      const value = String(counts[node.dataset.homeCount]);
      if (node.textContent !== value) node.textContent = value;
    }
    const key = JSON.stringify([language, tickets.map(ticket => [ticket.id, ticket.category, ticketStatus(ticket)])]);
    if (key === queueKey) return;
    queueKey = key;
    const copy = messages[language];
    for (const type of ["department", "authority"]) {
      const target = document.querySelector("#" + type + "-queue");
      const shown = type === "authority"
        ? tickets.filter(ticket => ticketStatus(ticket) === "overdue") : tickets;
      if (!shown.length) {
        target.textContent = copy.noQueue;
        continue;
      }
      const list = document.createElement("ul");
      list.className = "queue-list";
      for (const ticket of shown) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        const id = document.createElement("bdi");
        id.dir = "ltr";
        id.textContent = ticket.id;
        a.href = "#track/" + ticket.id;
        a.className = "recent-ticket";
        a.append(id, " ", routes[ticket.category][language].department, " · ", copy[ticketStatus(ticket)]);
        li.append(a);
        list.append(li);
      }
      target.replaceChildren(list);
    }
  }

  function route() {
    let [page, trackingId] = location.hash.slice(1).split("/");
    if (page === "filing") page = "file";
    if (page === "tracking") page = "track";
    if (!pages.some(section => section.dataset.page === page)) page = "home";
    const changed = page !== current;
    if (current === "file" && page !== "file") stopDictation();
    for (const section of pages) section.hidden = section.dataset.page !== page;
    for (const link of nav) {
      if (link.dataset.nav === page) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    mobile.open = false;
    if (changed && current) {
      window.scrollTo(0, 0);
      const title = pages.find(section => section.dataset.page === page).querySelector("h1,h2");
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    current = page;
    if (trackingId && page === "track" && store.get(trackingId)) monitor.open(store.get(trackingId));
    if (requestedFocus && page === "file") {
      document.querySelector(requestedFocus)?.focus();
      requestedFocus = undefined;
    }
    render();
  }

  for (const link of document.querySelectorAll("[data-home-category]")) {
    link.addEventListener("click", () => {
      const category = link.dataset.homeCategory;
      requestedFocus = '[data-category="' + category + '"]';
      document.querySelector(requestedFocus).click();
    });
  }
  document.querySelector("[data-focus-voice]").addEventListener("click", () => { requestedFocus = "#speak"; });
  for (const details of [mobile, access]) {
    details.addEventListener("toggle", () => {
      if (details.open) (details === mobile ? access : mobile).open = false;
    });
    details.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary").focus();
    });
  }
  addEventListener("hashchange", route);
  setInterval(render, 1000);
  route();
  return { render(nextLanguage) { language = nextLanguage; render(); } };
}
