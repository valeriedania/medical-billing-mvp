#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/Users/valeriedania/medical-billing-mvp"
FRONTEND_DIR="$ROOT_DIR/frontend"
VENV_PATH="$ROOT_DIR/.venv"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "cloudflared is not installed. Run: brew install cloudflared"
  exit 1
fi

if [ -d "$VENV_PATH" ]; then
  # shellcheck disable=SC1091
  source "$VENV_PATH/bin/activate"
fi

if ! command -v uvicorn >/dev/null 2>&1; then
  echo "uvicorn not found. Activate your venv and install requirements first."
  echo "cd $ROOT_DIR && python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt"
  exit 1
fi

BACKEND_PORT=8000
if lsof -iTCP:$BACKEND_PORT -sTCP:LISTEN >/dev/null 2>&1; then
  BACKEND_PORT=8001
fi

FRONTEND_PORT=3000
if lsof -iTCP:$FRONTEND_PORT -sTCP:LISTEN >/dev/null 2>&1; then
  FRONTEND_PORT=3001
fi

echo "Starting backend on port $BACKEND_PORT..."
(
  cd "$ROOT_DIR"
  export CORS_ORIGINS="*"
  uvicorn src.main:app --reload --port "$BACKEND_PORT"
) &
BACKEND_PID=$!

echo "Starting backend tunnel..."
cloudflared tunnel --protocol http2 --url http://localhost:$BACKEND_PORT > /tmp/claimready-backend-tunnel.log 2>&1 &
BACKEND_TUNNEL_PID=$!

for _ in $(seq 1 60); do
  BACKEND_URL=$(grep -Eo "https://[a-z0-9.-]+\\.trycloudflare\\.com" /tmp/claimready-backend-tunnel.log | tail -n 1 || true)
  if [ -n "$BACKEND_URL" ]; then
    break
  fi
  sleep 1
done
if [ -z "$BACKEND_URL" ]; then
  echo "Could not detect backend tunnel URL. Check /tmp/claimready-backend-tunnel.log"
  echo "Last 20 log lines:"
  tail -n 20 /tmp/claimready-backend-tunnel.log || true
  exit 1
fi

echo "Starting frontend on port $FRONTEND_PORT..."
(
  cd "$FRONTEND_DIR"
  NEXT_PUBLIC_API_BASE_URL="$BACKEND_URL" npm run dev -- -p "$FRONTEND_PORT"
) &
FRONTEND_PID=$!

echo "Starting frontend tunnel..."
cloudflared tunnel --protocol http2 --url http://localhost:$FRONTEND_PORT > /tmp/claimready-frontend-tunnel.log 2>&1 &
FRONTEND_TUNNEL_PID=$!

for _ in $(seq 1 30); do
  FRONTEND_URL=$(grep -Eo "https://[a-z0-9.-]+\\.trycloudflare\\.com" /tmp/claimready-frontend-tunnel.log | tail -n 1 || true)
  if [ -n "$FRONTEND_URL" ]; then
    break
  fi
  sleep 1
done
if [ -z "$FRONTEND_URL" ]; then
  echo "Could not detect frontend tunnel URL. Check /tmp/claimready-frontend-tunnel.log"
  exit 1
fi

echo ""
echo "Share this frontend URL:"
echo "  $FRONTEND_URL"
echo ""
echo "Backend URL (already wired):"
echo "  $BACKEND_URL"
echo ""
echo "Note: These URLs only work while this script is running."
echo "If you close this terminal, you must re-run the script to get new URLs."
echo ""
echo "Press Ctrl+C to stop."

trap 'kill $BACKEND_PID $BACKEND_TUNNEL_PID $FRONTEND_PID $FRONTEND_TUNNEL_PID' INT TERM
wait
