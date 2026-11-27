# [Bug] Ministar odbrane nikad ne gradi vazduhoplovne baze

- Datum: 2026-11-27T20:26:53.200Z
- Tip: bug
- Stranica: /simulations/253/map
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253): `defense.airBases` — **220/220** izvjestaja, **0 akcija**, uvijek napomena "Nema granice prema neprijatelju."
Na mapi je **0** vazduhoplovnih baza. Sve drzave imaju `onlyAtWar: true`.
Posljedica u izvjestajima generala: "Mir: avijacija po gradovima/bazama (2/N): Subotica, Kikinda…" — avijacija ostaje u par gradova jer nema baza uz granicu.

## Predlog resenja

- U miru planirati bazu prema najgorem kopnenom susjedu (odnos <= -20 ili meta `warPlan`), ne samo `world.enemies`.
- Ili default `onlyAtWar: false` za agresivnije posture premijera, uz budzet iz nerasporedjenog dijela kase Vojska.
- Test: mirna drzava sa lose raspolozenim susjedom → bar jedna akcija `defense.airBases` ili napomena o pokrivenosti, ne "Nema granice prema neprijatelju."

## Povezani tiket

- [closed/2026-11-27_20-02-42-403_improvement_ministar-odbrane-gradi-vazduhoplovne-baze-samo-u.md](../closed/2026-11-27_20-02-42-403_improvement_ministar-odbrane-gradi-vazduhoplovne-baze-samo-u.md)

## Zasto prvi fix nije drzao

- Zatvoreno uz navod `resolveThreatIds` / `relationOf` u miru (REQ-SW-408), ali `defenseAirBasePlanner.js` i dalje gleda samo `world.enemies` uz `onlyAtWar`; u BALKANIKA 253 ni jedna baza nije ikad planirana.
