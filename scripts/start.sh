#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -d ".venv" ]; then
  echo "Creating Python virtual environment..."
  python3 -m venv .venv
  .venv/bin/pip install -q -r backend/requirements.txt
fi

if [ ! -d "frontend/dist" ]; then
  echo "Building Mission Control frontend..."
  (cd frontend && npm install --no-audit --no-fund && npm run build)
fi

echo ""
echo "=========================================================="
echo "  AgentMesh Mission Control -> http://127.0.0.1:8000"
echo "  A2A Agent Card            -> http://127.0.0.1:8000/.well-known/agent-card.json"
echo "  API Docs                  -> http://127.0.0.1:8000/docs"
echo "  Zero API keys required."
echo "=========================================================="
echo ""

exec .venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
