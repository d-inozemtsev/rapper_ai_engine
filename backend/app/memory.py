"""Project-scoped L0 conversations in the bundled Tencent MemoryCore v3 SDK."""

import logging
from contextlib import contextmanager

from .config import Settings

log = logging.getLogger(__name__)


@contextmanager
def project_memory(settings: Settings, project_id: str):
    client = None
    notice = ""
    if not project_id or not settings.memory_api_key:
        notice = "Память проекта отключена."
    else:
        try:
            from tencentdb_agent_memory.v3 import MemoryClient

            client = MemoryClient(
                settings.memory_url, settings.memory_api_key, service_id="default",
                team_id="rapper", agent_id=project_id, user_id="demo-team", timeout=3,
            )
        except Exception as exc:
            log.warning("MemoryCore client: %s", type(exc).__name__)
            notice = "Память проекта недоступна. Проверьте настройки и зависимости сервера."
    try:
        yield client, notice
    finally:
        if client is not None:
            client.close()


def recall(client, prompt: str) -> list[dict]:
    hits = client.search_conversation(prompt, limit=4)["messages"]
    # Recent turns also cover rephrased questions before higher layers are extracted.
    recent = client.query_conversation(limit=4)["messages"]
    by_id = {row["id"]: row for row in [*hits, *recent]}
    ordered = sorted(by_id.values(), key=lambda row: row["timestamp"])
    return [{"role": row["role"], "content": row["content"][:1600]} for row in ordered]
