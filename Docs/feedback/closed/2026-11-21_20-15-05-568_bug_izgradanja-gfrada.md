# [Bug] Izgradanja gfrada

- Datum: 2026-11-21T20:15:05.568Z
- Tip: bug
- Stranica: /simulations/238/states/1020?tab=cities
- Simulacija: 238

## Problem

Ne dozvoljava s epodizanje grada od strane konfederacije na teritoriji svoje clanice

## Predlog resenja

Teritorija svih clanica je ujedno i teritorija konfederacije

## Sta je uradjeno

- Uzrok: FoundCityModal/API dozvoljavali samo holder === stateId konfederacije, ne clanice.
- Fix: dozvoljeni holderi = KF + clanice; novi grad pripada holderu celije.
- Datum: 2026-11-21
