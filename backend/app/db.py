"""SQLite persistence layer for Rapper workspaces, uploaded files, chats, and MCP runs."""

import json
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path


def init_db(db_path: Path, schema_path: Path, uploads_dir: Path | None = None) -> None:
    """Create database and uploads directories if needed and apply schema idempotently."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if uploads_dir is not None:
        uploads_dir.mkdir(parents=True, exist_ok=True)
    schema_sql = schema_path.read_text(encoding="utf-8")
    with sqlite3.connect(db_path) as conn:
        conn.executescript(schema_sql)
        conn.commit()


@contextmanager
def get_conn(db_path: Path):
    """Yield a SQLite connection configured with row factory and FK checks."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def get_workspace_snapshot(db_path: Path, snapshot_id: str = "default") -> dict | None:
    """Fetch stored workspace JSON snapshot or None if empty."""
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT state_json, updated_at FROM workspace_snapshots WHERE id = ?",
            (snapshot_id,),
        ).fetchone()
    if not row:
        return None
    return {"state": json.loads(row["state_json"]), "updatedAt": row["updated_at"]}


def save_workspace_snapshot(db_path: Path, state_payload: dict, snapshot_id: str = "default") -> dict:
    """Persist full workspace snapshot JSON into SQLite."""
    encoded = json.dumps(state_payload, ensure_ascii=False)
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO workspace_snapshots (id, state_json, updated_at)
            VALUES (?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              state_json = excluded.state_json,
              updated_at = datetime('now')
            """,
            (snapshot_id, encoded),
        )
    return {"saved": True, "id": snapshot_id}


def clear_workspace_snapshot(db_path: Path, snapshot_id: str = "default") -> dict:
    """Remove stored workspace snapshot so frontend falls back to clean seed state."""
    with get_conn(db_path) as conn:
        conn.execute("DELETE FROM workspace_snapshots WHERE id = ?", (snapshot_id,))
    return {"cleared": True, "id": snapshot_id}


def list_projects(db_path: Path) -> list[dict]:
    """Return all projects ordered by creation time."""
    with get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT id, name, updated_at, created_at FROM projects ORDER BY created_at DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def create_project(db_path: Path, name: str) -> dict:
    """Insert a new project with a starter Page 1."""
    clean_name = name.strip() or "Новый проект"
    project_id = f"proj-{uuid.uuid4().hex[:8]}"
    page_id = f"page-{uuid.uuid4().hex[:8]}"
    with get_conn(db_path) as conn:
        conn.execute(
            "INSERT INTO projects (id, name, updated_at) VALUES (?, ?, 'только что')",
            (project_id, clean_name),
        )
        conn.execute(
            "INSERT INTO pages (id, project_id, name, position) VALUES (?, ?, 'Page 1', 0)",
            (page_id, project_id),
        )
    return {"id": project_id, "name": clean_name, "defaultPageId": page_id}


def save_uploaded_file(
    db_path: Path, uploads_dir: Path, original_name: str, mime_type: str, raw_bytes: bytes
) -> dict:
    """Persist uploaded binary file on disk and register metadata in SQLite."""
    uploads_dir.mkdir(parents=True, exist_ok=True)
    file_id = f"file-{uuid.uuid4().hex[:10]}"
    safe_base = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(original_name).name).strip("._") or "upload.bin"
    storage_name = f"{file_id}_{safe_base}"
    (uploads_dir / storage_name).write_bytes(raw_bytes)

    clean_mime = mime_type or "application/octet-stream"
    size_bytes = len(raw_bytes)
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO uploaded_files (id, original_name, mime_type, size_bytes, storage_name)
            VALUES (?, ?, ?, ?, ?)
            """,
            (file_id, Path(original_name).name or safe_base, clean_mime, size_bytes, storage_name),
        )
    return {
        "id": file_id,
        "name": Path(original_name).name or safe_base,
        "mimeType": clean_mime,
        "size": size_bytes,
        "url": f"/api/files/{file_id}",
    }


