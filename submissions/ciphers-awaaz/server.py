"""Optional same-Wi-Fi demo server. Serve only fictional data on a trusted LAN."""
import argparse
import json
import os
import re
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

APP = Path(__file__).resolve().parent / "app"
TICKET_ID = re.compile(r"AWZ-(?:[A-F0-9]{16}|DEMO-0[1-4])\Z")
CATEGORIES = {"water", "electricity", "hospital", "sanitation", "safety"}
EVENTS = {"filed", "routed", "expired", "simulated", "ready", "confirmed", "reopened",
          "note", "escalated", "acknowledged", "reply", "actionTaken", "directive"}
MAX_BODY = 700_000


def timestamp(value):
    return type(value) in (int, float) and 0 <= value <= 253402300799000


def short_text(value, limit):
    return isinstance(value, str) and len(value) <= limit and "\x00" not in value


def valid_ticket(ticket):
    if not isinstance(ticket, dict):
        return False
    allowed = {"id", "category", "description", "area", "status", "created", "deadline",
               "history", "demo", "demoText", "simulatedDeadline", "privateReport", "evidence"}
    if not ticket.keys() <= allowed:
        return False
    identifier = ticket.get("id")
    if not isinstance(identifier, str) or not TICKET_ID.fullmatch(identifier):
        return False
    if not isinstance(ticket.get("category"), str) or ticket["category"] not in CATEGORIES:
        return False
    if ticket.get("status") not in ("submitted", "pending", "resolved"):
        return False
    if not (timestamp(ticket.get("created")) and timestamp(ticket.get("deadline"))):
        return False
    if "simulatedDeadline" in ticket and not timestamp(ticket["simulatedDeadline"]):
        return False
    if not (short_text(ticket.get("description"), 3000) and ticket["description"].strip()
            and short_text(ticket.get("area", ""), 150)):
        return False
    demo = identifier.startswith("AWZ-DEMO-")
    if ticket.get("demo", False) is not demo:
        return False
    if demo:
        versions = ticket.get("demoText")
        if not isinstance(versions, dict) or set(versions) != {"en", "ur"}:
            return False
        if not all(short_text(text, 500) and text.strip() for text in versions.values()):
            return False
    elif "demoText" in ticket:
        return False
    if "privateReport" in ticket and type(ticket["privateReport"]) is not bool:
        return False
    if ticket.get("privateReport") and (
        ticket["category"] != "safety" or "evidence" in ticket or ticket.get("area") or
        ticket["description"] != "Fictional anonymous safety report. Details are withheld."
    ):
        return False
    if "evidence" in ticket:
        evidence = ticket["evidence"]
        if not isinstance(evidence, str) or len(evidence) > 350_000:
            return False
        if not re.fullmatch(r"data:image/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}", evidence):
            return False
    history = ticket.get("history")
    if not isinstance(history, list) or not 2 <= len(history) <= 400:
        return False
    if any(not isinstance(event, dict) or not event.keys() <= {"type", "at", "note"} or
           not isinstance(event.get("type"), str) or event["type"] not in EVENTS or
           not timestamp(event.get("at")) or not short_text(event.get("note", ""), 240)
           for event in history):
        return False
    if ticket.get("privateReport") and any(event.get("note") or event["type"] in ("note", "reply", "directive") for event in history):
        return False
    return history[0]["type"] == "filed" and history[1]["type"] == "routed"


class Store:
    def __init__(self, path):
        self.path = path
        self.changed = threading.Condition()
        self.version = 0
        self.records = {}
        if path.exists():
            snapshot = json.loads(path.read_text(encoding="utf-8"))
            self.version = snapshot["version"]
            self.records = snapshot["records"]

    def save(self, records):
        version = self.version + 1
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=self.path.parent, delete=False) as temp:
            name = temp.name
            json.dump({"version": version, "records": records}, temp, ensure_ascii=False)
        try:
            os.replace(name, self.path)
        finally:
            if os.path.isfile(name):
                os.unlink(name)
        self.records = records
        self.version = version
        self.changed.notify_all()

    def snapshot(self):
        return {"version": self.version, "records": list(self.records.values())}


class DemoServer(ThreadingHTTPServer):
    request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, store, **kwargs):
        self.store = store
        super().__init__(*args, directory=str(APP), **kwargs)

    def end_headers(self):
        self.send_header("X-Awaaz-LAN", "1")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def json_response(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/state":
            with self.store.changed:
                data = self.store.snapshot()
            self.json_response(200, data)
        elif path == "/api/events":
            self.stream()
        elif path.startswith("/api/"):
            self.json_response(404, {"error": "Unknown endpoint"})
        else:
            super().do_GET()

    def send_head(self):
        target = Path(self.translate_path(self.path)).resolve()
        if not target.is_relative_to(APP) or (target.is_dir() and target != APP):
            self.send_error(404)
            return None
        return super().send_head()

    def stream(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        last = -1
        try:
            while True:
                with self.store.changed:
                    self.store.changed.wait_for(lambda: self.store.version != last, timeout=12)
                    version = self.store.version
                message = f"data: {version}\n\n" if version != last else ": keepalive\n\n"
                self.wfile.write(message.encode("ascii"))
                self.wfile.flush()
                last = version
        except OSError:
            pass

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in ("/api/ticket", "/api/bootstrap"):
            return self.json_response(404, {"error": "Unknown endpoint"})
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc != self.headers.get("Host"):
            return self.json_response(403, {"error": "Same-origin demo requests only"})
        if self.headers.get_content_type() != "application/json":
            return self.json_response(415, {"error": "Expected JSON"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY:
                return self.json_response(413, {"error": "Invalid request size"})
            payload = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeError, RecursionError):
            return self.json_response(400, {"error": "Malformed JSON"})
        with self.store.changed:
            if path == "/api/bootstrap":
                if not isinstance(payload, list) or len(payload) != 4 or not all(
                    valid_ticket(ticket) and ticket["demo"] for ticket in payload
                ) or len({ticket["id"] for ticket in payload}) != 4:
                    return self.json_response(400, {"error": "Expected the four fictional tickets"})
                if not self.store.records:
                    self.store.save({ticket["id"]: {"ticket": ticket, "revision": 1} for ticket in payload})
                return self.json_response(200, self.store.snapshot())
            if not isinstance(payload, dict) or not valid_ticket(payload.get("ticket")):
                return self.json_response(400, {"error": "Invalid ticket"})
            ticket = payload["ticket"]
            entry = self.store.records.get(ticket["id"])
            revision = entry["revision"] if entry else 0
            if type(payload.get("revision")) is not int or payload["revision"] != revision:
                return self.json_response(409, {"current": entry})
            if len(self.store.records) >= 250 and not entry:
                return self.json_response(409, {"current": None})
            if entry and not ticket.get("demo") and any(ticket[key] != entry["ticket"][key] for key in ("id", "category", "created", "deadline")):
                return self.json_response(400, {"error": "Cannot alter the original ticket route or deadline"})
            updated = {"ticket": ticket, "revision": revision + 1}
            self.store.save({**self.store.records, ticket["id"]: updated})
            return self.json_response(200, updated)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=8000, type=int)
    parser.add_argument("--data", type=Path, default=Path(tempfile.gettempdir()) / "awaaz-lan-demo.json")
    args = parser.parse_args()
    data = args.data.resolve()
    if data.is_relative_to(APP):
        parser.error("Use a data file outside the public app directory.")
    data.parent.mkdir(parents=True, exist_ok=True)
    with DemoServer((args.host, args.port), partial(Handler, store=Store(data))) as server:
        print(f"Awaaz demo listening on {args.host}:{server.server_port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
