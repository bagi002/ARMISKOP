# [Unapredjenje] Snafga clanice

- Datum: 2026-11-22T22:36:03.918Z
- Tip: improvement
- Stranica: /simulations/245/states/1059?tab=relations&panel=confederation
- Simulacija: 245

## Problem

U snagu clanice treba da ulaze prihodf po potezu
BDP
univerziteti
teritorija
broj stanovnika

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: snaga clanice (REQ-SW-671) racunala se samo iz stanovnistva (60%) i vojnika (40%).
- Fix: nova formula (REQ-SW-685, `shared/confederation/memberStrengthPolicy.js`): stanovnistvo 25%, vojnici 20%, prihod po potezu 20%, teritorija 15%, BDP po stanovniku 10%, univerziteti 10% — svaki faktor prema ostalim clanicama KF (1.0 = prosjecna clanica). Podaci se citaju u `memberStrengthRepository.js` (prihod/BDP iz istog obracuna kao statistika). Na tabu Konfederacija tooltip na "Snaga" prikazuje sastav po faktorima. Snaga i dalje utice na pragove prava, secesije i rata KF.
- Datum: 2026-11-22
