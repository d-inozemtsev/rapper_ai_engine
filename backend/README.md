# Rapper backend

Инструкции по настройке модели и Tencent MemoryCore, запуску обоих процессов и сценарию показа находятся в [README проекта](../README.md).

Из корня проекта команда `python3 backend/run.py` запускает HTTP-сервер доски, SQLite и API на порту 8787. Маршруты `/api/workspace`, `/api/files`, `/api/ai/chat` и `/api/mcp/push` обслуживает этот же процесс. Переменные окружения считываются при старте.
