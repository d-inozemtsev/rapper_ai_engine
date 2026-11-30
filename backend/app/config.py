"""Configuration loader for Rapper backend (local + Amvera Cloud aware)."""

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR.parent


@dataclass(frozen=True)
class Settings:
    """Runtime settings sourced from environment variables with Amvera /data support."""

    host: str
    port: int
    db_path: Path
    uploads_dir: Path
    schema_path: Path
    frontend_dir: Path
    cors_origin: str
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"
    anthropic_model: str = "claude-sonnet-4-5"
    memory_url: str = "http://127.0.0.1:8420"
    memory_api_key: str = ""


def load_settings() -> Settings:
    """Build Settings automatically adapting between local dev and Amvera Cloud container."""
    amvera_data = Path("/data")
    in_container = amvera_data.is_dir() or bool(os.environ.get("PORT"))

    data_dir = amvera_data if amvera_data.is_dir() else (BASE_DIR / "data")
    raw_db = os.environ.get("RAPPER_DB_PATH", str(data_dir / "rapper.db"))
    raw_uploads = os.environ.get("RAPPER_UPLOAD_DIR", str(data_dir / "uploads"))

    default_host = "0.0.0.0" if in_container else "127.0.0.1"
    default_port = "8000" if in_container else "8787"
    raw_port = os.environ.get("RAPPER_PORT") or os.environ.get("PORT") or default_port

    return Settings(
        host=os.environ.get("RAPPER_HOST", default_host),
        port=int(raw_port),
        db_path=Path(raw_db),
        uploads_dir=Path(raw_uploads),
        schema_path=BASE_DIR / "db" / "schema.sql",
        frontend_dir=FRONTEND_DIR,
        cors_origin=os.environ.get("RAPPER_CORS_ORIGIN", "*"),
        openai_api_key=os.environ.get("OPENAI_API_KEY", "").strip(),
        openai_base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        openai_model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        anthropic_model=os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-5"),
        memory_url=os.getenv("RAPPER_MEMORY_URL", "http://127.0.0.1:8420"),
        memory_api_key=os.getenv("TDAI_GATEWAY_API_KEY", "").strip(),
        anthropic_api_key=os.environ.get("ANTHROPIC_API_KEY", "").strip(),
    )
