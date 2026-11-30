"""Local development runner for Rapper backend API."""

from app.config import load_settings
from app.server import create_server


def main() -> None:
    """Start the local Rapper API server and serve until interrupted."""
    settings = load_settings()
    server = create_server(settings)
    print(f"Rapper backend listening on http://{settings.host}:{settings.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Rapper backend.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
