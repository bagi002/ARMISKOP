#!/bin/bash
set -e

BACKEND_PORT="${PORT:-3001}"
FRONTEND_URL="http://localhost:5173"
FEEDBACK_BOARD_URL="http://localhost:${BACKEND_PORT}/feedback-board/"

echo "[ARMISKOP] Pokretanje backend i frontend servisa..."
echo "[ARMISKOP] Igra:            ${FRONTEND_URL}"
echo "[ARMISKOP] Feedback board:  ${FEEDBACK_BOARD_URL}"
echo "[ARMISKOP]   (open / in-progress / closed iz Docs/feedback — opis tiketa + potvrda rješenja)"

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