def get_uploaded_file(db_path: Path, uploads_dir: Path, file_id: str) -> tuple[dict, bytes] | None:
    """Load uploaded file metadata and raw bytes by id, or None if missing."""
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT id, original_name, mime_type, size_bytes, storage_name FROM uploaded_files WHERE id = ?",
            (file_id,),
        ).fetchone()
    if not row:
        return None
    target = (uploads_dir / row["storage_name"]).resolve()
    if not target.is_file() or not target.is_relative_to(uploads_dir.resolve()):
        return None
    return dict(row), target.read_bytes()


def record_chat_message(
    db_path: Path, scope_type: str, scope_id: str, author: str, is_ai: bool, body: str
) -> None:
    """Log chat messages in SQLite for auditability and future search."""
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO chat_messages (id, scope_type, scope_id, author, is_ai, body)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (f"msg-{uuid.uuid4().hex[:8]}", scope_type, scope_id, author, 1 if is_ai else 0, body),
        )


def _inject_mcp_card_into_snapshot(
    conn: sqlite3.Connection, area_id: str, client_name: str, summary: str, sources: list[str]
) -> None:
    """Best-effort append an incoming MCP result card into the default workspace snapshot."""
    row = conn.execute(
        "SELECT state_json FROM workspace_snapshots WHERE id = 'default'"
    ).fetchone()
    if not row:
        return
    try:
        state_obj = json.loads(row["state_json"])
    except json.JSONDecodeError:
        return

    now_hm = datetime.now().strftime("%H:%M")
    injected = False
    for proj in state_obj.get("projects", []):
        for page in proj.get("pages", []):
            for area in page.get("areas", []):
                if area.get("id") == area_id:
                    area_h = int(area.get("height", 260))
                    area_w = int(area.get("width", 360))
                    new_card = {
                        "id": f"card-mcp-{uuid.uuid4().hex[:6]}",
                        "type": "mcp",
                        "kicker": f"MCP · {client_name.upper()}",
                        "title": f"Результат от {client_name}",
                        "highlight": "final",
                        "badge": "через MCP",
                        "x": 14,
                        "y": max(14, area_h - 10),
                        "width": max(260, area_w - 28),
                        "height": 112,
                        "sourcesRead": sources or ["Контекст области"],
                        "content": summary,
                        "timestamp": now_hm,
                        "includedInContext": True,
                    }
                    area["height"] = area_h + 128
                    area.setdefault("cards", []).append(new_card)
                    injected = True
    if injected:
        conn.execute(
            "UPDATE workspace_snapshots SET state_json = ?, updated_at = datetime('now') WHERE id = 'default'",
            (json.dumps(state_obj, ensure_ascii=False),),
        )


def record_mcp_run(
    db_path: Path, area_id: str, client_name: str, summary: str, sources: list[str] | None = None
) -> dict:
    """Persist an external MCP agent run event and mirror it into stored board snapshot."""
    run_id = f"mcp-{uuid.uuid4().hex[:8]}"
    clean_sources = sources or []
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO mcp_runs (id, area_id, client_name, summary, sources_json)
            VALUES (?, ?, ?, ?, ?)
            """,
            (run_id, area_id, client_name, summary, json.dumps(clean_sources, ensure_ascii=False)),
        )
        _inject_mcp_card_into_snapshot(conn, area_id, client_name, summary, clean_sources)
    return {
        "id": run_id,
        "areaId": area_id,
        "clientName": client_name,
        "summary": summary,
        "sources": clean_sources,
    }


def list_mcp_runs(db_path: Path, area_id: str | None = None) -> list[dict]:
    """Return recorded MCP runs ordered newest first."""
    with get_conn(db_path) as conn:
        if area_id:
            rows = conn.execute(
                "SELECT id, area_id, client_name, summary, sources_json, created_at FROM mcp_runs WHERE area_id = ? ORDER BY created_at DESC",
                (area_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, area_id, client_name, summary, sources_json, created_at FROM mcp_runs ORDER BY created_at DESC"
            ).fetchall()
    return [
        {
            "id": r["id"],
            "areaId": r["area_id"],
            "clientName": r["client_name"],
            "summary": r["summary"],
            "sources": json.loads(r["sources_json"] or "[]"),
            "createdAt": r["created_at"],
        }
        for r in rows
    ]
