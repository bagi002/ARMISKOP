# [Bug] Clanice KF bez inzenjera i dalje bez premijera i ministara

- Datum: 2026-11-27T21:28:10.100Z
- Tip: bug
- Stranica: /simulations/253/states/1156?tab=government
- Simulacija: 253
- Povezani tiket: [closed/2026-11-27_20-02-42-343_bug_republike-bez-inzenjera-ostaju-bez-premijera-i-s.md](../closed/2026-11-27_20-02-42-343_bug_republike-bez-inzenjera-ostaju-bez-premijera-i-s.md)

## Problem

Na BALKANIKA (253), potez 45: SR Slovenija, SR Crna Gora i SR Makedonija i dalje imaju praznu vladu (`simulation_government_posts` prazan) i 0 inzenjera u `work_state_id` te republike.

Izvjestaji:
- `interior.successor`: "Drzava nema slobodnog inzenjera za premijera." (ponavlja se T44–T45)
- `premier.appoint`: "Bez kandidata ostaje prazno: Ministarstvo odbrane, prosvete, industrije, infrastrukture, spoljnih poslova, finansija" + "Slobodnih kandidata: 0."

Uzrok u kodu: `loadGovernmentWorkStateIds` u `confederationMembershipRepository.js` siri bazen samo kada je `stateId` sama konfederacija (`loadConfederationMembers().get(stateId)`). Za clanicu mapa vraca prazno, pa ostaje samo lokalni `stateId`. Rumunija u istoj partiji ima 254 slobodna kandidata; federacija 23 — clanice ih ne vide.

## Zasto prvi fix nije drzao

Closed tiket tvrdi rezervu iz drugih clanica / selidbu `work_state_id` pri imenovanju. U checkoutu:
- `loadGovernmentWorkStateIds` i dalje ne koristi `loadConfederationOfMembers` za clanice;
- `appointEngineerToPost` ne mijenja `work_state_id` inzenjera na drzavu koja ga imenuje.

## Predlog resenja

- Za clanicu: bazen = lokalni inzenjeri, pa ostale clanice + savezna drzava iste KF (prednost titularne nacije).
- Pri imenovanju iz rezervnog bazena: postavi `work_state_id` na clanicu.
- Isti bazen za `interior.successor`, `premier.appoint` i GM listu kandidata.
