#!/bin/bash
# Vodi jedan tiket o noćnoj provjeri (REQ-SW-1467): pad ga otvara ili dopunjava, prolaz ga zatvara.
set -euo pipefail

NASLOV="Noćna provjera ne prolazi"
OZNAKA="nocna-provjera"
REPO="repos/$GITHUB_REPOSITORY"
VEZA="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"

broj="$(gh api "$REPO/issues?state=open&labels=$OZNAKA&per_page=1" --jq '.[0].number // empty')"

if [ "$ISHOD" = "success" ]; then
  echo "Noćna provjera je prošla."
  if [ -n "$broj" ]; then
    gh api "$REPO/issues/$broj/comments" -f body="Noćna provjera ponovo prolazi na obje grane: $VEZA" --silent
    gh api -X PATCH "$REPO/issues/$broj" -f state=closed -f state_reason=completed --silent
  fi
  exit 0
fi

pali="$(gh api "$REPO/actions/runs/$GITHUB_RUN_ID/jobs?per_page=100" \
  --jq '.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out") | "- [\(.name)](\(.html_url))"')"
tekst="$(printf 'Pale su provjere (%s):\n\n%s\n\nCijelo pokretanje: %s' "$(date -u +%d.%m.%Y.)" "$pali" "$VEZA")"

if [ -n "$broj" ]; then
  gh api "$REPO/issues/$broj/comments" -f body="$tekst" --silent
else
  gh api "$REPO/labels" -f name="$OZNAKA" -f color=5319e7 -f description="Vodi ga noćni pipeline" --silent 2>/dev/null || true
  gh api "$REPO/issues" -f title="$NASLOV" -f type=Bug -f "labels[]=High" -f "labels[]=$OZNAKA" -f body="$tekst" --silent
fi
