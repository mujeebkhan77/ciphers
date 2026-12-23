import { messages } from "./i18n.js";

const ticketKey = "awaaz.ticket.";

export function connectTickets(store) {
  const status = document.querySelector("#sync-status");
  const origin = new URL(".", document.baseURI);
  const api = name => new URL("api/" + name, origin);
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("awaaz-tickets") : undefined;
  const versions = new Map();
  const pending = new Map();
  let language = "en";
  let mode = "checking";
  let conflict = false;
  let sending = false;
  let snapshotVersion = -1;
  let eventSource;

  function render(nextLanguage = language) {
    language = nextLanguage;
    const key = conflict ? "syncConflict" : mode === "live" ? "syncConnected" : mode === "offline" ? "syncRetry" :
      navigator.onLine ? "syncLocal" : "offlineLocal";
    const text = messages[language][key];
    if (status.textContent !== text) status.textContent = text;
  }

  function setMode(nextMode) {
    mode = nextMode;
    render();
  }

  function localUpdate(ticket, persist) {
    if (mode !== "live") store.receive(ticket, persist);
  }
  channel?.addEventListener("message", event => localUpdate(event.data, true));
  addEventListener("storage", event => {
    if (!event.key?.startsWith(ticketKey) || !event.newValue) return;
    try { localUpdate(JSON.parse(event.newValue), false); }
    catch { /* Ignore an unreadable event. */ }
  });

  store.subscribe(ticket => {
    if (mode === "local") {
      channel?.postMessage(ticket);
      return;
    }
    if (mode === "checking" && ticket.demo) return;
    pending.set(ticket.id, ticket);
    if (mode === "live") flush();
    if (mode === "offline") channel?.postMessage(ticket);
  });

  async function fetchState() {
    const response = await fetch(api("state"), { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
    return response.json();
  }

  function receiveState(snapshot) {
    if (!snapshot || snapshot.version < snapshotVersion) return;
    snapshotVersion = snapshot.version;
    for (const record of snapshot.records) {
      if (pending.has(record.ticket.id) && versions.has(record.ticket.id)) continue;
      const version = versions.get(record.ticket.id) ?? 0;
      if (version > record.revision) continue;
      versions.set(record.ticket.id, record.revision);
      if (!pending.has(record.ticket.id)) store.receive(record.ticket, true);
    }
  }

  async function flush() {
    if (sending || mode !== "live") return;
    sending = true;
    try {
      while (pending.size && mode === "live") {
        const [id, ticket] = pending.entries().next().value;
        const revision = versions.get(id) ?? 0;
        const response = await fetch(api("ticket"), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision, ticket }), signal: AbortSignal.timeout(5000)
        });
        if (!response.ok && response.status !== 409 && response.status !== 400) throw Error("Sync interrupted");
        const entry = await response.json();
        if (response.ok) {
          versions.set(id, entry.revision);
          if (pending.get(id) === ticket) pending.delete(id);
          conflict = false;
        } else {
          pending.delete(id);
          if (entry.current) {
            versions.set(id, entry.current.revision);
            store.receive(entry.current.ticket, true);
          }
          const last = ticket.history.at(-1);
          conflict = !(last?.type === "expired" && entry.current?.ticket.history.some(event =>
            event.type === "expired" && event.at === last.at));
        }
        render();
      }
    } catch {
      setMode("offline");
    } finally {
      sending = false;
    }
  }

  async function reconnect() {
    try {
      const snapshot = await fetchState();
      if (!snapshot) return;
      receiveState(snapshot);
      setMode("live");
      flush();
    } catch {
      setMode("offline");
    }
  }

  async function start() {
    let snapshot;
    try {
      const probe = await fetch(origin, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (probe.headers.get("X-Awaaz-LAN") === "1") snapshot = await fetchState();
    } catch { /* Static hosting doesn't require a working API. */ }
    if (!snapshot) {
      for (const ticket of pending.values()) channel?.postMessage(ticket);
      pending.clear();
      setMode("local");
      return;
    }
    if (!snapshot.records.length) {
      try {
        const response = await fetch(api("bootstrap"), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(store.demoFixtures()), signal: AbortSignal.timeout(5000)
        });
        if (!response.ok) throw Error("Initialization failed");
        snapshot = await response.json();
      } catch {
        setMode("offline");
      }
    }
    receiveState(snapshot);
    setMode("live");
    flush();
    if (typeof EventSource === "function") {
      eventSource = new EventSource(api("events"));
      eventSource.onmessage = event => {
        if (Number(event.data) > snapshotVersion || mode === "offline") reconnect();
      };
      eventSource.onerror = () => setMode("offline");
    }
    setInterval(() => { if (mode === "offline" || !eventSource) reconnect(); }, 4000);
  }

  addEventListener("online", () => render());
  addEventListener("offline", () => render());
  start();
  return { render };
}
