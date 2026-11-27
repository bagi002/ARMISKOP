# [Bug] Napad na clanicu ne uvodi KF u rat

- Datum: 2026-11-27T21:30:02.200Z
- Tip: bug
- Stranica: /simulations/253/states/1159?tab=relations
- Simulacija: 253

## Problem

Objava rata na republiku-članicu (npr. Mađarska → SR Srbija) ubacuje samo napadača i metu. Konfederacija (SFRJ / FNRJ) **ne ulazi** u rat kao učesnik.

Dokaz u kodu:

- `executeDeclareWar` (`pendingDecisionExecutors.js`) postavlja `sideAParticipantIds: [attacker]`, `sideBParticipantIds: [target]`, pa zove `syncConfederationMemberWars`.
- `syncWarForConfederation` radi samo ako je `sideOf(war, confederation.id)` već set — KF mora već biti učesnik.
- Članstvo ≠ saveznički ugovor, pa `createAllianceCalls` u `diplomacyWarHooks.js` takođe ne zove KF.
- Za KF, `ownStates` širi se na sve članice; kad je članica već u ratu, `planJoinWar` može tretirati rat kao „već uključen“ i spriječiti dobrovoljni ulazak KF.

Asimetrija: napad na samu KF povlači sync članica; napad na članicu ostavlja saveznu vojsku van rata.

## Predlog resenja

- Pri objavi / ulasku u rat protiv članice KF, automatski dodati konfederaciju na stranu mete (pa sync ostalih članica po stavu).
- U `planJoinWar` ne tretirati „članica već u ratu“ kao „KF već učestvuje“.
- Test: objavi rat na SR Srbiju → SFRJ je učesnik na istoj strani; JNA jedinice mogu ući u bitke.
