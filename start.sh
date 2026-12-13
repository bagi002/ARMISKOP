#!/bin/bash
set -e

# Igra se uvijek pokrece sa main grane (REQ-SW-734).
cd "$(dirname "$(readlink -f "$0")")"
SELF="$(pwd)/$(basename "$(readlink -f "$0")")"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
  if [ "$CURRENT_BRANCH" != "main" ]; then
    if [ -n "${ARMISKOP_ON_MAIN_RETRY:-}" ]; then
      echo "[ARMISKOP] Greska: prebacivanje na main nije uspjelo (grana: ${CURRENT_BRANCH})."
      exit 1
    fi
    if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
      echo "[ARMISKOP] Trenutna grana je '${CURRENT_BRANCH}', a igra se pokrece samo sa 'main'."
      echo "[ARMISKOP] Imas nesacuvane izmjene u pracenim fajlovima, pa se grana ne mijenja."
      echo "[ARMISKOP] Commit-uj ili odbaci izmjene (ili pokreni 'git switch main') pa pokreni ponovo."
      exit 1
    fi
    echo "[ARMISKOP] Grana '${CURRENT_BRANCH}' -> prebacujem na 'main'..."
    if ! git switch main; then
      echo "[ARMISKOP] Greska: 'git switch main' nije uspio (grana: ${CURRENT_BRANCH}). Pokreni ga rucno."
      exit 1
    fi
    export ARMISKOP_ON_MAIN_RETRY=1
    exec "$SELF" "$@"
  fi
  # Popravke spojene na GitHubu vaze tek kad stignu i u lokalni main: samo fast-forward, nikad merge ili prisila.
  FETCH_OK=1
  git fetch origin main --quiet 2>/dev/null || { FETCH_OK=0; echo "[ARMISKOP] GitHub nije dostupan; pokrece se lokalni main."; }
  BEHIND="$(git rev-list --count main..origin/main 2>/dev/null || echo 0)"
  if [ "$BEHIND" -gt 0 ]; then
    if [ -z "${ARMISKOP_MAIN_UPDATED:-}" ] && git merge --ff-only --quiet origin/main; then
      echo "[ARMISKOP] main osvjezen sa GitHub-a (${BEHIND} novih commit-a)."
      export ARMISKOP_MAIN_UPDATED=1
      exec "$SELF" "$@"
    fi
    if [ "$FETCH_OK" = 1 ]; then
      # GitHub je dostupan i ima noviji main, a osvjezavanje nije uspjelo: ne pokrecemo staru verziju.
      echo "[ARMISKOP] GRESKA: lokalni main kasni ${BEHIND} commit-a za GitHub-om i ne moze se osvjeziti (fast-forward nije uspio)."
      if [ "$(git rev-list --count origin/main..main 2>/dev/null || echo 0)" -gt 0 ]; then
        echo "[ARMISKOP] Razlog: lokalni main ima commit-e kojih nema na GitHub-u (main se razisao)."
      else
        echo "[ARMISKOP] Razlog: vjerovatno imas izmjene u pracenim fajlovima koje bi update pregazio (vidi poruku gore)."
      fi
      echo "[ARMISKOP] Sta uraditi: sacuvaj izmjene (commit ili 'git stash'), pa 'git merge --ff-only origin/main' (ili 'git pull'); za razisen main 'git rebase origin/main'; pa pokreni ponovo."
      echo "[ARMISKOP] Nista nije obrisano ni izmijenjeno; igra nije pokrenuta."
      exit 1
    fi
    echo "[ARMISKOP] UPOZORENJE: GitHub nije dostupan, a lokalni main kasni ${BEHIND} commit-a za zadnje poznatim origin/main; pokrece se lokalni main."
  fi
  echo "[ARMISKOP] Grana: $(git rev-parse --abbrev-ref HEAD) @ $(git rev-parse --short HEAD)"
fi

BACKEND_PORT="${PORT:-3001}"
FRONTEND_URL="http://localhost:5173"
FEEDBACK_BOARD_URL="http://localhost:${BACKEND_PORT}/feedback-board/"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Always report the version from the main branch tip (not the checked-out branch).
resolve_main_version() {
  local version=""
  # Prefer remote main (fetch quietly when possible; never fail start on network).
  git -C "$ROOT_DIR" fetch origin main --quiet 2>/dev/null || true
  if version="$(git -C "$ROOT_DIR" show origin/main:VERSION 2>/dev/null)"; then
    printf '%s' "$(printf '%s' "$version" | head -n1 | tr -d '\r')"
    return 0
  fi
  if version="$(git -C "$ROOT_DIR" show main:VERSION 2>/dev/null)"; then
    printf '%s' "$(printf '%s' "$version" | head -n1 | tr -d '\r')"
    return 0
  fi
  printf '%s' "unknown (main:VERSION unavailable)"
}

ARMISKOP_VERSION="$(resolve_main_version)"

echo "[ARMISKOP] Verzija (main):  ${ARMISKOP_VERSION}"
echo "[ARMISKOP] Pokretanje backend i frontend servisa..."
echo "[ARMISKOP] Igra:            ${FRONTEND_URL}"
echo "[ARMISKOP] Feedback board:  ${FEEDBACK_BOARD_URL}"
echo "[ARMISKOP]   (GitHub Issues = tiketi; board lista Issues + legacy MD arhiva)"
echo "[ARMISKOP] Issues:          https://github.com/bagi002/ARMISKOP/issues"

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
  kill "$BACKEND_PID" "$FRONTEND_PID" >/dev/null 2>/dev/null || true
}

trap cleanup EXIT INT TERM
wait
