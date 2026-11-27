# [Bug] Ulazak u rat ne salje alliance_call saveznicima

- Datum: 2026-11-27T21:30:06.600Z
- Tip: bug
- Stranica: /simulations/253?tab=relations
- Simulacija: 253

## Problem

Pri objavi rata (`recordWarDeclared`) branioci dobiju `createAllianceCalls` — saveznici napadnute strane dobiju poziv u rat.

Pri **ulasku** u već postojeći rat (`recordWarJoined`) samo se bilježi hostilnost i kidaju sporazumi — **nema** `createAllianceCalls` za saveznike novih učesnika.

Posljedica: kad KF (ili veliki saveznik) uđe usred rata, njihova saveznička mreža nikad ne dobije poziv / kaznu za odbijanje. Obaveze saveza pale samo na početne belligerente.

## Predlog resenja

- U `recordWarJoined` pozvati `createAllianceCalls` za saveznike joinera protiv opposite side (sa dedupe po warId + par).
- Test: A napadne B; C (saveznik B) uđe kasnije → saveznik od C dobije `alliance_call` ako nije već u ratu.
