# [Unapredjenje] Izvjestaj generala Povlacenje zastarjelog naoruzanja je uvijek prazan

- Datum: 2026-11-27T20:02:42.390Z
- Tip: improvement
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253): general.retire ima 48 izvjestaja u potezima 28-35 i svi su potpuno prazni (ni akcija ni napomena).
- Igrac ne zna da li opcija radi i zasto nista ne povlaci (nema naoruzanja ispod praga stanja? nema zastarjelog u Rezervi?).

## Predlog resenja

- Dodati napomenu kao kod drugih opcija: "Nema naoruzanja ispod X% stanja; zastarjelog u Rezervi nema (najbolja ponuda Y poena)." Provjeriti i da li planRetire uopste vidi Rezervu.

## Sta je uradjeno

- Uzrok: `planRetire` vracao samo listu akcija; prazan plan nije imao `skipped` napomenu. Zastarjelo je gledalo samo `reserveGroupId`, pa stekovi u podstablu zone Rezerve nisu ulazili u plan.
- Fix (REQ-SW-717): prazan plan → jedna skipped napomena (prag stanja + razlog za zastarjelo / najbolja ponuda). `planObsolete` koristi `stack.inReserve` (zona Rezerve).
- Datum: 2026-11-27
