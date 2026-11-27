# [Bug] Izvjestaj generala retire i dalje uvijek prazan

- Datum: 2026-11-27T20:26:53.100Z
- Tip: bug
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253): `general.retire` ima **123/123** izvjestaja potpuno prazna (ni akcija ni napomena) kroz cijelu partiju do poteza 45.
Igrac i dalje ne vidi da li opcija radi, da li ima naoruzanja ispod praga stanja, ni zasto se nista ne povlaci iz Rezerve (u Rezervi JNA ima npr. T-64A, OT M-60PBE, A-7EE).

U kodu na ovoj grani `planRetire` i dalje vraca samo niz akcija (bez `skipped`), a `planObsolete` i dalje filtrira `stack.groupId === army.reserveGroupId` umjesto `stack.inReserve`.

## Predlog resenja

- Prazan plan mora dati jednu skipped napomenu (prag stanja + razlog za zastarjelo / najbolja ponuda), kao kod `general.buy` / `general.recruit`.
- Zastarjelo gledati po `stack.inReserve` (zona Rezerve), ne samo po default grupi.
- Test: prazan plan → skipped nije prazan; stek u podstablu zone Rezerve ulazi u obsolete.

## Povezani tiket

- [closed/2026-11-27_20-02-42-390_improvement_izvjestaj-generala-povlacenje-zastarjelog-naoruz.md](../closed/2026-11-27_20-02-42-390_improvement_izvjestaj-generala-povlacenje-zastarjelog-naoruz.md)

## Zasto prvi fix nije drzao

- Tiket je zatvoren uz navod REQ-SW-717 (`inReserve` + skipped napomena), ali u radnoj grani (`planRetire` / `planObsolete`) te izmjene nisu prisutne; izvjestaji u BALKANIKA 253 i poslije zatvaranja ostaju prazni.
