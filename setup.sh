#!/bin/bash
set -e

echo "[ARMISKOP] Setup pokrenut"

if ! command -v npm >/dev/null 2>&1; then
  echo "[ARMISKOP] Greska: npm nije instaliran."
  exit 1
fi

echo "[ARMISKOP] Instalacija backend dependencies..."
(
  cd backend
  npm install
)

echo "[ARMISKOP] Instalacija frontend dependencies..."
(
  cd frontend
  npm install
)

echo "[ARMISKOP] Setup zavrsen."
