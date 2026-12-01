"""Fullstack HTTP server: serves Rapper static frontend plus REST/SQLite/AI/MCP APIs."""

import base64
import binascii
import json
import mimetypes
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from .ai import generate_ai_reply
from .config import Settings, load_settings
from .db import (
    clear_workspace_snapshot,
    create_project,
    get_uploaded_file,
    get_workspace_snapshot,
    init_db,
    list_mcp_runs,
    list_projects,
    record_chat_message,
    record_mcp_run,
    save_uploaded_file,
    save_workspace_snapshot,
)

from .mcp_endpoint import handle_mcp

MAX_UPLOAD_BYTES = 15 * 1024 * 1024

MIME_OVERRIDES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
}


def make_handler(settings: Settings):
    """Create HTTP handler bound to Settings."""
    frontend_root = settings.frontend_dir.resolve()

    class RapperApiHandler(BaseHTTPRequestHandler):
        """Unified static frontend + REST API handler."""

        server_version = "RapperServer/0.2"

        def _send_cors(self) -> None:
            self.send_header("Access-Control-Allow-Origin", settings.cors_origin)
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

        def _send_json(self, status: int, payload: dict) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _send_bytes(self, status: int, content_type: str, body: bytes, cache_ctrl: str = "no-cache") -> None:
            self.send_response(status)
            self._send_cors()
            self.send_header("Content-Type", content_type)
            self.send_header("Cache-Control", cache_ctrl)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _read_json(self) -> dict:
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length <= 0:
                return {}
            if length > MAX_UPLOAD_BYTES * 2:
                raise ValueError("Payload too large")
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8"))

        def log_message(self, format: str, *args) -> None:  # noqa: A002
            return

        def _serve_static(self, raw_path: str) -> None:
            rel = "index.html" if raw_path in ("/", "", "/index.html") else raw_path.lstrip("/")
            candidate = (frontend_root / rel).resolve()
            if (
                not candidate.is_relative_to(frontend_root)
                or candidate.is_relative_to(frontend_root / "backend")
                or not candidate.is_file()
            ):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "File not found"})
                return

            mime = MIME_OVERRIDES.get(candidate.suffix.lower()) or mimetypes.guess_type(str(candidate))[0] or "application/octet-stream"
            raw_bytes = candidate.read_bytes()

            if candidate.name == "index.html":
                html_text = raw_bytes.decode("utf-8")
                marker = '<meta name="rapper-backend" content="same-origin" />'
                if "rapper-backend" not in html_text:
                    html_text = html_text.replace("</head>", f"    {marker}\n  </head>", 1)
                raw_bytes = html_text.encode("utf-8")

            self._send_bytes(HTTPStatus.OK, mime, raw_bytes)

        def do_OPTIONS(self) -> None:
            self.send_response(HTTPStatus.NO_CONTENT)
            self._send_cors()
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path
            if path == "/mcp":
                handle_mcp(self, settings)
                return

            if path == "/api/health":
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "status": "ok",
                        "mode": "fullstack",
                        "service": "rapper-backend",
                        "db": str(settings.db_path),
                        "llm": {
                            "openai": bool(settings.openai_api_key),
                            "anthropic": bool(settings.anthropic_api_key),
                        },
                    },
                )
                return

            if path == "/api/workspace":
                snap = get_workspace_snapshot(settings.db_path)
                self._send_json(HTTPStatus.OK, {"workspace": snap})
                return

            if path == "/api/projects":
                self._send_json(HTTPStatus.OK, {"projects": list_projects(settings.db_path)})
                return

            if path == "/api/mcp/runs":
                qs = parse_qs(parsed.query)
                area_id = qs.get("areaId", [None])[0]
                self._send_json(HTTPStatus.OK, {"runs": list_mcp_runs(settings.db_path, area_id)})
                return

            if path.startswith("/api/files/"):
                file_id = path.removeprefix("/api/files/").strip("/")
                loaded = get_uploaded_file(settings.db_path, settings.uploads_dir, file_id)
                if not loaded:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "File not found"})
                    return
                meta, raw_bytes = loaded
                self._send_bytes(
                    HTTPStatus.OK,
                    meta["mime_type"],
                    raw_bytes,
                    cache_ctrl="public, max-age=31536000, immutable",
                )
                return

            if path.startswith("/api/"):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
                return

            self._serve_static(path)

        def do_PUT(self) -> None:
            path = urlparse(self.path).path
            if path != "/api/workspace":
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                return
            try:
                body = self._read_json()
            except (json.JSONDecodeError, ValueError):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
                return
            result = save_workspace_snapshot(settings.db_path, body.get("state", body))
            self._send_json(HTTPStatus.OK, result)

        def do_DELETE(self) -> None:
            path = urlparse(self.path).path
            if path != "/api/workspace":
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                return
            self._send_json(HTTPStatus.OK, clear_workspace_snapshot(settings.db_path))

        def do_POST(self) -> None:
            path = urlparse(self.path).path
            if path == "/mcp":
                handle_mcp(self, settings)
                return
            try:
                body = self._read_json()
            except ValueError:
                self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "Payload too large"})
                return
            except json.JSONDecodeError:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
                return

            if path == "/api/projects":
                project = create_project(settings.db_path, str(body.get("name", "")))
                self._send_json(HTTPStatus.CREATED, {"project": project})
                return

            if path == "/api/files":
                name = str(body.get("name", "file.bin"))
                mime_type = str(body.get("mimeType", "application/octet-stream"))
                encoded = str(body.get("dataBase64", ""))
                try:
                    raw_bytes = base64.b64decode(encoded, validate=True)
                except (binascii.Error, ValueError):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid base64 file data"})
                    return
                if len(raw_bytes) > MAX_UPLOAD_BYTES:
                    self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "Max file size is 15 MB"})
                    return
                saved = save_uploaded_file(settings.db_path, settings.uploads_dir, name, mime_type, raw_bytes)
                self._send_json(HTTPStatus.CREATED, {"file": saved})
                return

            if path == "/api/ai/chat":
                prompt = str(body.get("prompt", "")).strip()
                if not prompt:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "prompt is required"})
                    return
                model = str(body.get("model", "Claude"))
                scope_type = str(body.get("scopeType", "area"))
                scope_id = str(body.get("scopeId", "default"))
                skills = body.get("skills") or []
                agent = body.get("agent")
                history = body.get("history") or []
                cards = body.get("contextCards") or []
                if (not isinstance(skills, list) or not isinstance(cards, list)
                        or not all(isinstance(c, dict) for c in cards)
                        or not isinstance(history, list)
                        or not all(isinstance(m, dict) and m.get("role") in ("user", "assistant")
                                   and isinstance(m.get("content"), str) for m in history)
                        or not all(isinstance(item, dict) and isinstance(item.get("title"), str)
                                   and isinstance(item.get("body"), str)
                                   for item in [*skills, *([agent] if agent is not None else [])])):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid chat context"})
                    return
                reply = generate_ai_reply(
                    settings=settings,
                    model=model,
                    prompt=prompt,
                    area_title=body.get("areaTitle"),
                    page_name=body.get("pageName"),
                    context_cards=cards,
                    project_id=str(body.get("projectId") or ""),
                    session_id=str(body.get("sessionId") or scope_id),
                    skills=skills, agent=agent, history=history[-8:],
                )
                record_chat_message(settings.db_path, scope_type, scope_id, "Вы", False, prompt)
                record_chat_message(settings.db_path, scope_type, scope_id, reply["author"], True, reply["text"])
                self._send_json(HTTPStatus.OK, {"reply": reply})
                return

            if path == "/api/mcp/push":
                area_id = str(body.get("areaId", "")).strip()
                client_name = str(body.get("clientName", "External MCP")).strip()
                summary = str(body.get("summary", "")).strip()
                if not area_id or not summary:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "areaId and summary are required"})
                    return
                run = record_mcp_run(
                    settings.db_path,
                    area_id=area_id,
                    client_name=client_name,
                    summary=summary,
                    sources=body.get("sources"),
                )
                self._send_json(HTTPStatus.CREATED, {"mcpRun": run})
                return

            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    return RapperApiHandler


def create_server(settings: Settings | None = None) -> ThreadingHTTPServer:
    """Initialize SQLite schema and return configured HTTP server instance."""
    cfg = settings or load_settings()
    init_db(cfg.db_path, cfg.schema_path, cfg.uploads_dir)
    return ThreadingHTTPServer((cfg.host, cfg.port), make_handler(cfg))
