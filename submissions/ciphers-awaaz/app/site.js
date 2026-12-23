import { createDesk } from "./desk.js";
import { messages } from "./i18n.js";
import { ticketStatus } from "./tickets.js";

export function createSite(store, monitor, stopDictation) {
  const pages = [...document.querySelectorAll("[data-page]")];
  const nav = document.querySelectorAll("[data-nav]");
  const mobile = document.querySelector("#mobile-nav");
  const access = document.querySelector("#access-menu");
  let language = "en";
  let current;
  let requestedFocus;
  const desks = ["department", "authority"].map(type => createDesk(store, type));

  function render() {
    const tickets = store.list();
    const counts = { total: tickets.length, active: 0, overdue: 0, resolved: 0, pending: 0 };
    for (const ticket of tickets) counts[ticketStatus(ticket)]++;
    for (const node of document.querySelectorAll("[data-home-count]")) {
      const value = String(counts[node.dataset.homeCount]);
      if (node.textContent !== value) node.textContent = value;
    }
    for (const desk of desks) desk.render(language);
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

  // An unchanged hash won't fire hashchange when returning from the footer.
  for (const link of document.querySelectorAll('.site-footer a, a[href="#home"]')) {
    link.addEventListener("click", event => {
      if (link.hash !== "#" + current || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      mobile.open = false;
      document.querySelector("#main").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  for (const link of document.querySelectorAll("[data-home-category]")) {
    link.addEventListener("click", () => {
      const category = link.dataset.homeCategory;
      requestedFocus = '[data-category="' + category + '"]';
      document.querySelector(requestedFocus).click();
    });
  }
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
  const alias = document.querySelector("#demo-alias");
  const profileStatus = document.querySelector("#profile-status");
  try { alias.value = sessionStorage.getItem("awaaz.demo-alias") ?? ""; }
  catch { /* The field remains usable for this page. */ }
  document.querySelector("#demo-profile").addEventListener("submit", event => {
    event.preventDefault();
    alias.value = alias.value.trim();
    try { sessionStorage.setItem("awaaz.demo-alias", alias.value); }
    catch { /* Demo profile remains in the current page. */ }
    profileStatus.textContent = messages[language][alias.value ? "profileSaved" : "profileCleared"];
  });
  addEventListener("hashchange", route);
  setInterval(render, 1000);
  route();
  return {
    render(nextLanguage) { language = nextLanguage; render(); },
    showReceipt() { requestedFocus = "#receipt"; location.hash = "file"; }
  };
}
