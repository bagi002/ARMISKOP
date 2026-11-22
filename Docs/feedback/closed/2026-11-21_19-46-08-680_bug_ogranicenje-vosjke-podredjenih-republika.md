# [Bug] Ogranicenje vosjke podredjenih republika

- Datum: 2026-11-21T19:46:08.680Z
- Tip: bug
- Stranica: /simulations/237/states/1008?tab=economy&view=confederation
- Simulacija: 237

## Problem

Trenutno se odredjuje broj vojsk ikoje clanica koja smije vojsku imati ima ali umjesto toga treba da se definise koliko maks poena vojak clanica smijed a ima ili jos bolje koliko vojnika smije da ima

## Predlog resenja

u opisu problema nalazi s ei resnej d abude ogranicenje broja vojnika koje clanica smije d aima

## Sta je uradjeno

- Uzrok: `army_limit` je ogranicavao broj vojski (0-12), ne snagu.
- Fix: `army_limit` sada znaci najvise vojnika (0-100000); UI "Najvise vojnika"; regrutacija proverava limit; migracija starih 1-12 x5000; preseti azurirani.
- Datum: 2026-11-21
