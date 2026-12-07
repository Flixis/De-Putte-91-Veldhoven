#!/usr/bin/env python3
"""
Local development server for De Putte 91 3D Home Builder.
Serves static files with no-store cache headers and provides /api/health
and /api/save-scene so furniture drag/rotate edits auto-save to scenes/*.json.
"""

import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
SCENES_DIR = (ROOT_DIR / "scenes").resolve()
SHOPPING_LIST_PATH = (ROOT_DIR / "shopping_list.json").resolve()
PROTECTED_SCENES = {"base.json", "manifest.json"}


class DevHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        if self.path.split("?")[0].endswith((".json", ".js", ".css")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status_code: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/api/health":
            self._send_json(200, {"ok": True, "can_save": True})
            return
        super().do_GET()

    def do_POST(self):
        path = self.path.split("?")[0]
        if path not in ("/api/save-scene", "/api/save-shopping-list"):
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            body = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            self._send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})
            return

        if path == "/api/save-shopping-list":
            data = body.get("data")
            if not isinstance(data, dict) or not isinstance(data.get("items"), list):
                self._send_json(400, {"ok": False, "error": "Invalid shopping list payload"})
                return
            SHOPPING_LIST_PATH.write_text(
                json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            self._send_json(200, {"ok": True, "file": "shopping_list.json"})
            return

        rel_file = str(body.get("file", "")).lstrip("./")
        data = body.get("data")
        if not rel_file or not isinstance(data, dict):
            self._send_json(400, {"ok": False, "error": "Missing 'file' or 'data'"})
            return

        target = (ROOT_DIR / rel_file).resolve()
        if (
            target.parent != SCENES_DIR
            or target.suffix != ".json"
            or target.name in PROTECTED_SCENES
        ):
            self._send_json(403, {"ok": False, "error": "Forbidden scene path"})
            return

        target.write_text(
            json.dumps(data, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        self._send_json(200, {"ok": True, "file": rel_file})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    server = ThreadingHTTPServer(("127.0.0.1", port), DevHandler)
    print(f"De Putte 91 dev server listening on http://localhost:{port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    main()
