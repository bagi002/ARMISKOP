#!/bin/bash
# Gradi Sphinx-Needs dokumentaciju u Docs/build/html (REQ-SW-1466). Treba Python 3, Java i Graphviz.
set -euo pipefail

FOLDER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLANTUML_VERSION="1.2025.4"
PLANTUML_SHA256="26518e14a3a04100cd76c0d96cab2d1171f36152215edd9790a28d20268200c1"
JAR="$FOLDER/_alati/plantuml.jar"

for alat in python3 java dot; do
  if ! command -v "$alat" >/dev/null 2>&1; then
    echo "[ARMISKOP] Nedostaje '$alat'. Na Ubuntu-u: sudo apt-get install python3-venv default-jre-headless graphviz"
    exit 1
  fi
done

mkdir -p "$FOLDER/_alati"
if ! echo "$PLANTUML_SHA256  $JAR" | sha256sum --check --status 2>/dev/null; then
  echo "[ARMISKOP] Preuzimam PlantUML $PLANTUML_VERSION..."
  curl --fail --silent --show-error --location --retry 3 --output "$JAR" \
    "https://github.com/plantuml/plantuml/releases/download/v${PLANTUML_VERSION}/plantuml-${PLANTUML_VERSION}.jar"
  echo "$PLANTUML_SHA256  $JAR" | sha256sum --check --status || { rm -f "$JAR"; echo "[ARMISKOP] PlantUML nije ispravno preuzet."; exit 1; }
fi

VENV="$FOLDER/_alati/venv"
[ -x "$VENV/bin/python" ] || python3 -m venv "$VENV"
"$VENV/bin/pip" install --quiet --disable-pip-version-check -r "$FOLDER/requirements.txt"

"$VENV/bin/sphinx-build" -W --keep-going -j auto -b html "$FOLDER" "$FOLDER/../build/html"
echo "[ARMISKOP] Dokumentacija: Docs/build/html/index.html"
