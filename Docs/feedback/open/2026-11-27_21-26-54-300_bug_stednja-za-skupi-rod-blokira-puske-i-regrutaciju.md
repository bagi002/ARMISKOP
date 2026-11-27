# [Bug] Stednja za skupi rod blokira puske i regrutaciju

- Datum: 2026-11-27T20:26:54.300Z
- Tip: bug
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Nakon REQ-SW-721 (`planBuy` stedi za najjeftiniji komad kad nista ne staje), u BALKANIKA 253 (potezi 42–45) nastaje nova petlja:

- `resolveBuyOrder` stavlja rodove iz `forceUnits` (avion, tenk, PVO…) **ispred** `small_arms`.
- Kad skupi artikal ne staje, cijeli ostatak budzeta ide u "stedi X / cijena" — i kad je X cijeli pot (npr. stedi 1881 / 31112 za F-15CE).
- `general.recruit` isti potez: "u Rezervi 0 pusaka… vojska ceka puske za 1200 vojnika" (SR Hrvatska, nova vojska) ili "199 pusaka (treba bar 300)" dok se stedi za artiljeriju/tenk.

U 12 parova izvjestaja (buy+recruit, t42–45) stednja i cekanje na puske idu zajedno; nova vojska bez akcija kupovine ostaje bez ljudstva.

## Predlog resenja

- Stednja ne smije progutati budzet ispod praga za `small_arms` / minimalnu novu jedinicu (`newUnitMinRifles`), dok regrutacija ceka puske.
- Ili: stedjeti samo višak iznad potrebe za puske formacije / `forceRifles`.
- Test: nova vojska sa manjkom aviona i pusaka i budzetom << cijena aviona → kupi/naruci puske, ne "stedi" cijeli pot za avion.
