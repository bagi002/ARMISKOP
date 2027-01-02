#!/usr/bin/env bash
# Šalje pripremljeno izdanje (REQ-SW-1468): ci/objavi-grane.sh VERZIJA
# Očekuje lokalne grane dev-izdanje i main-izdanje i tag vVERZIJA. Izdanje je provjereni commit; ako je dev u međuvremenu
# dobio nove izmjene, one ostaju na dev-u za sljedeće izdanje, a priprema se spaja preko njih. Grane i tag stižu zajedno.
set -euo pipefail
verzija="$1"
for pokusaj in 1 2 3 4 5; do
  git fetch --quiet origin +refs/heads/dev:refs/remotes/origin/dev +refs/heads/main:refs/remotes/origin/main
  if ! git merge-base --is-ancestor origin/main main-izdanje; then
    echo "::error::main se promijenio dok su provjere trajale. Pokreni izdanje ponovo."
    exit 1
  fi
  git switch --quiet --force-create dev-slanje dev-izdanje
  if ! git merge-base --is-ancestor origin/dev dev-izdanje; then
    echo "dev ima izmjene novije od provjerenog commit-a: ostaju za sljedeće izdanje."
    git switch --quiet --force-create dev-slanje origin/dev
    git merge --no-ff dev-izdanje -m "Spoji pripremu izdanja $verzija u dev"
  fi
  if git push --atomic origin dev-slanje:dev main-izdanje:main "refs/tags/v$verzija"; then exit 0; fi
  echo "Slanje nije uspjelo (pokušaj $pokusaj), možda je dev opet promijenjen."
  sleep "${CEKANJE:-5}"
done
echo "::error::Izdanje nije poslano poslije pet pokušaja."
exit 1
