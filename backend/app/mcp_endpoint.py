"""Remote MCP tools on the existing Rapper HTTP server."""

import asyncio
import os
from hmac import compare_digest
from http import HTTPStatus

from .db import get_workspace_snapshot, record_mcp_run

MAX_REQUEST_BYTES = 64 * 1024


def make_mcp(db_path):
    from mcp.server.fastmcp import FastMCP
    from mcp.types import ToolAnnotations

    mcp = FastMCP("Rapper", stateless_http=True, json_response=True)
    read_only = ToolAnnotations(readOnlyHint=True, openWorldHint=False)

    def projects():
        snapshot = get_workspace_snapshot(db_path)
        return snapshot["state"].get("projects", []) if snapshot else []

    def find_task(task_id):
        for project in projects():
            for page in project.get("pages", []):
                for task in page.get("areas", []):
                    if task["id"] == task_id:
                        return project, page, task
        raise ValueError(f"Unknown task: {task_id}. Run list_projects first.")

    @mcp.tool(annotations=read_only)
    def list_projects() -> list[dict]:
        """List Rapper projects, pages and tasks from the saved board, including task IDs."""
        return [
            {
                "id": project["id"],
                "name": project["name"],
                "pages": [
                    {
                        "id": page["id"], "name": page["name"],
                        "tasks": [{"id": area["id"], "title": area["title"]}
                                  for area in page.get("areas", [])],
                    }
                    for page in project.get("pages", [])
                ],
            }
            for project in projects()
        ]

    @mcp.tool(annotations=read_only)
    def get_task(task_id: str) -> dict:
        """Read a task and its included board cards. File cards contain board metadata."""
        project, page, task = find_task(task_id)
        return {
            "id": task["id"], "title": task["title"], "project": project["name"], "page": page["name"],
            "cards": [
                {field: card[field] for field in ("id", "type", "title", "content", "blocks",
                                                 "status", "commits", "aiSnippet", "fileSize")
                 if field in card}
                for card in task.get("cards", []) if card.get("includedInContext")
            ],
        }

    @mcp.tool(annotations=ToolAnnotations(
        readOnlyHint=False, destructiveHint=False, idempotentHint=False, openWorldHint=False,
    ))
    def publish_result(task_id: str, summary: str) -> dict:
        """Add a Codex result card to a Rapper task when the user asks to publish it."""
        summary = summary.strip()
        if not 1 <= len(summary) <= 4000:
            raise ValueError("Provide a summary of 1–4000 characters.")
        find_task(task_id)
        return record_mcp_run(db_path, area_id=task_id, client_name="Codex", summary=summary)

    return mcp


def handle_mcp(handler, settings) -> None:
    """Bridge the stateless SDK transport to BaseHTTPRequestHandler in-process."""
    token = os.environ.get("RAPPER_MCP_TOKEN", "").strip()
    if not token:
        handler.send_error(HTTPStatus.SERVICE_UNAVAILABLE, "MCP is disabled")
        return
    if handler.headers.get("Origin") is not None:
        handler.send_error(HTTPStatus.FORBIDDEN, "Browser origins are not allowed")
        return
    authorization = handler.headers.get("Authorization", "")
    if not compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        handler.send_response(HTTPStatus.UNAUTHORIZED)
        handler.send_header("WWW-Authenticate", "Bearer")
        handler.send_header("Content-Length", "0")
        handler.end_headers()
        return

    try:
        length = int(handler.headers.get("Content-Length", "0"))
        if length < 0:
            raise ValueError
    except ValueError:
        handler.send_error(HTTPStatus.BAD_REQUEST, "Invalid Content-Length")
        return
    if length > MAX_REQUEST_BYTES:
        handler.send_error(HTTPStatus.REQUEST_ENTITY_TOO_LARGE)
        return
    body = handler.rfile.read(length)
    headers = {key: handler.headers[key] for key in ("Accept", "Content-Type", "MCP-Protocol-Version")
               if key in handler.headers}

    async def dispatch():
        import httpx

        mcp = make_mcp(settings.db_path)
        app = mcp.streamable_http_app()
        transport = httpx.ASGITransport(app=app)
        async with mcp.session_manager.run(), httpx.AsyncClient(
            transport=transport, base_url="http://127.0.0.1:8000",
        ) as client:
            return await client.request(handler.command, "/mcp", headers=headers, content=body)

    response = asyncio.run(dispatch())
    handler.send_response(response.status_code)
    for name in ("content-type", "allow"):
        if name in response.headers:
            handler.send_header(name, response.headers[name])
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(response.content)))
    handler.end_headers()
    handler.wfile.write(response.content)
