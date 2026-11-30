#!/usr/bin/env bash
# Start Rapper and the upstream standalone Tencent gateway in one terminal.
set -eu
cd "$(dirname "$0")"
core="$PWD/vendor/MemoryCore"
mkdir -p data
export TDAI_GATEWAY_CONFIG="$core/tdai-gateway.standalone.yaml"
export TDAI_GATEWAY_PORT="${TDAI_GATEWAY_PORT:-8420}"
export TDAI_GATEWAY_HOST=127.0.0.1
export RAPPER_MEMORY_URL="http://127.0.0.1:$TDAI_GATEWAY_PORT"
export TDAI_GATEWAY_API_KEY="${TDAI_GATEWAY_API_KEY:-$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')}"
export TDAI_DATA_DIR="${TDAI_DATA_DIR:-$PWD/data/memory}"
export TDAI_LLM_API_KEY="${TDAI_LLM_API_KEY:-${OPENAI_API_KEY:-}}"
export TDAI_LLM_BASE_URL="${TDAI_LLM_BASE_URL:-${OPENAI_BASE_URL:-https://api.openai.com/v1}}"
export TDAI_LLM_MODEL="${TDAI_LLM_MODEL:-${OPENAI_MODEL:-gpt-4o-mini}}"

(cd "$core" && exec node --import tsx src/gateway/server.ts) >data/memory-core.log 2>&1 &
core_pid=$!
trap 'kill "$core_pid" 2>/dev/null || true' EXIT
echo "MemoryCore: $RAPPER_MEMORY_URL/health (журнал: backend/data/memory-core.log)"
python3 run.py
