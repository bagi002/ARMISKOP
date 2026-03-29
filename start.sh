#!/bin/bash
set -e

echo "[ARMISKOP] Pokretanje backend i frontend servisa..."

(
  cd backend
  npm run dev
) &
BACKEND_PID=$!

(
  cd frontend
  npm run dev
) &
FRONTEND_PID=$!

cleanup() {
  echo "[ARMISKOP] Gasenje servisa..."
  kill "$BACKEND_PID" "$FRONTEND_PID" >/dev/null 2>&1 || true
}

trap cleanup EXIT INT TERM
wait
