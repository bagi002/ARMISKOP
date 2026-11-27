# [Bug] Premijer tretira rezervu za univerzitet kao da zelja vec pokrivena

- Datum: 2026-11-27T21:32:11.200Z
- Tip: bug
- Stranica: /simulations/253/states/1158?tab=economy
- Simulacija: 253

## Problem

Dok clanica stedi za prvi univerzitet (150.000 EUR), `premier.budget` na BALKANIKA i dalje pise npr. "stedi za: Novi univerzitet 150.000 EUR" / zeljeno 150k, a u istom potezu: **"Zelju vec pokriva visak u kasi: Obrazovanje 39.675 EUR"** (BiH T42) ili 52.379 EUR (T45) — daleko ispod cijene.

`planStateBudget` umanjuje neto zelju sa `fromBalance` = `min(desired, balanceSurplus × BALANCE_CREDIT)` (`budgetCyclePlanner.js`). Rezerva namijenjena projektu se tretira kao da je zelja vec placena, pa water-filling daje Obrazovanju 1–2% umjesto da se shortfall (cijena − saldo) i dalje trazi iz priliva.

Na verziji sa `savingDesire`: zelja moze biti `min(cijena, priliv_ciklusa) − saldo`; kad saldo predje priliv ciklusa a jos fali do cijene, zelja pada na 0, inercija (`desired <= 0`) odmah spusta udio, a `potAlreadyFunded` gasi `invests`.

Distinct od closed 20-02-42-362 (ministar trosi kasu) i open 21-28-13-400 (udio posle 95% doprinosa) — ovo je racunanje mid-save rezerve kao pokrivene zelje.

## Predlog resenja

- Mid-save: neto zelja = shortfall `max(0, cijena − saldo)`, bez `fromBalance` / `potAlreadyFunded` nad rezervom.
- Ne gasiti inerciju udjela dok projekat nije skupljen.
