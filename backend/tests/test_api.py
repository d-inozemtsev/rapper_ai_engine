"""Integration tests for Rapper fullstack server: static serving, DB persistence, files, AI & MCP."""

import base64
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import Settings  # noqa: E402
from app.server import create_server  # noqa: E402


class BackendApiSmokeTests(unittest.TestCase):
    """Verify fullstack serving, workspace sync, file storage, AI chat, and MCP push."""

    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        root = Path(self.tmpdir.name)
        settings = Settings(
            host="127.0.0.1",
            port=0,
            db_path=root / "test_rapper.db",
            uploads_dir=root / "uploads",
            schema_path=BACKEND_ROOT / "db" / "schema.sql",
            frontend_dir=BACKEND_ROOT.parent,
            cors_origin="*",
        )
        self.server = create_server(settings)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.tmpdir.cleanup()

    def _request(self, method: str, path: str, payload: dict | None = None) -> tuple[int, bytes]:
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        headers = {"Content-Type": "application/json"} if payload is not None else {}
        req = Request(f"http://127.0.0.1:{self.port}{path}", data=data, headers=headers, method=method)
        with urlopen(req, timeout=5) as resp:
            return resp.status, resp.read()

    def _json(self, method: str, path: str, payload: dict | None = None) -> tuple[int, dict]:
        status, raw = self._request(method, path, payload)
        return status, json.loads(raw.decode("utf-8"))

    def test_fullstack_static_and_traversal_block(self) -> None:
        status, raw = self._request("GET", "/")
        self.assertEqual(status, 200)
        html = raw.decode("utf-8")
        self.assertIn('<meta name="rapper-backend" content="same-origin" />', html)

        with self.assertRaises(HTTPError) as ctx:
            self._request("GET", "/backend/app/server.py")
        self.assertEqual(ctx.exception.code, 404)

    def test_workspace_files_ai_and_mcp(self) -> None:
        status, health = self._json("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(health["mode"], "fullstack")

        # Workspace PUT -> GET -> DELETE
        sample_state = {
            "projects": [
                {
                    "id": "p1",
                    "pages": [{"id": "pg1", "areas": [{"id": "area-userflow", "height": 300, "width": 380, "cards": []}]}],
                }
            ]
        }
        status, saved = self._json("PUT", "/api/workspace", {"state": sample_state})
        self.assertEqual(status, 200)
        self.assertTrue(saved["saved"])

        # MCP push persists run and injects card into workspace snapshot
        status, mcp = self._json(
            "POST",
            "/api/mcp/push",
            {
                "areaId": "area-userflow",
                "clientName": "Claude Desktop",
                "summary": "Проверка API пройдена",
                "sources": ["ТЗ на вход"],
            },
        )
        self.assertEqual(status, 201)
        self.assertEqual(mcp["mcpRun"]["clientName"], "Claude Desktop")

        status, loaded = self._json("GET", "/api/workspace")
        self.assertEqual(status, 200)
        cards = loaded["workspace"]["state"]["projects"][0]["pages"][0]["areas"][0]["cards"]
        self.assertEqual(len(cards), 1)
        self.assertEqual(cards[0]["type"], "mcp")

        status, cleared = self._json("DELETE", "/api/workspace")
        self.assertEqual(status, 200)
        self.assertTrue(cleared["cleared"])

        # File upload & download round-trip
        blob = b"hello-rapper-mockup"
        status, uploaded = self._json(
            "POST",
            "/api/files",
            {
                "name": "mock.txt",
                "mimeType": "text/plain",
                "dataBase64": base64.b64encode(blob).decode("ascii"),
            },
        )
        self.assertEqual(status, 201)
        status, downloaded = self._request("GET", uploaded["file"]["url"])
        self.assertEqual(status, 200)
        self.assertEqual(downloaded, blob)

        # AI chat endpoint
        status, ai = self._json(
            "POST",
            "/api/ai/chat",
            {
                "model": "Claude",
                "prompt": "Собери чек-лист",
                "areaTitle": "Проработка userflow",
                "contextCards": [{"type": "note", "title": "ТЗ на вход", "snippet": "Email + OTP"}],
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(ai["reply"]["liveProvider"], "unavailable")
        self.assertEqual(ai["reply"]["author"], "Rapper")


if __name__ == "__main__":
    unittest.main()
